import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { demoAllowed } from "../src/lib/demo";
import {
  seedDemo,
  assertDemoSeedEnvironment,
  demoId,
} from "../src/lib/demo-seed";
import { db } from "../src/lib/db";
import { releases } from "../src/lib/content";
import { catalog } from "../src/lib/products";
import { campaignReview, campaignAction } from "../src/lib/campaigns";
import { demoDeliveryBlocked } from "../src/lib/email";
const enabled =
  Boolean(process.env.TEST_DATABASE_URL) &&
  new URL(process.env.TEST_DATABASE_URL!).pathname === "/discovery_demo_test";
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
test("demo mode is loopback-only and can never be enabled in production", () => {
  assert(
    demoAllowed({
      NODE_ENV: "test",
      APP_URL: "http://127.0.0.1:3000",
      LOCAL_DEMO_MODE: "true",
    }),
  );
  assert(
    !demoAllowed({
      NODE_ENV: "production",
      APP_URL: "http://127.0.0.1:3000",
      LOCAL_DEMO_MODE: "true",
    }),
  );
  assert(
    !demoAllowed({
      NODE_ENV: "development",
      APP_URL: "https://public.example",
      LOCAL_DEMO_MODE: "true",
    }),
  );
  assert(demoDeliveryBlocked(false, { is_demo: true }));
  assert(demoDeliveryBlocked(false, { subscriber_demo: true }));
  assert(!demoDeliveryBlocked(true, { is_demo: true }));
});
test(
  "demo seed is labeled, idempotent, isolated and reviewable",
  { skip: !enabled },
  async () => {
    process.env.LOCAL_DEMO_MODE = "true";
    process.env.APP_URL = "http://localhost:3000";
    process.env.EMAIL_TRANSPORT = "capture";
    for (const key of [
      "EMAIL_ENABLED",
      "CAMPAIGNS_ENABLED",
      "LLM_ENABLED",
      "INGEST_ENABLED",
    ])
      process.env[key] = "false";
    assertDemoSeedEnvironment();
    const realId = randomUUID();
    await db().query(
      "INSERT INTO subscribers(id,email,status,topics,marketing) VALUES($1,$2,'active',ARRAY['AI News'],false)",
      [realId, "non-demo-" + realId + "@example.invalid"],
    );
    const result = await seedDemo();
    assert.equal(result.created, true);
    for (const [table, count] of [
      ["content", 6],
      ["products", 3],
      ["pricing_snapshots", 7],
      ["subscribers", 8],
      ["campaigns", 7],
    ] as const)
      assert.equal(
        (
          await db().query(
            `SELECT count(*)::int n FROM ${table} WHERE is_demo=true`,
          )
        ).rows[0].n,
        count,
        table,
      );
    assert.equal(
      (
        await db().query("SELECT is_demo FROM subscribers WHERE id=$1", [
          realId,
        ])
      ).rows[0].is_demo,
      false,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM subscribers WHERE is_demo=true AND email NOT LIKE '%@example.invalid'",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM consent WHERE is_demo=true AND policy<>'demo-policy-not-real-consent'",
        )
      ).rows[0].n,
      0,
    );
    await db().query("UPDATE content SET title=$2 WHERE id=$1", [
      demoId("release:draft"),
      "[DEMO] My review edit",
    ]);
    assert.equal((await seedDemo()).created, false);
    assert.equal(
      (
        await db().query("SELECT title FROM content WHERE id=$1", [
          demoId("release:draft"),
        ])
      ).rows[0].title,
      "[DEMO] My review edit",
    );
    const review = await campaignReview(demoId("campaign:draft-news"));
    await campaignAction(
      review.campaign.id,
      "approve",
      "demo-test",
      true,
      review.reviewHash,
    );
    await campaignAction(review.campaign.id, "queue", "demo-test", false);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
          [review.campaign.id, realId],
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM outbox WHERE campaign_id=$1 AND is_demo=false",
          [review.campaign.id],
        )
      ).rows[0].n,
      0,
    );
    process.env.LOCAL_DEMO_MODE = "false";
    assert(!(await releases()).some((r) => r.is_demo));
    assert(!(await catalog()).some((p) => p.demo));
    process.env.LOCAL_DEMO_MODE = "true";
    assert((await releases()).some((r) => r.is_demo));
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM outbox WHERE is_demo=true AND (state='sent' OR provider_id IS NOT NULL)",
        )
      ).rows[0].n,
      0,
    );
  },
);

test(
  "live adapter cannot receive demo recipients even with live flags enabled",
  { skip: !enabled },
  async () => {
    const { deliver } = await import("../src/lib/email");
    process.env.EMAIL_ENABLED = "true";
    process.env.POLICIES_APPROVED = "true";
    process.env.RESEND_API_KEY = "fake-never-used";
    process.env.EMAIL_FROM = "demo@example.invalid";
    process.env.EMAIL_TRANSPORT = "resend";
    process.env.APP_URL = "https://example.invalid";
    let calls = 0;
    try {
      await deliver((async () => {
        calls++;
        throw new Error("No external transport allowed");
      }) as typeof fetch);
      assert.equal(calls, 0);
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM outbox WHERE is_demo=true AND (state='sent' OR provider_id IS NOT NULL)",
          )
        ).rows[0].n,
        0,
      );
    } finally {
      process.env.EMAIL_ENABLED = "false";
      process.env.EMAIL_TRANSPORT = "capture";
      process.env.POLICIES_APPROVED = "false";
      process.env.RESEND_API_KEY = "";
      process.env.APP_URL = "http://localhost:3000";
    }
  },
);

test(
  "demo consent and management actions retain fixture markers without creating real signup metrics",
  { skip: !enabled },
  async () => {
    const { requestManagement, consume } =
      await import("../src/lib/newsletter");
    const before = (
      await db().query(
        "SELECT coalesce(sum(count),0)::text n FROM metrics WHERE event='confirmed_signup'",
      )
    ).rows[0].n;
    const captured = (
      await db().query("SELECT envelope FROM email_previews WHERE id=$1", [
        demoId("lifecycle:pending"),
      ])
    ).rows[0];
    const confirmation =
      captured.envelope.text.match(/token=([a-f0-9]{64})/)[1];
    await consume(confirmation, "confirm");
    assert.equal(
      (
        await db().query(
          "SELECT coalesce(sum(count),0)::text n FROM metrics WHERE event='confirmed_signup'",
        )
      ).rows[0].n,
      before,
    );
    await requestManagement("demo-builder@example.invalid");
    const outbox = (
      await db().query(
        "SELECT * FROM outbox WHERE subscriber_id=$1 AND kind='manage' ORDER BY created_at DESC LIMIT 1",
        [demoId("subscriber:builder")],
      )
    ).rows[0];
    assert.equal(outbox.is_demo, true);
    await consume(outbox.payload.token, "unsubscribe");
    assert.equal(
      (
        await db().query(
          "SELECT is_demo,policy FROM consent WHERE subscriber_id=$1 ORDER BY id DESC LIMIT 1",
          [demoId("subscriber:builder")],
        )
      ).rows[0].is_demo,
      true,
    );
    const { emailHash } = await import("../src/lib/security");
    assert.equal(
      (
        await db().query(
          "SELECT is_demo FROM suppressions WHERE email_hash=$1",
          [emailHash("demo-builder@example.invalid")],
        )
      ).rows[0].is_demo,
      true,
    );
  },
);
