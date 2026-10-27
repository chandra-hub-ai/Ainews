import { z } from "zod";
import { contributionLink } from "../src/lib/contributions/schema";
const date = z.iso
  .date()
  .refine(
    (d) => d <= new Date().toISOString().slice(0, 10),
    "Future source date",
  );
export const evidenceInput = z
  .object({
    schema_version: z.literal(1),
    synthetic: z.boolean(),
    sources: z
      .array(
        z
          .object({
            id: z.string().min(1).max(100),
            publisher: z.string().min(1).max(150),
            url: z.string().refine((v) => {
              try {
                contributionLink(v);
                return true;
              } catch {
                return false;
              }
            }),
            published_on: date.nullable(),
            observed_on: date.nullable(),
            permission: z.enum(["allowed", "unknown", "restricted"]),
            attribution: z.string().min(1).max(1000),
            limitations: z.string().min(1).max(2000),
            text: z.string().max(10000),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    candidates: z
      .array(
        z
          .object({
            key: z
              .string()
              .regex(/^[a-z0-9-]+$/)
              .max(100),
            previous_revision: z.uuid().nullable().optional(),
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
            title: z.string().min(1).max(200),
            summary: z.string().min(1).max(1500),
            authored_body: z.string().min(1).max(15000),
            topics: z.array(z.string().min(1).max(100)).min(1).max(12),
            aliases: z.array(z.string().max(150)).max(20),
            related_keys: z.array(z.string().max(100)).max(30),
            claims: z
              .array(
                z
                  .object({
                    text: z.string().min(1).max(2000),
                    source: z.string().max(100),
                    quote: z.string().min(1).max(2000),
                  })
                  .strict(),
              )
              .max(20),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      new Set(v.sources.map((s) => s.id)).size !== v.sources.length ||
      new Set(v.candidates.map((d) => d.key)).size !== v.candidates.length
    )
      c.addIssue({ code: "custom", message: "Duplicate input identity" });
    if (v.sources.some((s) => s.permission === "restricted"))
      c.addIssue({
        code: "custom",
        message: "Restricted source text is not accepted",
      });
    for (const d of v.candidates) {
      if (d.related_keys.some((k) => !v.candidates.some((d) => d.key === k)))
        c.addIssue({
          code: "custom",
          message: "Unknown candidate relationship",
        });
      if (d.claims.some((x) => !v.sources.some((s) => s.id === x.source)))
        c.addIssue({
          code: "custom",
          message: "Claim references an absent source",
        });
    }
  });
