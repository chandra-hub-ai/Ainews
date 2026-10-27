import { demoAllowed } from "./demo";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "./db";
import { topics } from "./catalog";
import { hash, token, publicUrl } from "./security";
export const campaignSchema = z
  .object({
    name: z.string().min(1).max(200),
    subject: z
      .string()
      .min(1)
      .max(200)
      .regex(/^[^\r\n]+$/),
    kind: z.enum(["newsletter", "product", "release", "pricing"]),
    topics: z
      .array(z.string().refine((t) => topics.includes(t)))
      .min(1)
      .max(7),
    content_ids: z.array(z.uuid()).max(10).default([]),
    price_ids: z.array(z.uuid()).max(10).default([]),
    scheduled_at: z.iso.datetime({ offset: true }),
  })
  .refine(
    (p) =>
      p.kind === "pricing" ? p.price_ids.length > 0 : p.content_ids.length > 0,
    "At least one reviewed record required",
  );
export function eligible(
  sub: {
    status: string;
    marketing: boolean;
    topics: string[];
    release_alerts?: boolean;
    pricing_alerts?: boolean;
  },
  campaign: { kind: string; topics: string[] },
) {
  return (
    sub.status === "active" &&
    sub.topics.some((t) => campaign.topics.includes(t)) &&
    (campaign.kind === "product"
      ? sub.marketing
      : campaign.kind === "release"
        ? sub.release_alerts === true
        : campaign.kind === "pricing"
          ? sub.pricing_alerts === true
          : true)
  );
}
export async function createCampaign(value: unknown, actor: string) {
  const p = campaignSchema.parse(value);
  const id = randomUUID();
  await transaction(async (c) => {
    const flags = (
      await c.query(
        "SELECT is_demo FROM content WHERE id=ANY($1::uuid[]) UNION ALL SELECT is_demo FROM pricing_snapshots WHERE id=ANY($2::uuid[])",
        [p.content_ids, p.price_ids],
      )
    ).rows;
    const isDemo = flags.some((r) => r.is_demo);
    if (isDemo && (!demoAllowed() || flags.some((r) => !r.is_demo)))
      throw new Error("Do not mix demo and non-demo campaign material");
    await c.query(
      "INSERT INTO campaigns(id,name,subject,kind,topics,content_ids,scheduled_at,price_ids,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [
        id,
        p.name,
        p.subject,
        p.kind,
        p.topics,
        p.content_ids,
        p.scheduled_at,
        p.price_ids,
        isDemo,
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'create_campaign',$2)",
      [actor, id],
    );
  });
  return id;
}
export async function campaignPrices(
  c: import("pg").PoolClient,
  ids: string[],
) {
  const rows = (
    await c.query(
      "SELECT p.*,r.record FROM pricing_snapshots p JOIN products r ON r.slug=p.product_slug WHERE p.id=ANY($1::uuid[]) AND p.conflict=false AND p.verified_at IS NOT NULL AND p.observed_at>now()-interval '7 days' AND NOT EXISTS (SELECT 1 FROM pricing_snapshots newer WHERE newer.product_slug=p.product_slug AND newer.plan=p.plan AND newer.created_at>p.created_at) AND r.archived=false AND r.verified_at IS NOT NULL ORDER BY p.id FOR SHARE OF p,r",
      [ids],
    )
  ).rows;
  if (rows.length !== new Set(ids).size)
    throw new Error(
      "Fresh conflict-free prices and reviewed products required",
    );
  return rows;
}
async function material(
  c: import("pg").PoolClient,
  campaign: { kind: string; content_ids: string[]; price_ids: string[] },
) {
  if (campaign.kind === "pricing")
    return (await campaignPrices(c, campaign.price_ids)).map((p) => ({
      ...p,
      version: 0,
    }));
  const rows = (
    await c.query(
      "SELECT * FROM reader_content WHERE id=ANY($1::uuid[]) AND status='published' AND verified_at>now()-interval '7 days' ORDER BY id FOR SHARE",
      [campaign.content_ids],
    )
  ).rows;
  if (rows.length !== new Set(campaign.content_ids).size)
    throw new Error(
      "All campaign articles must be published and freshly verified",
    );
  return rows;
}
export async function campaignAction(
  id: string,
  action: "approve" | "queue" | "cancel",
  actor: string,
  reviewed: boolean,
  expectedReviewHash?: string,
) {
  return transaction(async (c) => {
    const campaign = (
      await c.query("SELECT * FROM campaigns WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (!campaign) throw new Error("Missing campaign");
    if (action === "cancel") {
      await c.query("UPDATE campaigns SET status='cancelled' WHERE id=$1", [
        id,
      ]);
      await c.query(
        "UPDATE outbox SET state='cancelled' WHERE campaign_id=$1 AND state='pending'",
        [id],
      );
    }
    if (action === "approve") {
      if (!["draft", "approved"].includes(campaign.status) || !reviewed)
        throw new Error("Review required");
      const reviewedMaterial = await material(c, campaign);
      const reviewHash = hash(
        JSON.stringify({
          subject: campaign.subject,
          kind: campaign.kind,
          topics: campaign.topics,
          content: reviewedMaterial,
        }),
      );
      if (expectedReviewHash !== undefined && expectedReviewHash !== reviewHash)
        throw new Error("Preview changed; reload before approving");
      await c.query(
        "UPDATE campaigns SET status='approved',approved_at=now(),approved_by=$2,review_hash=$3 WHERE id=$1",
        [id, actor, reviewHash],
      );
    }
    let count = 0;
    if (action === "queue") {
      if (
        campaign.status !== "approved" ||
        !campaign.approved_at ||
        Date.now() - campaign.approved_at.getTime() > 86400000
      )
        throw new Error("Fresh campaign approval required");
      const content = await material(c, campaign);
      if (
        campaign.review_hash !==
        hash(
          JSON.stringify({
            subject: campaign.subject,
            kind: campaign.kind,
            topics: campaign.topics,
            content,
          }),
        )
      )
        throw new Error(
          "Campaign material changed after review; review and approve again",
        );
      const subscribers = (
        await c.query(
          "SELECT * FROM subscribers WHERE status='active' ORDER BY id FOR UPDATE",
        )
      ).rows;
      for (const sub of subscribers) {
        if (
          !eligible(sub, campaign) ||
          Boolean(sub.is_demo) !== Boolean(campaign.is_demo)
        )
          continue;
        const raw = token();
        await c.query(
          "INSERT INTO tokens VALUES($1,$2,'manage',greatest($3::timestamptz,now())+interval '90 days',null)",
          [hash(raw), sub.id, campaign.scheduled_at],
        );
        const result = await c.query(
          "INSERT INTO outbox(id,subscriber_id,kind,payload,campaign_id,available_at,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
          [
            randomUUID(),
            sub.id,
            campaign.kind,
            JSON.stringify({
              token: raw,
              subject: campaign.subject,
              materialDigest: hash(JSON.stringify(content)),
              content: content.map((r) => ({ id: r.id, version: r.version })),
            }),
            id,
            campaign.scheduled_at,
            Boolean(campaign.is_demo),
          ],
        );
        count += result.rowCount || 0;
      }
      await c.query("UPDATE campaigns SET status='queued' WHERE id=$1", [id]);
    }
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [actor, "campaign_" + action, id, JSON.stringify({ queued: count })],
    );
    return count;
  });
}
export function renderCampaign(
  subject: string,
  articles: {
    title: string;
    summary: string;
    slug: string;
    source_url: string;
  }[],
  base: string,
  managementToken: string,
  address: string,
  section = "releases",
  campaignId = "",
  allowLoopback = false,
) {
  const baseUrl = new URL(base);
  if (!(
    allowLoopback &&
    baseUrl.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(baseUrl.hostname)
  ))
    publicUrl(base);
  const manage = `${base}/newsletter/manage?token=${managementToken}`,
    unsubscribe = `${base}/api/newsletter/unsubscribe?token=${managementToken}`;
  return {
    subject,
    text:
      articles
        .map(
          (r) => `${r.title}
${r.summary}
Read: ${base}/${section}/${r.slug}${campaignId ? "?utm_medium=email&utm_campaign=" + encodeURIComponent(campaignId) : ""}
Source: ${r.source_url}`,
        )
        .join("\n\n") +
      `

Explore evidence: ${base}/compare
Prepare a decision: ${base}/decide

Savan LLC
${address}
Preferences or unsubscribe: ${manage}`,
    headers: {
      "List-Unsubscribe": `<${unsubscribe}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

export async function campaignReview(id: string) {
  return transaction(async (c) => {
    const campaign = (
      await c.query("SELECT * FROM campaigns WHERE id=$1 FOR SHARE", [id])
    ).rows[0];
    if (!campaign) throw new Error("Missing campaign");
    const records = await material(c, campaign);
    return {
      campaign,
      records,
      reviewHash: hash(
        JSON.stringify({
          subject: campaign.subject,
          kind: campaign.kind,
          topics: campaign.topics,
          content: records,
        }),
      ),
    };
  });
}
