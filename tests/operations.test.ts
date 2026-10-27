import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { subscribe, consume, requestManagement } from "../src/lib/newsletter";
import { deliver, captureEnabled } from "../src/lib/email";
import { createCampaign, campaignAction } from "../src/lib/campaigns";
import { editorial } from "../src/lib/editorial";
import { saveProduct } from "../src/lib/products";
import { recordPrice, resolvePrice } from "../src/lib/pricing";
import { saveAffiliate } from "../src/lib/affiliates";
import { recordEvent } from "../src/lib/analytics";
import {
  passwordHash,
  seal,
  base32,
  totp,
  login,
  session,
} from "../src/lib/auth";
import { hash } from "../src/lib/security";
import { generateDraft } from "../src/lib/drafts";
import { products } from "../src/lib/catalog";
import { trendingReleases } from "../src/lib/trending";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
async function subscriber(marketing = false) {
  const email = `local-${randomUUID()}@example.invalid`;
  await subscribe(email, ["AI News"], marketing);
  const sub = (
    await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
  ).rows[0];
  const out = (
    await db().query("SELECT * FROM outbox WHERE subscriber_id=$1", [sub.id])
  ).rows[0];
  await consume(out.payload.token, "confirm");
  return sub;
}
async function article() {
  const id = randomUUID();
  await db().query(
    "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,implications,alternatives,key_changes,announced_at) VALUES($1,$2,'Local fixture article','Fixture vendor','AI News',$3,'hash','The vendor announced a repository coding assistant for terminal workflows.','Fixture source summary','Evaluate locally before adoption','Compare alternatives','Fixture changes',current_date)",
    [id, "fixture-" + id, "https://example.invalid/" + id],
  );
  return id;
}
test(
  "trending ranks only recent engagement on published non-demo releases",
  { skip: !enabled },
  async () => {
    const ids = await Promise.all([article(), article(), article(), article()]);
    try {
      await db().query(
        "UPDATE content SET status='published' WHERE id=ANY($1::uuid[])",
        [ids.slice(0, 3)],
      );
      await db().query("UPDATE content SET is_demo=true WHERE id=$1", [ids[2]]);
      for (const [index, id] of ids.entries()) {
        await db().query(
          "INSERT INTO metrics(event,path,count) VALUES('engaged',$1,$2)",
          ["/releases/fixture-" + id, index === 0 ? 2 : 10],
        );
      }
      await db().query(
        "INSERT INTO metrics(day,event,path,count) VALUES(current_date-7,'engaged',$1,100),(current_date+1,'engaged',$1,100),(current_date,'page_view',$1,100)",
        ["/releases/fixture-" + ids[0]],
      );
      const result = await trendingReleases();
      assert.deepEqual(
        result
          .filter((r) => ids.includes(r.id))
          .map((r) => [r.id, r.engagements]),
        [
          [ids[1], 10],
          [ids[0], 2],
        ],
      );
    } finally {
      await db().query("DELETE FROM metrics WHERE path=ANY($1::text[])", [
        ids.map((id) => "/releases/fixture-" + id),
      ]);
      await db().query("DELETE FROM content WHERE id=ANY($1::uuid[])", [ids]);
    }
  },
);
test(
  "named admin MFA rejects replay and revoked sessions",
  { skip: !enabled },
  async () => {
    const id = randomUUID(),
      seed = base32(Buffer.alloc(20, 1)),
      username = "editor-" + id;
    await db().query(
      "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
      [id, username, passwordHash("test-password-only-1234"), seal(seed)],
    );
    const code = totp(seed, Math.floor(Date.now() / 30000));
    const raw = await login(username, "test-password-only-1234", code);
    assert.equal((await session(raw)).username, username);
    await assert.rejects(login(username, "test-password-only-1234", code));
    await db().query("DELETE FROM admin_sessions WHERE digest=$1", [hash(raw)]);
    await assert.rejects(session(raw));
  },
);
test(
  "parallel signup is idempotent and latest confirmation is required",
  { skip: !enabled },
  async () => {
    const email = `race-${randomUUID()}@example.invalid`;
    await Promise.all(
      Array.from({ length: 5 }, () => subscribe(email, ["AI News"], false)),
    );
    const sub = (
      await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
    ).rows[0];
    assert(sub);
    const rows = (
      await db().query(
        "SELECT * FROM outbox WHERE subscriber_id=$1 AND state='pending'",
        [sub.id],
      )
    ).rows;
    assert.equal(rows.length, 1);
    await consume(rows[0].payload.token, "confirm");
  },
);
test(
  "editorial cannot publish incomplete draft; edit invalidates review; rollback restores date",
  { skip: !enabled },
  async () => {
    const id = await article();
    await assert.rejects(editorial(id, "publish", "test", {}));
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const old = (await db().query("SELECT * FROM content WHERE id=$1", [id]))
      .rows[0];
    await editorial(id, "save", "test", {
      ...old,
      title: "Changed local title",
      announced_at: "2026-01-01",
    });
    assert.equal(
      (await db().query("SELECT status FROM content WHERE id=$1", [id])).rows[0]
        .status,
      "draft",
    );
    await editorial(id, "rollback", "test", {});
    const restored = (
      await db().query("SELECT * FROM content WHERE id=$1", [id])
    ).rows[0];
    assert.equal(restored.title, old.title);
    assert.equal(
      restored.announced_at.toISOString(),
      old.announced_at.toISOString(),
    );
    await assert.rejects(
      editorial(
        id,
        "save",
        "test",
        { ...old, announced_at: "2026-01-01" },
        false,
        1,
      ),
    );
  },
);
test(
  "pricing conflicts are explicit and affiliate activation needs approval",
  { skip: !enabled },
  async () => {
    const p = { ...products[0], slug: "local-product-" + randomUUID() };
    await saveProduct(p, "test", true);
    const price = {
      product_slug: p.slug,
      plan: "Fixture",
      amount: 10,
      currency: "USD",
      unit: "seat/month",
      source_url: "https://example.invalid/pricing",
      observed_at: new Date().toISOString().slice(0, 10),
      note: "Synthetic local fixture",
      verified: true,
    };
    await recordPrice(price, "test");
    const second = await recordPrice({ ...price, amount: 20 }, "test");
    assert(second.conflict);
    await resolvePrice(second.id, "test");
    assert.equal(
      (
        await db().query("SELECT conflict FROM pricing_snapshots WHERE id=$1", [
          second.id,
        ])
      ).rows[0].conflict,
      false,
    );
    await assert.rejects(
      saveAffiliate(
        {
          vendor: "Fixture",
          product: p.slug,
          destination_url: "https://example.invalid",
          program_status: "pending",
          approved: false,
          active: true,
          verified: true,
          disclosure:
            "Synthetic local affiliate fixture, not a real partnership.",
        },
        "test",
      ),
    );
  },
);
test(
  "campaign approval, consent selection, immutable content versions and capture without network",
  { skip: !enabled },
  async () => {
    process.env.EMAIL_TRANSPORT = "capture";
    process.env.APP_URL = "http://localhost:3000";
    const sub = await subscriber(false),
      productSub = await subscriber(true),
      id = await article();
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const cid = await createCampaign(
      {
        name: "Local fixture",
        subject: "Local test brief",
        kind: "product",
        topics: ["AI News"],
        content_ids: [id],
        scheduled_at: new Date(Date.now() - 1000).toISOString(),
      },
      "test",
    );
    await assert.rejects(campaignAction(cid, "queue", "test", false));
    await campaignAction(cid, "approve", "test", true);
    await campaignAction(cid, "queue", "test", false);
    assert.equal(
      (
        await db().query(
          "SELECT * FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
          [cid, sub.id],
        )
      ).rowCount,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT * FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
          [cid, productSub.id],
        )
      ).rowCount,
      1,
    );
    let calls = 0;
    const noNetwork = async () => {
      calls++;
      throw new Error("Network forbidden");
    };
    await deliver(noNetwork as typeof fetch);
    assert.equal(calls, 0);
    const capture = (
      await db().query(
        "SELECT p.* FROM email_previews p JOIN outbox o ON o.id=p.id WHERE o.campaign_id=$1",
        [cid],
      )
    ).rows[0];
    assert(capture.envelope.headers["List-Unsubscribe"]);
    assert(capture.envelope.text.includes("LOCAL CAPTURE"));
    await campaignAction(cid, "cancel", "test", false);
    await requestManagement(sub.email);
    await deliver(noNetwork as typeof fetch);
    assert.equal(calls, 0);
  },
);
test(
  "analytics deduplicates sessions and strips private routes",
  { skip: !enabled },
  async () => {
    const event = {
      path: "/products",
      event: "session",
      session: randomUUID(),
      channel: "direct",
    };
    assert.equal(await recordEvent(event), true);
    assert.equal(await recordEvent({ ...event, path: "/compare" }), false);
    await assert.rejects(recordEvent({ ...event, path: "/admin" }));
  },
);
test(
  "LLM provider is mocked, source grounded, revision checked and daily budget enforced",
  { skip: !enabled },
  async () => {
    const id = await article();
    process.env.LLM_ENABLED = "true";
    process.env.LLM_API_KEY = "local-test-only";
    process.env.LLM_MODEL = "fixture-model";
    process.env.LLM_DAILY_LIMIT = "1";
    await db().query("DELETE FROM llm_usage WHERE day=current_date");
    const data = {
      summary:
        "The vendor announced a coding assistant for terminal workflows.",
      implications:
        "Analysis: evaluate permissions in a local pilot before adoption.",
      alternatives: "Evaluate other tools with the same tasks.",
      key_changes: "Repository coding assistance for a terminal workflow.",
      claims: [
        { text: "Coding assistant", quote: "repository coding assistant" },
      ],
      flags: ["Human review required"],
    };
    let calls = 0;
    const fake = async (_url: unknown, init?: RequestInit) => {
      calls++;
      const body = JSON.parse(String(init?.body));
      assert.equal(body.max_tokens, 1500);
      assert(!body.tools);
      return Response.json({
        stop_reason: "end_turn",
        content: [{ type: "text", text: JSON.stringify(data) }],
        usage: { output_tokens: 100 },
      });
    };
    await generateDraft(id, "test", fake as typeof fetch);
    assert.equal(
      (await db().query("SELECT status FROM content WHERE id=$1", [id])).rows[0]
        .status,
      "draft",
    );
    await assert.rejects(generateDraft(id, "test", fake as typeof fetch));
    assert.equal(calls, 1);
    process.env.LLM_ENABLED = "false";
  },
);

