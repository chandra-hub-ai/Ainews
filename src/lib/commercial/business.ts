import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db, transaction } from "../db";
import { productPreviewAllowed } from "../decisions/engine";
const amount = z.number().finite().nonnegative().max(1e10).nullable();
const percentage = z.number().finite().min(0).max(100).nullable();
export const businessSchema = z
  .object({
    audience: amount,
    activation_pct: percentage,
    retention_pct: percentage,
    paid_conversion_pct: percentage,
    project_price: amount,
    sponsor_capacity: z.number().int().min(0).max(100).nullable(),
    sponsor_price: amount,
    editorial_hours: amount,
    hourly_cost: amount,
    operating_cost: amount,
    currency: z.string().regex(/^[A-Z]{3}$/),
    rationale: z.string().min(10).max(2000),
    state: z.enum(["hypothesis", "owner_reviewed"]),
  })
  .strict();
export function businessProjection(value: unknown) {
  const v = businessSchema.parse(value);
  const known = (xs: (number | null)[]) => xs.every((x) => x !== null);
  const projectedProjects = known([
    v.audience,
    v.activation_pct,
    v.retention_pct,
    v.paid_conversion_pct,
  ])
    ? (((((v.audience! * v.activation_pct!) / 100) * v.retention_pct!) / 100) *
        v.paid_conversion_pct!) /
      100
    : null;
  const projectRevenue =
    projectedProjects !== null && v.project_price !== null
      ? projectedProjects * v.project_price
      : null;
  const sponsorship = known([v.sponsor_capacity, v.sponsor_price])
    ? v.sponsor_capacity! * v.sponsor_price!
    : null;
  const labor = known([v.editorial_hours, v.hourly_cost])
    ? v.editorial_hours! * v.hourly_cost!
    : null;
  const total = known([projectRevenue, sponsorship])
    ? projectRevenue! + sponsorship!
    : null;
  const margin = known([total, labor, v.operating_cost])
    ? total! - labor! - v.operating_cost!
    : null;
  return {
    kind: "Owner assumptions and projections — not observed or guaranteed revenue",
    currency: v.currency,
    projectedProjects,
    projectRevenue,
    sponsorship,
    labor,
    total,
    margin,
    formula:
      "audience × activation% × retention% × paid conversion% × hypothesized project price + sponsorship capacity × hypothesized placement price − editorial hours × hourly cost − operating costs",
  };
}
export const placementInventory = [
  {
    id: "research-support",
    name: "Disclosed research support",
    capacity: 1,
    scope:
      "Proposed disclosure placement adjacent to research; no influence over findings.",
  },
  {
    id: "newsletter-sponsor",
    name: "Disclosed newsletter sponsor",
    capacity: 1,
    scope:
      "Proposed distribution placement in an approval-gated newsletter; consent and suppression rules still apply.",
  },
  {
    id: "launch-distribution",
    name: "Disclosed launch distribution",
    capacity: 1,
    scope:
      "Proposed distribution package. Free editorial consideration remains available; no favorable review or ranking is purchased.",
  },
];
export const commercialSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().min(5).max(150),
    placement: z.enum([
      "research-support",
      "newsletter-sponsor",
      "launch-distribution",
    ]),
    scope: z.string().min(20).max(2000),
    starts_on: z.iso.date(),
    ends_on: z.iso.date(),
    content: z.string().min(20).max(5000),
    content_version: z.number().int().positive().max(1000),
    approval: z.enum(["draft", "reviewed"]),
    inquiry: z.enum(["none", "recorded"]),
    booking: z.enum(["none", "proposed", "approved"]),
    booking_reference: z.string().max(1000).default(""),
    payment_reference: z.uuid().nullable(),
    refund_reference: z.uuid().nullable().default(null),
    delivery: z.enum(["not_started", "recorded"]),
    delivery_reference: z.string().max(1000),
    disclosure: z.string().min(20).max(1000),
    impressions: z.number().int().nonnegative().nullable(),
    clicks: z.number().int().nonnegative().nullable(),
    metrics_basis: z.enum(["not_observed", "documented_receipt"]),
    expires_on: z.iso.date(),
    is_demo: z.boolean(),
  })
  .strict()
  .superRefine((v, c) => {
    if (v.ends_on < v.starts_on || v.expires_on < v.starts_on)
      c.addIssue({ code: "custom", message: "Check campaign dates" });
    if (v.booking === "approved" && v.approval !== "reviewed")
      c.addIssue({
        code: "custom",
        message: "Booking approval requires reviewed content version",
      });
    if (v.booking === "approved" && v.booking_reference.length < 10)
      c.addIssue({
        code: "custom",
        message: "Agreed booking requires a documented reference",
      });
    if (
      v.delivery === "recorded" &&
      (v.approval !== "reviewed" || v.booking !== "approved")
    )
      c.addIssue({
        code: "custom",
        message: "Delivery requires a reviewed, agreed booking",
      });
    if (v.delivery === "recorded" && v.delivery_reference.length < 10)
      c.addIssue({
        code: "custom",
        message: "Delivery needs an actual documented reference",
      });
    if (
      v.metrics_basis === "not_observed" &&
      (v.impressions !== null || v.clicks !== null)
    )
      c.addIssue({
        code: "custom",
        message: "Missing delivery evidence is not zero delivery",
      });
    if (
      v.metrics_basis === "documented_receipt" &&
      (v.delivery !== "recorded" || v.delivery_reference.length < 10)
    )
      c.addIssue({
        code: "custom",
        message: "Delivery metrics require documented recorded delivery",
      });
    if (v.clicks !== null && v.impressions !== null && v.clicks > v.impressions)
      c.addIssue({
        code: "custom",
        message: "Clicks exceed documented impressions",
      });
  });
