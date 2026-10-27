import { z } from "zod";
import { createHash } from "node:crypto";
import { contributionLink } from "../contributions/schema";
const text = (n: number) => z.string().trim().min(1).max(n);
const date = z.iso
  .date()
  .refine(
    (d) => d <= new Date().toISOString().slice(0, 10),
    "Future evidence date",
  );
const source = z
  .object({
    id: text(150),
    publisher: text(150),
    url: text(2048).refine((v) => {
      try {
        contributionLink(v);
        return true;
      } catch {
        return false;
      }
    }),
    published_on: date.nullable(),
    observed_on: date.nullable(),
    attribution: text(1000),
    restrictions: text(2000),
    excerpt: z.string().max(5000),
  })
  .strict();
export const documentSchema = z
  .object({
    id: z.uuid(),
    revision_id: z.uuid(),
    previous_revision: z.uuid().nullable(),
    kind: z.enum([
      "update",
      "analysis",
      "tool",
      "model",
      "pricing",
      "glossary",
      "guide",
      "path",
    ]),
    slug: text(150).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: text(200),
    summary: text(1500),
    body: text(30000),
    topics: z.array(text(100)).min(1).max(12),
    aliases: z.array(text(150)).max(30),
    related: z.array(z.uuid()).max(40),
    sources: z.array(source).max(12),
    claims: z
      .array(
        z
          .object({
            id: text(100),
            text: text(3000),
            sources: z.array(text(150)).max(12),
            verified_on: date.nullable(),
            limitations: z.string().max(2000),
          })
          .strict(),
      )
      .max(30),
    synthetic: z.boolean(),
    gaps: z.array(text(1000)).max(30),
    attributes: z.record(
      z.string().max(100),
      z.union([
        z.string().max(5000),
        z.number().finite(),
        z.boolean(),
        z.null(),
      ]),
    ),
    correction: z.string().max(1500),
    content_hash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict()
  .superRefine((d, c) => {
    if (
      new Set(d.sources.map((s) => s.id)).size !== d.sources.length ||
      new Set(d.claims.map((c) => c.id)).size !== d.claims.length
    )
      c.addIssue({
        code: "custom",
        message: "Evidence and claim identities must be unique",
      });
    for (const claim of d.claims)
      if (claim.sources.some((id) => !d.sources.some((s) => s.id === id)))
        c.addIssue({ code: "custom", message: "Claim source is missing" });
    if (
      /!\[[^\]]*\]\s*\(|<\s*(?:script|iframe|img|object|embed)\b/i.test(d.body)
    )
      c.addIssue({
        code: "custom",
        message: "Embedded code and remote media are unsupported",
      });
    if (d.content_hash && d.content_hash !== documentDigest(d))
      c.addIssue({ code: "custom", message: "Content hash differs" });
  });
export const bundleSchema = z
  .object({
    schema_version: z.literal(1),
    id: z.uuid(),
    title: text(200),
    documents: z.array(documentSchema).min(1).max(500),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      /BEGIN [A-Z ]*PRIVATE KEY|(?:api[_-]?key|token_secret|password)\s*[:=]\s*[A-Za-z0-9]{12}/i.test(
        JSON.stringify(v),
      )
    )
      c.addIssue({
        code: "custom",
        message: "Credentials are not editorial content",
      });
    for (const key of ["id", "revision_id", "slug"] as const)
      if (new Set(v.documents.map((d) => d[key])).size !== v.documents.length)
        c.addIssue({ code: "custom", message: "Duplicate " + key });
  });
export type OfflineDocument = z.infer<typeof documentSchema>;
function canonical(v: unknown): string {
  return v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : "{" +
        Object.keys(v)
          .sort()
          .map(
            (k) =>
              JSON.stringify(k) +
              ":" +
              canonical((v as Record<string, unknown>)[k]),
          )
          .join(",") +
        "}";
}
export function documentDigest(value: unknown) {
  const d = { ...(value as Record<string, unknown>) };
  delete d.content_hash;
  return createHash("sha256").update(canonical(d)).digest("hex");
}
export function stableId(value: string) {
  let h = createHash("sha256").update(value).digest("hex").slice(0, 32);
  h = h.slice(0, 12) + "5" + h.slice(13, 16) + "8" + h.slice(17);
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    h.slice(12, 16),
    h.slice(16, 20),
    h.slice(20),
  ].join("-");
}
export function priority(d: OfflineDocument) {
  const age = d.sources.flatMap((s) =>
    s.published_on ? [Date.parse(s.published_on)] : [],
  );
  return [
    {
      factor: "Relevance",
      points: d.topics.includes("AI Coding Tools") ? 3 : 1,
      reason: "Recorded topic fit; not audience demand",
    },
    {
      factor: "Significance",
      points: /pricing|security|deprecat|capabilit/i.test(
        d.title + " " + d.summary,
      )
        ? 3
        : 1,
      reason: "Material-change terms in supplied text; human review required",
    },
    {
      factor: "Source quality",
      points: d.claims.length && d.claims.every((c) => c.verified_on) ? 2 : 0,
      reason:
        "Unverified claims do not earn verification points; an official URL is not verification",
    },
    {
      factor: "Freshness",
      points:
        age.length && Date.now() - Math.max(...age) < 7 * 86400000 ? 2 : 0,
      reason: "Source publication date, never refreshed observation date",
    },
    {
      factor: "Novelty / duplication",
      points: 0,
      reason: "Stable identity and hash deduplication; no popularity estimate",
    },
  ];
}