test(
  "source changes unpublish, preserve revisions and block unreviewed pricing claims",
  { skip: !enabled },
  async () => {
    const { parseFeed, ingestItems } = await import("../src/lib/ingestion");
    const url = "https://github.blog/local-" + randomUUID();
    const xml = (text: string) =>
      `<rss><channel><item><title>Fixture release</title><link>${url}</link><description>${text}</description><pubDate>2026-10-01</pubDate></item></channel></rss>`;
    const first = parseFeed(
      xml("Official source description for the local fixture."),
      "https://github.blog/feed/",
    );
    assert.equal(await ingestItems(first), 1);
    assert.equal(await ingestItems(first), 0);
    let row = (
      await db().query("SELECT * FROM content WHERE source_url=$1", [url])
    ).rows[0];
    await db().query(
      "UPDATE content SET vendor='Fixture vendor',implications='Evaluate locally',alternatives='Compare options',key_changes='Fixture changes' WHERE id=$1",
      [row.id],
    );
    await editorial(row.id, "verify", "test", {}, true);
    await editorial(row.id, "publish", "test", {});
    await ingestItems(
      parseFeed(
        xml("Pricing changed to $20 per month. Review source again."),
        "https://github.blog/feed/",
      ),
    );
    row = (await db().query("SELECT * FROM content WHERE source_url=$1", [url]))
      .rows[0];
    assert.equal(row.status, "draft");
    assert.equal(row.verified_at, null);
    assert(
      (
        await db().query("SELECT * FROM revisions WHERE content_id=$1", [
          row.id,
        ])
      ).rowCount! > 0,
    );
    await assert.rejects(editorial(row.id, "publish", "test", {}));
  },
);
test(
  "campaign content edits and consent withdrawal prevent queued delivery",
  { skip: !enabled },
  async () => {
    const sub = await subscriber(true),
      id = await article();
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const cid = await createCampaign(
      {
        name: "Safety fixture",
        subject: "Safety brief",
        kind: "newsletter",
        topics: ["AI News"],
        content_ids: [id],
        scheduled_at: new Date(Date.now() - 1000).toISOString(),
      },
      "test",
    );
    await campaignAction(cid, "approve", "test", true);
    await campaignAction(cid, "queue", "test", false);
    const manage = (
      await db().query(
        "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='welcome' ORDER BY created_at DESC LIMIT 1",
        [sub.id],
      )
    ).rows[0].payload.token;
    await consume(manage, "unsubscribe");
    const row = (await db().query("SELECT * FROM content WHERE id=$1", [id]))
      .rows[0];
    await editorial(id, "save", "test", {
      ...row,
      title: "Changed after campaign approval",
      announced_at: row.announced_at.toISOString().slice(0, 10),
    });
    await deliver((async () => {
      throw new Error("External network forbidden");
    }) as typeof fetch);
    assert.equal(
      (
        await db().query(
          "SELECT state FROM outbox WHERE subscriber_id=$1 AND campaign_id=$2",
          [sub.id, cid],
        )
      ).rows[0].state,
      "cancelled",
    );
    assert(
      (
        await db().query(
          "SELECT 1 FROM outbox WHERE campaign_id=$1 AND state='needs_review'",
          [cid],
        )
      ).rowCount! > 0,
    );
  },
);

