import { reviewRequested } from "./review-policy";
import { db, transaction } from "./db";
import { emailHash, hash } from "./security";
import { eligible, renderCampaign, campaignPrices } from "./campaigns";
export function captureEnabled() {
  const base = new URL(process.env.APP_URL || "http://localhost:3000");
  return (
    process.env.EMAIL_TRANSPORT === "capture" &&
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1"].includes(base.hostname)
  );
}
export function demoDeliveryBlocked(
  capture: boolean,
  row: { is_demo?: boolean; subscriber_demo?: boolean },
) {
  return !capture && Boolean(row.is_demo || row.subscriber_demo);
}
export async function deliver(transport: typeof fetch = fetch) {
  if (reviewRequested()) return { disabled: true };
  const capture = captureEnabled();
  if (
    !capture &&
    (process.env.EMAIL_ENABLED !== "true" ||
      !process.env.RESEND_API_KEY ||
      !process.env.EMAIL_FROM ||
      process.env.POLICIES_APPROVED !== "true")
  )
    return { disabled: true };
  return transaction(async (c) => {
    if (
      !(await c.query("SELECT pg_try_advisory_xact_lock(584140) AS locked"))
        .rows[0].locked
    )
      return { processed: 0, busy: true };
    const rows = (
      await c.query(
        "SELECT o.*,s.email,s.status,s.topics,s.marketing,s.release_alerts,s.pricing_alerts,s.is_demo AS subscriber_demo FROM outbox o JOIN subscribers s ON s.id=o.subscriber_id WHERE o.state='pending' AND o.available_at<=now() AND o.attempts<5 ORDER BY o.created_at FOR UPDATE OF o,s SKIP LOCKED LIMIT 10",
      )
    ).rows;
    let processed = 0;
    for (const row of rows) {
      if (demoDeliveryBlocked(capture, row)) {
        await c.query("UPDATE outbox SET state='needs_review' WHERE id=$1", [
          row.id,
        ]);
        continue;
      }
      if (
        (
          await c.query("SELECT 1 FROM suppressions WHERE email_hash=$1", [
            emailHash(row.email),
          ])
        ).rowCount ||
        (row.kind === "confirm"
          ? row.status !== "pending"
          : row.status !== "active")
      ) {
        await c.query(
          "UPDATE outbox SET state='cancelled',payload='{}' WHERE id=$1",
          [row.id],
        );
        continue;
      }
      let envelope: {
        subject: string;
        text: string;
        headers?: Record<string, string>;
      };
      const base = (process.env.APP_URL || "http://localhost:3000").replace(
        /\/$/,
        "",
      );
      if (!capture && new URL(base).protocol !== "https:")
        throw new Error("HTTPS required");
      if (row.campaign_id) {
        const campaign = (
          await c.query("SELECT * FROM campaigns WHERE id=$1", [
            row.campaign_id,
          ])
        ).rows[0];
        if (!capture && campaign?.is_demo) {
          await c.query("UPDATE outbox SET state='needs_review' WHERE id=$1", [
            row.id,
          ]);
          continue;
        }
        if (!capture && process.env.CAMPAIGNS_ENABLED !== "true") continue;
        if (
          !campaign ||
          campaign.status !== "queued" ||
          !eligible(row, campaign)
        ) {
          await c.query(
            "UPDATE outbox SET state='cancelled',payload='{}' WHERE id=$1",
            [row.id],
          );
          continue;
        }
        if (
          !capture &&
          (!process.env.BUSINESS_MAILING_ADDRESS ||
            !process.env.BUSINESS_CONTACT_EMAIL)
        )
          throw new Error("Approved business identity required");
        let articles;
        let materialRows: unknown[] = [];
        if (campaign.kind === "pricing") {
          try {
            const priceRows = await campaignPrices(c, campaign.price_ids);
            materialRows = priceRows.map((p) => ({ ...p, version: 0 }));
            articles = priceRows.map((p) => ({
              id: p.id,
              version: 0,
              title: `${p.record.name}: ${p.plan} pricing observation`,
              summary: `Verified observation: ${p.amount} ${p.currency} per ${p.unit}. Observed ${new Date(p.observed_at).toISOString().slice(0, 10)}. Confirm current vendor terms before purchase. ${p.note}`,
              slug: p.product_slug,
              source_url: p.source_url,
            }));
          } catch {
            await c.query(
              "UPDATE outbox SET state='needs_review' WHERE id=$1",
              [row.id],
            );
            continue;
          }
        } else
          articles = (
            await c.query(
              "SELECT * FROM reader_content WHERE id=ANY($1::uuid[]) AND status='published' AND verified_at>now()-interval '7 days' ORDER BY id FOR SHARE",
              [campaign.content_ids],
            )
          ).rows;
        if (campaign.kind !== "pricing") materialRows = articles;
        if (row.payload.materialDigest !== hash(JSON.stringify(materialRows))) {
          await c.query("UPDATE outbox SET state='needs_review' WHERE id=$1", [
            row.id,
          ]);
          continue;
        }
        if (
          articles.length !== row.payload.content.length ||
          articles.some(
            (a) =>
              !row.payload.content.some(
                (p: { id: string; version: number }) =>
                  p.id === a.id && p.version === a.version,
              ),
          )
        ) {
          await c.query("UPDATE outbox SET state='needs_review' WHERE id=$1", [
            row.id,
          ]);
          continue;
        }
        envelope = renderCampaign(
          row.payload.subject,
          articles,
          base,
          row.payload.token,
          capture
            ? "LOCAL CAPTURE — BUSINESS ADDRESS REQUIRED BEFORE SENDING"
            : process.env.BUSINESS_MAILING_ADDRESS!,
          campaign.kind === "pricing" ? "pricing" : "releases",
          campaign.id,
          capture,
        );
      } else {
        const purpose = row.kind === "confirm" ? "confirm" : "manage";
        const live = (
          await c.query(
            "SELECT 1 FROM tokens WHERE digest=$1 AND purpose=$2 AND used_at IS NULL AND expires_at>now()",
            [hash(row.payload.token || ""), purpose],
          )
        ).rowCount;
        if (!live) {
          await c.query(
            "UPDATE outbox SET state='cancelled',payload='{}' WHERE id=$1",
            [row.id],
          );
          continue;
        }
        envelope = {
          subject:
            row.kind === "confirm"
              ? "Confirm your newsletter subscription"
              : row.kind === "manage"
                ? "Manage your subscription"
                : "Your subscription is confirmed",
          text: `${row.kind === "confirm" ? "Confirm your request" : "Manage preferences, unsubscribe, or delete your data"}: ${base}/newsletter/${purpose}?token=${row.payload.token}`,
        };
      }
      if (capture) {
        await c.query(
          "INSERT INTO email_previews(id,envelope) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [row.id, JSON.stringify({ to: row.email, ...envelope })],
        );
        await c.query(
          "UPDATE outbox SET state='captured',payload='{}' WHERE id=$1",
          [row.id],
        );
        processed++;
        continue;
      }
      if (
        row.first_attempt_at &&
        Date.now() - row.first_attempt_at.getTime() > 23 * 3600000
      ) {
        await c.query("UPDATE outbox SET state='needs_review' WHERE id=$1", [
          row.id,
        ]);
        continue;
      }
      const max = Number(process.env.EMAIL_DAILY_LIMIT || 50);
      if (!Number.isInteger(max) || max < 1 || max > 1000)
        throw new Error("Invalid email limit");
      const reservation = await db().query(
        "INSERT INTO delivery_usage(day,attempts) VALUES(current_date,1) ON CONFLICT(day) DO UPDATE SET attempts=delivery_usage.attempts+1 WHERE delivery_usage.attempts<$1 RETURNING attempts",
        [max],
      );
      if (!reservation.rowCount) break;
      await c.query(
        "UPDATE outbox SET first_attempt_at=coalesce(first_attempt_at,now()),attempts=attempts+1 WHERE id=$1",
        [row.id],
      );
      try {
        const res = await transport("https://api.resend.com/emails", {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(15000),
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
            "Idempotency-Key": row.id,
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM,
            to: [row.email],
            ...envelope,
          }),
        });
        if (!res.ok) throw new Error("Delivery failed");
        const response = await res.json();
        if (typeof response.id !== "string") throw new Error("Missing receipt");
        await c.query(
          "UPDATE outbox SET state='sent',provider_id=$2,payload='{}' WHERE id=$1",
          [row.id, response.id],
        );
        processed++;
      } catch {
        await c.query(
          "UPDATE outbox SET available_at=now()+interval '15 minutes',state=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END WHERE id=$1",
          [row.id],
        );
      }
    }
    return { processed, capture };
  });
}
