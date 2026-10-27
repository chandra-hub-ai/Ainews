import { reviewRequested } from "./review-policy";
import { demoAllowed } from "./demo";
import { z } from "zod";
import { products as seeds, topics } from "./catalog";
import { db, configured, transaction } from "./db";
import { publicUrl } from "./security";
export const productSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(100),
    name: z.string().min(1).max(150),
    vendor: z.string().min(1).max(150),
    symbol: z.string().max(8),
    category: z.string().refine((s) => topics.includes(s)),
    url: z.string().refine((s) => {
      try {
        publicUrl(s);
        return true;
      } catch {
        return false;
      }
    }),
    pricing: z.string().min(1).max(1000),
    capabilities: z.string().min(1).max(3000),
    limitations: z.string().min(1).max(3000),
    fit: z.string().min(1).max(2000),
    checked: z.iso.date(),
    demo: z.boolean().optional(),
  })
  .strict();
export type Product = z.infer<typeof productSchema> & {
  entity_type?: "model" | "tool";
  aliases?: string[];
  exact_version?: string | null;
};
export async function catalog(): Promise<Product[]> {
  if (!configured()) return seeds;
  return (
    await db().query(
      `SELECT * FROM (SELECT p.record,p.is_demo,p.data_identity FROM reader_products p WHERE p.verified_at IS NOT NULL AND (p.is_demo=false OR $1) AND (NOT $2 OR p.is_demo=true) AND (p.data_identity IS NULL OR (p.data_review->>'state'='approved' AND p.data_review->>'permission'='allowed' AND p.data_review->>'released_on' IS NOT NULL AND EXISTS(SELECT 1 FROM data_observations o WHERE o.entity_slug=p.slug AND o.payload->>'kind'='profile' AND o.review->>'state'='approved' AND o.review->>'permission'='allowed' AND o.created_at<=(p.data_review->>'released_on')::timestamptz)))
 UNION ALL SELECT s.record,false,NULL::jsonb FROM jsonb_array_elements($3::jsonb) s(record) WHERE NOT EXISTS(SELECT 1 FROM products p WHERE p.slug=s.record->>'slug')) catalog_rows ORDER BY record->>'slug'`,
      [demoAllowed(), reviewRequested(), JSON.stringify(seeds)],
    )
  ).rows.map((r) => ({
    ...productSchema.parse(r.record),
    demo: r.is_demo,
    entity_type: r.data_identity?.type,
    aliases: r.data_identity?.aliases,
    exact_version: r.data_identity?.exact_version,
  }));
}
export async function saveProduct(
  value: unknown,
  actor: string,
  verified: boolean,
) {
  const p = productSchema.parse(value);
  if (p.demo && !demoAllowed())
    throw new Error("Demo records require isolated local mode");
  if (new Date(p.checked).getTime() > Date.now())
    throw new Error("Future verification");
  await transaction(async (c) => {
    if (
      (
        await c.query(
          "SELECT 1 FROM products WHERE slug=$1 AND data_identity IS NOT NULL",
          [p.slug],
        )
      ).rowCount
    )
      throw Error(
        "Managed data profiles require import preview and evidence review",
      );
    await c.query(
      "INSERT INTO products(slug,record,verified_at,is_demo,reader_withdrawn) VALUES($1,$2,$3,$4,true) ON CONFLICT(slug) DO UPDATE SET record=$2,verified_at=$3,archived=false,version=products.version+1,is_demo=products.is_demo OR $4",
      [
        p.slug,
        JSON.stringify(p),
        verified ? new Date(p.checked) : null,
        Boolean(p.demo),
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'save_product',$2)",
      [actor, p.slug],
    );
  });
  return p;
}
export async function archiveProduct(slug: string, actor: string) {
  await transaction(async (c) => {
    await c.query("UPDATE products SET archived=true WHERE slug=$1", [slug]);
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'archive_product',$2)",
      [actor, slug],
    );
  });
}