test(
  "pricing alerts require separate consent and fresh conflict-free snapshots",
  { skip: !enabled },
  async () => {
    const email = `alerts-${randomUUID()}@example.invalid`;
    await subscribe(email, ["AI News"], false, "direct", "", {
      release: true,
      pricing: true,
    });
    const sub = (
      await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
    ).rows[0];
    const confirmation = (
      await db().query(
        "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
        [sub.id],
      )
    ).rows[0].payload.token;
    await consume(confirmation, "confirm");
    const p = { ...products[0], slug: "alert-product-" + randomUUID() };
    await saveProduct(p, "test", true);
    const result = await recordPrice(
      {
        product_slug: p.slug,
        plan: "Fixture",
        amount: 15,
        currency: "USD",
        unit: "seat/month",
        source_url: "https://example.invalid/pricing",
        observed_at: new Date().toISOString().slice(0, 10),
        note: "Synthetic fixture, not an actual price",
        verified: true,
      },
      "test",
    );
    const campaign = await createCampaign(
      {
        name: "Price fixture",
        subject: "Reviewed pricing observation",
        kind: "pricing",
        topics: ["AI News"],
        content_ids: [],
        price_ids: [result.id],
        scheduled_at: new Date(Date.now() - 1000).toISOString(),
      },
      "test",
    );
    await campaignAction(campaign, "approve", "test", true);
    await campaignAction(campaign, "queue", "test", false);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM outbox WHERE campaign_id=$1",
          [campaign],
        )
      ).rows[0].n,
      1,
    );
    await deliver((async () => {
      throw new Error("External network forbidden");
    }) as typeof fetch);
    const preview = (
      await db().query(
        "SELECT p.* FROM email_previews p JOIN outbox o ON o.id=p.id WHERE o.campaign_id=$1",
        [campaign],
      )
    ).rows[0];
    assert(preview.envelope.text.includes("/pricing/" + p.slug));
    assert(preview.envelope.text.includes("15.000000 USD per seat/month"));
  },
);
test(
  "signed bounce webhooks reject tampering and replay, then suppress future delivery",
  { skip: !enabled },
  async () => {
    const { Webhook } = await import("svix");
    const { POST } = await import("../src/app/api/email/route");
    const sub = await subscriber(false);
    const provider = "fixture-" + randomUUID();
    await db().query(
      "UPDATE outbox SET provider_id=$2 WHERE subscriber_id=$1 AND kind='welcome'",
      [sub.id, provider],
    );
    const key = "whsec_" + Buffer.alloc(32, 3).toString("base64");
    process.env.RESEND_WEBHOOK_SECRET = key;
    const body = JSON.stringify({
        type: "email.bounced",
        data: { email_id: provider },
      }),
      id = randomUUID(),
      stamp = new Date();
    const headers = {
      "svix-id": id,
      "svix-timestamp": String(Math.floor(stamp.getTime() / 1000)),
      "svix-signature": new Webhook(key).sign(id, stamp, body),
    };
    assert.equal(
      (
        await POST(
          new Request("http://localhost/api/email", {
            method: "POST",
            headers,
            body: body + " ",
          }),
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await POST(
          new Request("http://localhost/api/email", {
            method: "POST",
            headers,
            body,
          }),
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await POST(
          new Request("http://localhost/api/email", {
            method: "POST",
            headers,
            body,
          }),
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM webhook_receipts WHERE id=$1",
          [id],
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (await db().query("SELECT status FROM subscribers WHERE id=$1", [sub.id]))
        .rows[0].status,
      "suppressed",
    );
  },
);
test(
  "managed delivery adapter is tested only through a fake transport and durable cap",
  { skip: !enabled },
  async () => {
    const email = `adapter-${randomUUID()}@example.invalid`;
    await subscribe(email, ["AI News"], false);
    const sub = (
      await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
    ).rows[0];
    process.env.EMAIL_TRANSPORT = "resend";
    process.env.EMAIL_ENABLED = "true";
    process.env.POLICIES_APPROVED = "true";
    process.env.APP_URL = "https://example.invalid";
    process.env.RESEND_API_KEY = "synthetic-test-only";
    process.env.EMAIL_FROM = "fixture@example.invalid";
    process.env.EMAIL_DAILY_LIMIT = "50";
    let calls = 0;
    const fake = async (url: unknown, init?: RequestInit) => {
      assert.equal(String(url), "https://api.resend.com/emails");
      assert((init?.headers as Record<string, string>)["Idempotency-Key"]);
      const body = JSON.parse(String(init?.body));
      assert(body.to[0].endsWith("@example.invalid"));
      calls++;
      return Response.json({ id: "synthetic-" + randomUUID() });
    };
    for (let i = 0; i < 5; i++) {
      await deliver(fake as typeof fetch);
      if (
        (
          await db().query(
            "SELECT state FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
            [sub.id],
          )
        ).rows[0].state === "sent"
      )
        break;
    }
    assert(calls > 0);
    assert.equal(
      (
        await db().query(
          "SELECT state FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
          [sub.id],
        )
      ).rows[0].state,
      "sent",
    );
    assert.equal(
      (
        await db().query(
          "SELECT attempts FROM delivery_usage WHERE day=current_date",
        )
      ).rows[0].attempts,
      calls,
    );
    process.env.EMAIL_ENABLED = "false";
    process.env.EMAIL_TRANSPORT = "capture";
    process.env.APP_URL = "http://localhost:3000";
  },
);
test(
  "runtime database role cannot perform schema changes",
  { skip: !enabled },
  async () => {
    const client = await db().connect();
    try {
      await client.query("BEGIN");
      await client.query("CREATE ROLE fixture_runtime NOLOGIN");
      await client.query("GRANT USAGE ON SCHEMA public TO fixture_runtime");
      await client.query(
        "GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO fixture_runtime",
      );
      await client.query(
        "GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO fixture_runtime",
      );
      await client.query("SET LOCAL ROLE fixture_runtime");
      assert(
        (await client.query("SELECT 1 FROM content LIMIT 1")).rowCount! > 0,
      );
      await client.query("SAVEPOINT ddl_test");
      await assert.rejects(client.query("DROP TABLE content"));
      await client.query("ROLLBACK TO SAVEPOINT ddl_test");
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  },
);

test(
  "campaign attribution accepts only known campaigns and counts deduplicated events",
  { skip: !enabled },
  async () => {
    const id = await article();
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const cid = await createCampaign(
      {
        name: "Attribution fixture",
        subject: "Local attributed brief",
        kind: "newsletter",
        topics: ["AI News"],
        content_ids: [id],
        scheduled_at: new Date(Date.now() - 1000).toISOString(),
      },
      "test",
    );
    await campaignAction(cid, "approve", "test", true);
    await campaignAction(cid, "queue", "test", false);
    const event = {
      path: "/releases/fixture-" + id,
      event: "page_view",
      session: randomUUID(),
      channel: "email",
      campaign: cid,
    };
    assert(await recordEvent(event));
    assert.equal(await recordEvent(event), false);
    assert.equal(
      (
        await db().query(
          "SELECT count FROM campaign_metrics WHERE campaign_id=$1 AND event=$2",
          [cid, "page_view"],
        )
      ).rows[0].count,
      "1",
    );
    const email = `attributed-${randomUUID()}@example.invalid`;
    await subscribe(email, ["AI News"], false, "email", cid);
    const sub = (
      await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
    ).rows[0];
    const raw = (
      await db().query(
        "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
        [sub.id],
      )
    ).rows[0].payload.token;
    await consume(raw, "confirm");
    assert.equal(
      (
        await db().query(
          "SELECT count FROM campaign_metrics WHERE campaign_id=$1 AND event='confirmed_signup'",
          [cid],
        )
      ).rows[0].count,
      "1",
    );
  },
);

test(
  "campaign review cannot approve one revision and queue a different one",
  { skip: !enabled },
  async () => {
    const id = await article();
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const cid = await createCampaign(
      {
        name: "Review guard fixture",
        subject: "Review-bound brief",
        kind: "newsletter",
        topics: ["AI News"],
        content_ids: [id],
        scheduled_at: new Date().toISOString(),
      },
      "test",
    );
    await campaignAction(cid, "approve", "test", true);
    const row = (await db().query("SELECT * FROM content WHERE id=$1", [id]))
      .rows[0];
    await editorial(id, "save", "test", {
      ...row,
      summary: "Changed after approval, before queuing",
      announced_at: row.announced_at.toISOString().slice(0, 10),
    });
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    await assert.rejects(campaignAction(cid, "queue", "test", false));
    await campaignAction(cid, "approve", "test", true);
    assert((await campaignAction(cid, "queue", "test", false)) >= 0);
  },
);

test(
  "stale campaign preview cannot approve updated material",
  { skip: !enabled },
  async () => {
    const { campaignReview } = await import("../src/lib/campaigns");
    const id = await article();
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    const cid = await createCampaign(
      {
        name: "Preview guard fixture",
        subject: "Preview-bound brief",
        kind: "newsletter",
        topics: ["AI News"],
        content_ids: [id],
        scheduled_at: new Date().toISOString(),
      },
      "test",
    );
    const preview = await campaignReview(cid);
    const row = (await db().query("SELECT * FROM content WHERE id=$1", [id]))
      .rows[0];
    await editorial(id, "save", "test", {
      ...row,
      summary: "Changed while the preview was open",
      announced_at: row.announced_at.toISOString().slice(0, 10),
    });
    await editorial(id, "verify", "test", {}, true);
    await editorial(id, "publish", "test", {});
    await assert.rejects(
      campaignAction(cid, "approve", "test", true, preview.reviewHash),
    );
  },
);