export async function saveCommercial(
  value: unknown,
  actor: string,
  expected: number | null,
) {
  const v = commercialSchema.parse(value);
  if (v.is_demo && !productPreviewAllowed())
    throw Error("Synthetic commercial records require disposable preview");
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "commercial:" + v.placement,
    ]);
    const id = v.id || randomUUID();
    const old = (
      await c.query(
        "SELECT * FROM commercial_campaigns WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (old && old.version !== expected)
      throw Error("Campaign version changed; reload");
    if (old?.is_demo !== undefined && old.is_demo !== v.is_demo)
      throw Error("Cannot change synthetic classification");
    if (
      old &&
      old.record.content !== v.content &&
      (v.content_version <= old.record.content_version ||
        v.approval !== "draft" ||
        v.booking === "approved")
    )
      throw Error("Changed content requires a new version and renewed review");
    if (v.booking === "approved") {
      const overlaps = (
        await c.query(
          "SELECT 1 FROM commercial_campaigns WHERE id<>$1 AND record->>'placement'=$2 AND record->>'booking'='approved' AND record->>'starts_on'<=$3 AND record->>'ends_on'>=$4 LIMIT 1",
          [id, v.placement, v.ends_on, v.starts_on],
        )
      ).rowCount;
      if (overlaps)
        throw Error(
          "Proposed single-slot capacity is already allocated for these dates",
        );
    }
    if (v.payment_reference) {
      const payment = (
        await c.query(
          "SELECT * FROM finance_entries WHERE id=$1 AND kind='revenue' AND observed=true AND settlement='cash'",
          [v.payment_reference],
        )
      ).rows[0];
      if (
        !payment ||
        payment.is_demo !== v.is_demo ||
        String(payment.reference).length < 10
      )
        throw Error(
          "Payment reference must point to matching documented recorded cash, not an estimate or noncash credit",
        );
    }
    if (v.refund_reference) {
      const refund = (
        await c.query(
          "SELECT is_demo FROM finance_entries WHERE id=$1 AND kind='cost' AND observed=true AND settlement='cash'",
          [v.refund_reference],
        )
      ).rows[0];
      if (!refund || refund.is_demo !== v.is_demo)
        throw Error("Refunds require matching documented cash evidence");
    }
    await c.query(
      "INSERT INTO commercial_campaigns(id,record,is_demo) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET record=$2,version=commercial_campaigns.version+1",
      [id, JSON.stringify(v), v.is_demo],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [
        actor,
        "commercial_preview_saved",
        id,
        JSON.stringify({
          previous: old?.record || null,
          record: v,
          note: "No placement published, payment taken or email queued",
        }),
      ],
    );
    return { id };
  });
}
export async function saveBusiness(value: unknown, actor: string) {
  const record = businessSchema.parse(value);
  await transaction(async (c) => {
    const prior = (
      await c.query(
        "SELECT record FROM business_models WHERE id='owner-scenario' FOR UPDATE",
      )
    ).rows[0];
    await c.query(
      "INSERT INTO business_models(id,record,reviewed_by,reviewed_at) VALUES('owner-scenario',$1,$2,$3) ON CONFLICT(id) DO UPDATE SET record=$1,version=business_models.version+1,reviewed_by=$2,reviewed_at=$3",
      [
        JSON.stringify(record),
        record.state === "owner_reviewed" ? actor : null,
        record.state === "owner_reviewed" ? new Date() : null,
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [
        actor,
        "business_hypothesis_saved",
        "owner-scenario",
        JSON.stringify({ previous: prior?.record || null, record }),
      ],
    );
  });
  return businessProjection(record);
}
export async function businessOutcomes() {
  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
    until = new Date().toISOString().slice(0, 10);
  const metrics = (
    await db().query(
      "SELECT event,sum(count)::int n FROM metrics WHERE traffic_class='observed' AND day>=$1 AND day<=$2 GROUP BY event",
      [since, until],
    )
  ).rows;
  const n = (event: string) => metrics.find((r) => r.event === event)?.n || 0;
  const starts = n("scenario_started"),
    briefs = n("decision_brief");
  const commercial = (
    await db().query(
      "SELECT record FROM commercial_campaigns WHERE is_demo=false",
    )
  ).rows;
  return {
    range: { since, until },
    basis:
      "Accepted first-party event counts; not unique people or certified human traffic",
    starts,
    briefs,
    activation: starts > 0 && briefs <= starts ? briefs / starts : null,
    activation_denominator: starts,
    return_events: n("project_reopened"),
    paid_conversion: null,
    paid_conversion_note:
      "No verified customer payment-to-account evidence is supplied. Preview entitlements are not paid subscriptions.",
    consented_subscribers: (
      await db().query(
        "SELECT count(*)::int n FROM subscribers WHERE status='active' AND is_demo=false",
      )
    ).rows[0].n,
    inquiries: commercial.filter((c) => c.record.inquiry === "recorded").length,
    bookings: commercial.filter((c) => c.record.booking === "approved").length,
    documented_cash_references: commercial.filter(
      (c) => c.record.payment_reference,
    ).length,
    recorded_deliveries: commercial.filter(
      (c) => c.record.delivery === "recorded",
    ).length,
    refunds: commercial.filter((c) => c.record.refund_reference).length,
    affiliate_receipts: (
      await db().query(
        "SELECT settlement,currency,observed,sum(amount)::text amount FROM finance_entries WHERE kind='affiliate_conversion' AND is_demo=false GROUP BY settlement,currency,observed",
      )
    ).rows,
  };
}
