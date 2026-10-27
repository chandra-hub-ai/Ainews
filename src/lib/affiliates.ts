import { reviewRequested } from "./review-policy";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "./db";
import { publicUrl } from "./security";
export const affiliateSchema = z.object({
  id: z.uuid().optional(),
  vendor: z.string().min(1).max(150),
  product: z.string().min(1).max(150),
  destination_url: z.string(),
  affiliate_url: z.string().optional(),
  program_status: z.enum(["pending", "approved", "rejected", "suspended"]),
  approved: z.boolean(),
  active: z.boolean(),
  disclosure: z.string().min(20).max(2000),
  verified: z.boolean(),
});
export function affiliateAllowed(row: {
  approved: boolean;
  active: boolean;
  program_status: string;
  affiliate_url?: string;
  disclosure: string;
  verified_at: unknown;
}) {
  return (
    row.approved &&
    row.active &&
    row.program_status === "approved" &&
    Boolean(row.affiliate_url && row.disclosure) &&
    Boolean(row.verified_at) &&
    Date.now() - new Date(String(row.verified_at)).getTime() < 30 * 86400000
  );
}
export async function saveAffiliate(value: unknown, actor: string) {
  const a = affiliateSchema.parse(value);
  publicUrl(a.destination_url);
  if (a.affiliate_url) publicUrl(a.affiliate_url);
  if (
    a.active &&
    (!a.approved ||
      a.program_status !== "approved" ||
      !a.verified ||
      !a.affiliate_url)
  )
    throw new Error(
      "Active link requires approval, verification, destination and disclosure",
    );
  const id = a.id || randomUUID();
  await transaction(async (c) => {
    await c.query(
      "INSERT INTO affiliates(id,vendor,product,destination_url,affiliate_url,program_status,approved,active,disclosure,verified_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(id) DO UPDATE SET vendor=$2,product=$3,destination_url=$4,affiliate_url=$5,program_status=$6,approved=$7,active=$8,disclosure=$9,verified_at=$10",
      [
        id,
        a.vendor,
        a.product,
        a.destination_url,
        a.affiliate_url || null,
        a.program_status,
        a.approved,
        a.active,
        a.disclosure,
        a.verified ? new Date() : null,
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'save_affiliate',$2)",
      [actor, id],
    );
  });
  return id;
}
export async function approvedAffiliate(product: string) {
  if (reviewRequested() || process.env.EXTERNAL_REDIRECTS_ENABLED !== "true")
    return undefined;
  const rows = (
    await db().query(
      "SELECT * FROM affiliates WHERE product=$1 ORDER BY verified_at DESC",
      [product],
    )
  ).rows;
  return rows.find(affiliateAllowed);
}
