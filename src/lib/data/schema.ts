import { z } from "zod";
import { contributionLink } from "../contributions/schema";
import { productSchema } from "../products";
export const text = (n: number) => z.string().trim().min(1).max(n);
const date = z.iso
  .date()
  .refine(
    (v) => v <= new Date().toISOString().slice(0, 10),
    "Future dates are not evidence",
  );
const link = text(2048).refine((v) => {
  try {
    contributionLink(v);
    return true;
  } catch {
    return false;
  }
}, "Unsafe HTTPS URL");
const nullable = text(500).nullable();
export const identitySchema = z
  .object({
    id: z.uuid(),
    type: z.enum(["model", "tool"]),
    aliases: z.array(text(150)).max(12),
    exact_version: text(150).nullable(),
    categories: z.array(text(100)).min(1).max(8),
    use_cases: z.array(text(300)).max(10),
    related_ids: z.array(z.uuid()).max(10),
  })
  .strict();
export const provenanceSchema = z
  .object({
    publisher: text(150),
    url: link,
    evidence_type: z.enum([
      "vendor claim",
      "independent benchmark",
      "analyst research",
      "news reporting",
      "Savan evaluation",
      "editorial interpretation",
    ]),
    published_on: date.nullable(),
    observed_on: date,
    source_id: nullable,
    content_version: nullable,
    excerpt: text(3000),
    attribution: text(1000),
    restrictions: text(1000),
  })
  .strict();
const common = {
  key: text(150),
  provenance: provenanceSchema,
  change: z.enum([
    "newly observed",
    "source-reported change",
    "correction",
    "withdrawal",
    "superseded",
  ]),
  replaces: text(150).nullable(),
  change_note: text(1000),
  applicable_version: text(150).nullable(),
  conditions: text(2000),
};
const price = z
  .object({
    ...common,
    kind: z.literal("pricing"),
    value_state: z.enum(["known", "unknown", "unavailable"]),
    amount: z.number().finite().nonnegative().max(1e9).nullable(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .nullable(),
    unit: text(100),
    component: z.enum(["seat", "input", "output", "cached", "batch", "other"]),
    plan: nullable,
    provider: nullable,
    region: nullable,
    effective_on: date.nullable(),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      v.value_state === "known"
        ? v.amount === null || v.currency === null
        : v.amount !== null
    )
      c.addIssue({
        code: "custom",
        message:
          "Known prices require amount/currency; unknown prices require null amount",
      });
  });
const capability = z
  .object({
    ...common,
    kind: z.literal("capability"),
    capability: text(300),
    requirement_key: z
      .enum([
        "terminal",
        "ide",
        "git",
        "ci",
        "self_hosted",
        "managed",
        "no_training",
        "data_residency",
      ])
      .nullable()
      .default(null),
    support: z.enum(["supported", "not supported", "not established"]),
    limitation: z.boolean(),
  })
  .strict();
const evaluation = z
  .object({
    ...common,
    kind: z.literal("evaluation"),
    task: text(300),
    metric: text(150),
    value: z.number().finite().nullable(),
    unit: text(100),
    direction: z.enum(["higher", "lower", "not established"]),
    dataset_version: nullable,
    protocol_version: nullable,
    configuration: nullable,
    evaluated_on: date.nullable(),
    runs: z.number().int().positive().max(1000000).nullable(),
    variability: nullable,
    scale: nullable.default(null),
    evaluator: text(150),
    limitations: text(2000),
  })
  .strict();
const identityEvidence = z
  .object({ ...common, kind: z.literal("profile") })
  .strict();
export const observationSchema = z
  .union([price, capability, evaluation, identityEvidence])
  .superRefine((v, c) => {
    if (
      v.kind === "evaluation" &&
      v.value !== null &&
      [
        "analyst research",
        "news reporting",
        "editorial interpretation",
      ].includes(v.provenance.evidence_type)
    )
      c.addIssue({
        code: "custom",
        message:
          "Journalism and analyst/editorial assessments are not benchmark measurements; retain them as attributed profile evidence.",
      });

    if (
      ["correction", "withdrawal", "superseded"].includes(v.change) &&
      !v.replaces
    )
      c.addIssue({
        code: "custom",
        message: "History action requires a prior observation key",
      });
    if (v.replaces === v.key)
      c.addIssue({ code: "custom", message: "Cannot replace itself" });
  });
export const entrySchema = z
  .object({
    profile: productSchema.omit({ demo: true }),
    identity: identitySchema,
    demo: z.boolean(),
    observations: z.array(observationSchema).min(1).max(40),
  })
  .strict()
  .superRefine((v, c) => {
    if (!v.observations.some((o) => o.kind === "profile"))
      c.addIssue({
        code: "custom",
        message: "Profile claims require profile evidence",
      });
    if (
      new Set(v.observations.map((o) => o.key)).size !== v.observations.length
    )
      c.addIssue({ code: "custom", message: "Duplicate observation keys" });
  });
export type Entry = z.infer<typeof entrySchema>;
export type Observation = z.infer<typeof observationSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type Review = {
  state: "pending" | "approved" | "conflict" | "withdrawn";
  permission: "unknown" | "allowed" | "restricted";
  actor?: string;
  reviewed_on?: string;
  released_on?: string;
  note?: string;
};
export const reviewSchema = z
  .object({
    state: z.enum(["pending", "approved", "conflict", "withdrawn"]),
    permission: z.enum(["unknown", "allowed", "restricted"]),
    note: text(2000),
  })
  .strict();
export interface DataConnector {
  id: string;
  convert(input: unknown): unknown[];
}
export const manualConnector: DataConnector = {
  id: "manual-json-v1",
  convert(input) {
    if (!Array.isArray(input)) throw Error("Expected JSON array");
    return input;
  },
};
export function parseImport(
  input: unknown,
  connector: DataConnector = manualConnector,
) {
  const bytes = Buffer.byteLength(JSON.stringify(input) ?? "");
  if (bytes > 262144) throw Error("Import exceeds 256 KiB");
  const rows = connector.convert(input);
  if (rows.length < 1 || rows.length > 20)
    throw Error("Import requires 1–20 records");
  return rows.map((v, index) => {
    const result = entrySchema.safeParse(v);
    return result.success
      ? { index, entry: result.data }
      : {
          index,
          error: result.error.issues
            .map((i) => i.path.join(".") + ": " + i.message)
            .join("; ")
            .slice(0, 1500),
        };
  });
}
export function comparable(a: Observation, b: Observation) {
  if (a.kind !== "evaluation" || b.kind !== "evaluation") return false;
  const fields = [
    "task",
    "metric",
    "unit",
    "direction",
    "dataset_version",
    "protocol_version",
    "configuration",
    "conditions",
    "scale",
  ] as const;
  return (
    a.value !== null &&
    b.value !== null &&
    a.applicable_version !== null &&
    b.applicable_version !== null &&
    a.evaluated_on !== null &&
    b.evaluated_on !== null &&
    fields.every((k) => Boolean(a[k]) && a[k] === b[k]) &&
    a.direction !== "not established"
  );
}
