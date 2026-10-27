import { reviewRequested } from "./review-policy";
import { demoAllowed } from "./demo";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "./db";
import { publicUrl } from "./security";
export const priceSchema = z.object({
  product_slug: z.string().min(1),
  plan: z.string().min(1).max(100),
  amount: z.coerce.number().finite().nonnegative().max(99999999),
  currency: z.string().regex(/^[A-Z]{3}$/),
  unit: z.string().min(1).max(100),
  source_url: z.string(),
  observed_at: z.iso.date(),
  note: z.string().max(1000),
  verified: z.boolean(),
});
export function priceChanged(
  a: { amount: string | number; currency: string; unit: string },
  b: { amount: string | number; currency: string; unit: string },
) {
  return (
    Number(a.amount) !== Number(b.amount) ||
    a.currency !== b.currency ||
    a.unit !== b.unit
  );
}
export function priceState(
  row: { verified_at: unknown; observed_at: unknown; conflict: boolean },
  now = Date.now(),
) {
  if (row.conflict) return "conflict";
  if (!row.verified_at) return "unverified";
  if (now - new Date(String(row.observed_at)).getTime() > 7 * 86400000)
    return "stale";
  return "verified";
}
export async function recordPrice(value: unknown, actor: string) {
  const p = priceSchema.parse(value);
  publicUrl(p.source_url);
  if (new Date(p.observed_at).getTime() > Date.now())
    throw new Error("Future pricing observation");
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      p.product_slug + ":" + p.plan,
    ]);
    const product = (
      await c.query(
        "SELECT is_demo,data_identity FROM products WHERE slug=$1",
        [p.product_slug],
      )
    ).rows[0];
    if (product?.data_identity)
      throw Error(
        "Managed pricing requires shared observation import and evidence review",
      );
    if (product?.is_demo && !demoAllowed())
      throw new Error("Demo price requires local mode");
    const latest = (
      await c.query(
        "SELECT * FROM pricing_snapshots WHERE product_slug=$1 AND plan=$2 ORDER BY created_at DESC LIMIT 1",
        [p.product_slug, p.plan],
      )
    ).rows[0];
    const conflict = Boolean(
      latest &&
      (latest.observed_at instanceof Date
        ? latest.observed_at.toISOString()
        : String(latest.observed_at)
      ).slice(0, 10) === p.observed_at &&
      priceChanged(latest, p),
    );
    const id = randomUUID();
    await c.query(
      "INSERT INTO pricing_snapshots(id,product_slug,plan,amount,currency,unit,source_url,observed_at,verified_at,conflict,note,is_demo,reader_withdrawn) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)",
      [
        id,
        p.product_slug,
        p.plan,
        p.amount,
        p.currency,
        p.unit,
        p.source_url,
        p.observed_at,
        p.verified && !conflict ? new Date() : null,
        conflict,
        p.note,
        Boolean(product?.is_demo),
      ],
    );
    if (conflict)
      await c.query(
        "UPDATE pricing_snapshots SET conflict=true,verified_at=null WHERE product_slug=$1 AND plan=$2 AND observed_at=$3",
        [p.product_slug, p.plan, p.observed_at],
      );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [
        actor,
        conflict
          ? "pricing_conflict"
          : latest && priceChanged(latest, p)
            ? "pricing_changed"
            : "pricing_recorded",
        p.product_slug,
        JSON.stringify({ snapshot: id }),
      ],
    );
    return { id, conflict };
  });
}
export async function resolvePrice(id: string, actor: string) {
  await transaction(async (c) => {
    const row = (
      await c.query("SELECT * FROM pricing_snapshots WHERE id=$1 FOR UPDATE", [
        id,
      ])
    ).rows[0];
    if (!row) throw new Error("Missing price");
    await c.query(
      "UPDATE pricing_snapshots SET conflict=false,verified_at=now() WHERE id=$1",
      [id],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'pricing_conflict_resolved',$2)",
      [actor, id],
    );
  });
}
export async function prices(slug: string) {
  return (
    await db().query(
      "SELECT * FROM reader_prices WHERE product_slug=$1 AND (NOT $3 OR is_demo=true) AND (is_demo=false OR $2) ORDER BY created_at DESC LIMIT 30",
      [slug, demoAllowed(), reviewRequested()],
    )
  ).rows;
}
