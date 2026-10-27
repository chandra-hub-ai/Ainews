import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { checkDueSources, ingest, ingestItems } from "../src/lib/ingestion";
import { saveSource } from "../src/lib/sources";
import { editorialPriority } from "../src/lib/priority";
import { editorial } from "../src/lib/editorial";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
test("strict verification leaves all integration flags off", async () => {
  for (const key of [
    "INGEST_ENABLED",
    "LLM_ENABLED",
    "EMAIL_ENABLED",
    "CAMPAIGNS_ENABLED",
    "PUBLIC_INDEXING_ENABLED",
  ])
    if (process.env.QA_FIXTURE_PUBLICATION === "true")
      assert.equal(process.env[key], "false", key);
    else assert.notEqual(process.env[key], "true", key);
  await assert.rejects(checkDueSources(fetch), /fake transport required/);
  if (process.env.QA_FIXTURE_PUBLICATION === "true")
    await assert.rejects(
      fetch("https://example.invalid"),
      /External HTTP disabled/,
    );
  assert.deepEqual(
    await ingest(async () => {
      throw Error("Unexpected transport invocation");
    }),
    { disabled: true },
  );
});
test("priority freshness decays predictably and invalid dates cannot create freshness", () => {
  const now = new Date("2026-10-19T12:00:00Z"),
    row = {
      id: "fixture",
      category: "AI Security",
      title: "Security release",
      created_at: now,
      announced_at: now,
    };
  const fresh = editorialPriority(row, now),
    old = editorialPriority(row, new Date("2026-10-30T12:00:00Z"));
  assert.equal(fresh.score - old.score, 20);
  assert.equal(
    fresh.parts.reduce((n, p) => n + p.points, 0),
    fresh.score,
  );
  for (const date of [null, "invalid", "2030-01-01"])
    assert.equal(
      editorialPriority({ ...row, announced_at: date, created_at: date }, now)
        .parts[0].points,
      0,
    );
});
test(
  "controlled polling clock bounds errors, timeout, dedup and source changes without enabling flags",
  { skip: !enabled },
  async () => {
    const id = "strict-" + randomUUID(),
      url = "https://github.blog/feed/";
    const fixtureLock = await db().connect();
    await fixtureLock.query("SELECT pg_advisory_lock(584142)");
    const previous = (
      await db().query("SELECT id,url FROM sources WHERE url=$1", [url])
    ).rows[0];
    if (previous)
      await db().query("UPDATE sources SET url=$2 WHERE id=$1", [
        previous.id,
        "https://example.invalid/previous-" + id,
      ]);
    let current = new Date(
        new Date().toISOString().slice(0, 10) + "T12:00:00Z",
      ),
      calls = 0;
    const clock = () => current;
    const feed = (text: string) =>
      `<rss><channel><item><title>Strict fixture release</title><link>https://github.blog/${id}</link><description>${text}</description></item></channel></rss>`;
    const response = (text: string) =>
      new Response(feed(text), {
        headers: {
          etag: "strict-etag",
          "last-modified": "Mon, 19 Oct 2026 10:00:00 GMT",
        },
      });
    const run = async (fake: typeof fetch, deadline?: () => AbortSignal) =>
      checkDueSources(
        async (u, init) => {
          calls++;
          assert.equal(String(u), url);
          assert.equal(init?.redirect, "error");
          return fake(u, init);
        },
        clock,
        deadline,
      );
    try {
      await saveSource(
        {
          id,
          name: "Strict fixture",
          url,
          source_type: "rss",
          topics: ["AI Security"],
          importance: 5,
          polling_minutes: 15,
          permission_note:
            "Synthetic isolated permission fixture, never approval for live access",
          permission_reviewed_at: current.toISOString().slice(0, 10),
          permission_reviewer: "fictional test",
          access_limitations: "Injected fake transport only",
        },
        "fixture",
      );
      await db().query("UPDATE sources SET enabled=true WHERE id=$1", [id]);
      await run(async () => response("First fixture source excerpt"));
      assert.equal(calls, 1);
      let source = (await db().query("SELECT * FROM sources WHERE id=$1", [id]))
        .rows[0];
      assert.equal(source.last_attempt_at.getTime(), current.getTime());
      assert.equal(
        source.next_check_at.getTime() - current.getTime(),
        15 * 60000,
      );
      await run(async () => {
        throw Error("Polling gate failed");
      });
      assert.equal(calls, 1);
      current = new Date(current.getTime() + 15 * 60000);
      await run(async (_u, init) => {
        assert.equal(
          (init?.headers as Record<string, string>)["If-Modified-Since"],
          "Mon, 19 Oct 2026 10:00:00 GMT",
        );
        return new Response(null, { status: 304 });
      });
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM content WHERE source_id=$1",
            [id],
          )
        ).rows[0].n,
        1,
      );
      // SQL-only published fixture: no publication action or integration is invoked.
      await db().query(
        "UPDATE content SET status='published',published_at=$2,verified_at=$2 WHERE source_id=$1",
        [id, current],
      );
      current = new Date(current.getTime() + 15 * 60000);
      await run(async () => response("Changed fixture source excerpt"));
      const changed = (
        await db().query("SELECT * FROM content WHERE source_id=$1", [id])
      ).rows[0];
      assert.equal(changed.status, "draft");
      assert.equal(changed.published_at, null);
      assert.equal(changed.verified_at, null);
      const baseline = changed.version;
      current = new Date(current.getTime() + 15 * 60000);
      await run(async () => response("Changed fixture source excerpt"));
      assert.equal(
        (
          await db().query("SELECT version FROM content WHERE id=$1", [
            changed.id,
          ])
        ).rows[0].version,
        baseline,
      );
      const errors: (typeof fetch)[] = [
        async () => new Response("<rss><channel>"),
        async () => new Response("x".repeat(1000001)),
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: "https://evil.invalid" },
          }),
        async () => {
          throw Error("Fake timeout");
        },
      ];
      for (const fake of errors) {
        await db().query("UPDATE sources SET next_check_at=null WHERE id=$1", [
          id,
        ]);
        await run(fake);
        source = (await db().query("SELECT * FROM sources WHERE id=$1", [id]))
          .rows[0];
        assert.equal(
          source.next_check_at.getTime() - current.getTime(),
          Math.min(10080, 15 * 2 ** Math.min(source.consecutive_failures, 8)) *
            60000,
        );
        assert(source.consecutive_failures > 0);
      }
      await db().query("UPDATE sources SET next_check_at=null WHERE id=$1", [
        id,
      ]);
      let cancelled = false;
      await run(
        async () =>
          new Response(
            new ReadableStream({
              start() {},
              cancel() {
                cancelled = true;
              },
            }),
          ),
        () =>
          AbortSignal.abort(
            new DOMException("Fixture deadline", "TimeoutError"),
          ),
      );
      source = (await db().query("SELECT * FROM sources WHERE id=$1", [id]))
        .rows[0];
      assert.equal(source.consecutive_failures, 5);
      assert(cancelled, "Already-aborted body is cancelled");
      // Even an urgent incomplete story cannot pass editorial publication safeguards.
      await assert.rejects(editorial(changed.id, "publish", "fixture", {}));
      assert.equal(
        (
          await db().query("SELECT status FROM content WHERE id=$1", [
            changed.id,
          ])
        ).rows[0].status,
        "draft",
      );
      await ingestItems(
        [
          {
            title: "Strict fixture release",
            url: "https://github.blog/" + id + "-independent",
            excerpt: "Independent same-title source item",
            announcedAt: null,
          },
        ],
        id,
      );
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM content WHERE source_id=$1",
            [id],
          )
        ).rows[0].n,
        2,
        "Independent same-title stories are not merged",
      );
      assert.equal(process.env.INGEST_ENABLED, "false");
    } finally {
      await db().query(
        "DELETE FROM revisions WHERE content_id IN (SELECT id FROM content WHERE source_id=$1)",
        [id],
      );
      await db().query("DELETE FROM content WHERE source_id=$1", [id]);
      await db().query("DELETE FROM ingestion_runs WHERE source_id=$1", [id]);
      await db().query("DELETE FROM sources WHERE id=$1", [id]);
      if (previous)
        await db().query("UPDATE sources SET url=$2 WHERE id=$1", [
          previous.id,
          previous.url,
        ]);
      await fixtureLock.query("SELECT pg_advisory_unlock(584142)");
      fixtureLock.release();
    }
  },
);
test(
  "capture and current-consent exclusions still work with integrations off",
  { skip: !enabled },
  async () => {
    const { subscribe, consume } = await import("../src/lib/newsletter");
    const { createCampaign, campaignReview, campaignAction } =
      await import("../src/lib/campaigns");
    const { deliver } = await import("../src/lib/email");
    const id = randomUUID(),
      suffix = randomUUID(),
      subscribers: string[] = [],
      campaigns: string[] = [];
    try {
      // Synthetic SQL state, never published by an application action.
      await db().query(
        "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,implications,alternatives,key_changes,announced_at,status,verified_at,published_at) VALUES($1,$2,'Consent fixture','Fixture vendor','AI News',$3,'fixture','Fixture source text','Fixture summary','Fixture implications','Fixture alternatives','Fixture changes',current_date,'published',now(),now())",
        [id, "consent-" + suffix, "https://example.invalid/" + suffix],
      );
      const tokens: string[] = [];
      for (const label of ["active", "excluded"]) {
        const email = `${label}-${suffix}@example.invalid`;
        await subscribe(email, ["AI News"], false);
        const sub = (
          await db().query("SELECT id FROM subscribers WHERE email=$1", [email])
        ).rows[0];
        subscribers.push(sub.id);
        const confirmation = (
          await db().query(
            "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
            [sub.id],
          )
        ).rows[0].payload.token;
        await consume(confirmation, "confirm");
        tokens.push(
          (
            await db().query(
              "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='welcome'",
              [sub.id],
            )
          ).rows[0].payload.token,
        );
      }
      await consume(tokens[1], "unsubscribe");
      const make = async () => {
        const cid = await createCampaign(
          {
            name: "[QA FIXTURE] Consent regression",
            subject: "[QA FIXTURE] Local capture",
            kind: "newsletter",
            topics: ["AI News"],
            content_ids: [id],
            scheduled_at: new Date().toISOString(),
          },
          "fixture",
        );
        campaigns.push(cid);
        const preview = await campaignReview(cid);
        await campaignAction(
          cid,
          "approve",
          "fixture",
          true,
          preview.reviewHash,
        );
        await campaignAction(cid, "queue", "fixture", false);
        return cid;
      };
      const first = await make();
      let externalCalls = 0;
      const capture = async () => {
        for (let i = 0; i < 5; i++)
          await deliver(async () => {
            externalCalls++;
            throw Error("External email forbidden");
          });
      };
      await capture();
      assert.equal(
        (
          await db().query(
            "SELECT state FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
            [first, subscribers[0]],
          )
        ).rows[0].state,
        "captured",
      );
      assert.equal(
        (
          await db().query(
            "SELECT 1 FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
            [first, subscribers[1]],
          )
        ).rowCount,
        0,
      );
      const second = await make();
      await consume(tokens[0], "unsubscribe");
      await capture();
      assert.equal(
        (
          await db().query(
            "SELECT state FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
            [second, subscribers[0]],
          )
        ).rows[0].state,
        "cancelled",
      );
      assert.equal(
        (
          await db().query(
            "SELECT 1 FROM email_previews e JOIN outbox o ON o.id=e.id WHERE o.campaign_id=$1 AND o.subscriber_id=ANY($2::uuid[])",
            [second, subscribers],
          )
        ).rowCount,
        0,
      );
      assert.equal(externalCalls, 0);
    } finally {
      await db().query("DELETE FROM subscribers WHERE id=ANY($1::uuid[])", [
        subscribers,
      ]);
      await db().query("DELETE FROM campaigns WHERE id=ANY($1::uuid[])", [
        campaigns,
      ]);
      await db().query("DELETE FROM content WHERE id=$1", [id]);
    }
  },
);
