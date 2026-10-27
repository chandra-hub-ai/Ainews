import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
// This CLI only uses the launcher-owned local database. Caller-supplied production credentials are ignored.
const config = JSON.parse(
  await readFile(resolve(".local/config.json"), "utf8"),
);
const port = Number(process.env.LOCAL_DB_PORT || 55439),
  appPort = Number(process.env.LOCAL_APP_PORT || 3000);
Object.assign(process.env, {
  NODE_ENV: "development",
  DATABASE_URL: `postgresql://localdev:${config.password}@127.0.0.1:${port}/discovery_local`,
  APP_URL: `http://127.0.0.1:${appPort}`,
  TOKEN_SECRET: config.token,
  SESSION_SECRET: config.session,
  LOCAL_DEMO_MODE: "true",
  EMAIL_TRANSPORT: "capture",
  EMAIL_ENABLED: "false",
  CAMPAIGNS_ENABLED: "false",
  LLM_ENABLED: "false",
  INGEST_ENABLED: "false",
  RESEND_API_KEY: "",
  LLM_API_KEY: "",
});
const { editorial } = await import("../src/lib/editorial");
const { createCampaign, campaignReview, campaignAction } =
  await import("../src/lib/campaigns");
const { deliver } = await import("../src/lib/email");
const { consume } = await import("../src/lib/newsletter");
const { writeFile } = await import("node:fs/promises");
const { db } = await import("../src/lib/db");
const actor = "local-demo-walkthrough";
try {
  const release = (
    await db().query(
      "SELECT * FROM content WHERE slug='demo-release-ready-for-approval' AND is_demo=true",
    )
  ).rows[0];
  const subscriber = (
    await db().query(
      "SELECT * FROM subscribers WHERE email='demo-builder@example.invalid' AND is_demo=true AND status='active'",
    )
  ).rows[0];
  if (!release || !subscriber)
    throw new Error(
      "Expected demo release and active fictional subscriber required; no data reset performed",
    );
  if (release.status === "verified")
    await editorial(release.id, "publish", actor, {}, false, release.version);
  else if (release.status !== "published")
    throw new Error("Release requires editorial review before publication");
  console.log("1. Demo release published locally: /releases/" + release.slug);
  const makeCampaign = async (label: string) => {
    const id = await createCampaign(
      {
        name: "[DEMO WALKTHROUGH] " + label,
        subject: "[DEMO] Fictional workspace release for local review",
        kind: "newsletter",
        topics: ["AI News"],
        content_ids: [release.id],
        scheduled_at: new Date().toISOString(),
      },
      actor,
    );
    const review = await campaignReview(id);
    if (!review.records.length) throw new Error("Empty campaign preview");
    await campaignAction(id, "approve", actor, true, review.reviewHash);
    const queued = await campaignAction(id, "queue", actor, false);
    return { id, queued };
  };
  const primary = await makeCampaign("Published release newsletter");
  console.log(
    "2. Preview reviewed, approved and queued:",
    JSON.stringify(primary),
  );
  let networkCalls = 0;
  const forbiddenTransport: typeof fetch = async () => {
    networkCalls++;
    throw new Error("External email transport prohibited");
  };
  let preview;
  for (let attempt = 0; attempt < 10; attempt++) {
    await deliver(forbiddenTransport);
    preview = (
      await db().query(
        "SELECT p.envelope FROM email_previews p JOIN outbox o ON o.id=p.id WHERE o.campaign_id=$1 AND o.subscriber_id=$2 AND o.state='captured'",
        [primary.id, subscriber.id],
      )
    ).rows[0]?.envelope;
    if (preview) break;
  }
  if (!preview || networkCalls)
    throw new Error("Local capture verification failed");
  console.log(
    "3. Captured email locally for",
    preview.to,
    "— external transport calls:",
    networkCalls,
  );
  const followup = await makeCampaign("Unsubscribe cancellation check");
  const privateToken = new URL(
    preview.text.match(
      /http:\/\/127\.0\.0\.1:3000\/newsletter\/manage\?token=[a-f0-9]+/,
    )?.[0] || "http://invalid",
  ).searchParams.get("token");
  if (!privateToken) throw new Error("Captured management link missing");
  await consume(privateToken, "unsubscribe");
  const state = (
    await db().query("SELECT status,marketing FROM subscribers WHERE id=$1", [
      subscriber.id,
    ])
  ).rows[0];
  const cancelled = (
    await db().query(
      "SELECT state FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
      [followup.id, subscriber.id],
    )
  ).rows[0]?.state;
  const consent = (
    await db().query(
      "SELECT count(*)::int AS count FROM consent WHERE subscriber_id=$1 AND action='unsubscribe' AND is_demo=true",
      [subscriber.id],
    )
  ).rows[0].count;
  if (
    state.status !== "unsubscribed" ||
    state.marketing ||
    cancelled !== "cancelled" ||
    !consent
  )
    throw new Error("Unsubscribe verification failed");
  const exclusion = await makeCampaign("Future newsletter exclusion check");
  const excluded = !(
    await db().query(
      "SELECT id FROM outbox WHERE campaign_id=$1 AND subscriber_id=$2",
      [exclusion.id, subscriber.id],
    )
  ).rowCount;
  if (!excluded) throw new Error("Unsubscribed recipient was queued again");
  for (let i = 0; i < 3; i++) await deliver(forbiddenTransport);
  if (networkCalls) throw new Error("Unexpected external transport invocation");
  const captured = (
    await db().query(
      "SELECT count(*)::int AS count FROM email_previews p JOIN outbox o ON o.id=p.id WHERE o.campaign_id=$1",
      [primary.id],
    )
  ).rows[0].count;
  const report = {
    release: `/releases/${release.slug}`,
    primary,
    followup,
    exclusion,
    captured,
    subscriber: subscriber.email,
    status: state.status,
    pendingFollowup: cancelled,
    futureCampaignExcluded: excluded,
    externalTransportCalls: networkCalls,
    capturedEmail: {
      ...preview,
      text: preview.text.replace(/[a-f0-9]{64}/g, "[PRIVATE TOKEN REDACTED]"),
      headers: "[Private unsubscribe headers omitted]",
    },
  };
  await writeFile(
    resolve(".local/walkthrough-report.json"),
    JSON.stringify(report, null, 2) + "\n",
    { mode: 0o600 },
  );
  console.log(
    "4. Unsubscribe passed: status=unsubscribed, pending follow-up cancelled, future campaign excluded.",
  );
  console.log(
    JSON.stringify({
      primary,
      followup,
      exclusion,
      captured,
      externalTransportCalls: networkCalls,
    }),
  );
} finally {
  await db().end();
}
