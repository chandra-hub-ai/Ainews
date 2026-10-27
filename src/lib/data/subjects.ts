import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db, transaction } from "../db";
import { provenanceSchema } from "./schema";
import { contributionLink } from "../contributions/schema";
import { productPreviewAllowed } from "../decisions/engine";
export const subjectSchema = z
  .object({
    id: z.uuid().optional(),
    kind: z.enum(["provider", "endpoint", "plan"]),
    name: z.string().min(2).max(150),
    product_slug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(100)
      .nullable(),
    provider_id: z.uuid().nullable(),
    model_version_id: z.uuid().nullable(),
    url: z
      .string()
      .max(2048)
      .nullable()
      .refine((v) => {
        if (v === null) return true;
        try {
          contributionLink(v);
          return true;
        } catch {
          return false;
        }
      }),
    billing_basis: z.string().max(1000),
    conditions: z.string().max(2000),
    provenance: provenanceSchema,
    is_demo: z.boolean(),
  })
  .strict();
export async function saveSubject(
  value: unknown,
  actor: string,
  version: number | null,
) {
  const v = subjectSchema.parse(value);
  if (v.is_demo && !productPreviewAllowed())
    throw Error("Synthetic context requires the product fixture");
  const id = v.id || randomUUID();
  await transaction(async (c) => {
    const old = (
      await c.query("SELECT * FROM data_subjects WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (old && old.version !== version)
      throw Error("Context version changed; reload");
    if (old && old.kind !== v.kind)
      throw Error("Provider, endpoint and plan identities are distinct");
    if (old && old.is_demo !== v.is_demo)
      throw Error("Cannot change synthetic classification");
    if (
      v.product_slug &&
      !(await c.query("SELECT 1 FROM products WHERE slug=$1", [v.product_slug]))
        .rowCount
    )
      throw Error("Related product unavailable");
    if (
      v.provider_id &&
      !(
        await c.query(
          "SELECT 1 FROM data_subjects WHERE id=$1 AND kind='provider'",
          [v.provider_id],
        )
      ).rowCount
    )
      throw Error("Provider identity unavailable");
    if (
      v.model_version_id &&
      !(
        await c.query(
          "SELECT 1 FROM products WHERE data_identity->>'id'=$1 AND data_identity->>'type'='model'",
          [v.model_version_id],
        )
      ).rowCount
    )
      throw Error("Model version identity unavailable");
    await c.query(
      'INSERT INTO data_subjects(id,kind,record,is_demo) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET record=$3,version=data_subjects.version+1,review=\'{"state":"pending","permission":"unknown"}\'',
      [id, v.kind, JSON.stringify(v), v.is_demo],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [
        actor,
        "data_subject_saved",
        id,
        JSON.stringify({ previous: old?.record || null, record: v }),
      ],
    );
  });
  return { id };
}
export async function relatedSubjects(slug: string, preview = false) {
  if (preview && !productPreviewAllowed()) throw Error("Preview unavailable");
  const rows = (
    await db().query(
      "SELECT id,kind,record,review FROM data_subjects WHERE record->>'product_slug'=$1 AND is_demo=$2 ORDER BY kind,id LIMIT 20",
      [slug, preview],
    )
  ).rows;
  return preview
    ? rows
    : rows.filter(
        (r) =>
          r.review.state === "approved" &&
          r.review.permission === "allowed" &&
          r.review.released_on &&
          r.review.actor &&
          r.review.reviewed_on,
      );
}
