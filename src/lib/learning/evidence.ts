import { z } from "zod";
import { publicUrl } from "../security";
export const evidenceTypes = [
  "vendor-documentation",
  "independent-benchmark",
  "analyst-research",
  "news-reporting",
  "savan-evaluation",
] as const;
const nonempty = z.string().trim().min(1);
const date = z.iso
  .date()
  .refine(
    (value) => new Date(value).getTime() <= Date.now(),
    "Future evidence date",
  );
const referenceUrl = z.url().refine((value) => {
  try {
    publicUrl(value);
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}, "A public HTTPS reference is required");
export const assessmentSchema = z
  .object({
    id: nonempty,
    type: z.enum(evidenceTypes),
    title: nonempty,
    publisher: nonempty,
    author: nonempty.nullable(),
    publishedAt: date,
    url: referenceUrl,
    access: z.enum(["open", "restricted", "unknown"]),
    accessNotes: nonempty,
    methodology: nonempty.nullable(),
    supportedClaims: z.array(nonempty).min(1),
    usagePermission: z.enum(["unreviewed", "link-only", "licensed-excerpt"]),
    reviewStatus: z.enum(["pending", "reviewed"]),
    reviewer: nonempty.nullable(),
    reviewedAt: date.nullable(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (
      r.reviewStatus === "reviewed" &&
      (!r.reviewer || !r.reviewedAt || r.usagePermission === "unreviewed")
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Reviewed evidence needs accountable review and a usage decision",
      });
    if (
      r.reviewStatus === "reviewed" &&
      ["independent-benchmark", "savan-evaluation"].includes(r.type) &&
      !r.methodology
    )
      ctx.addIssue({
        code: "custom",
        message: "Measured evidence needs a reviewable methodology",
      });
  });
export type Assessment = z.infer<typeof assessmentSchema>;
export const protocolSchema = z
  .object({
    id: nonempty,
    version: nonempty,
    task: nonempty,
    dataset: z
      .object({ name: nonempty, version: nonempty, digest: nonempty })
      .strict(),
    configuration: z
      .record(nonempty, nonempty)
      .refine(
        (value) => Object.keys(value).length > 0,
        "Controlled configuration is required",
      ),
    environment: z
      .record(nonempty, nonempty)
      .refine(
        (value) => Object.keys(value).length > 0,
        "Environment is required",
      ),
    qualityMetric: nonempty,
    scoringMethod: nonempty,
    scoreUnit: nonempty,
    scoreDirection: z.enum(["higher", "lower"]),
    latencyBoundary: z.enum(["first-token", "end-to-end"]),
    latencyStatistic: nonempty,
    throughputUnit: nonempty,
    load: nonempty,
    costCurrency: nonempty,
    costBasis: nonempty,
    tokenizerBasis: nonempty,
    cacheAndWarmup: nonempty,
    harnessVersion: nonempty,
  })
  .strict();
export type EvaluationProtocol = z.infer<typeof protocolSchema>;
export const evaluationSchema = z
  .object({
    id: nonempty,
    assessmentId: nonempty,
    origin: z.enum(["external-reported", "savan-run"]),
    tool: nonempty,
    toolVersion: nonempty,
    model: nonempty,
    modelVersion: nonempty,
    evaluatedAt: date,
    protocol: protocolSchema,
    qualityValue: z.number().finite(),
    latencyMs: z.number().finite().nonnegative(),
    throughput: z.number().finite().nonnegative(),
    cost: z.number().finite().nonnegative().nullable(),
    inputTokens: z.number().int().nonnegative().nullable(),
    outputTokens: z.number().int().nonnegative().nullable(),
    costEvidence: nonempty.nullable(),
    runs: z.number().int().min(1),
    variability: z.object({ method: nonempty, description: nonempty }).strict(),
    evaluator: z
      .object({ name: nonempty, organization: nonempty, conflicts: nonempty })
      .strict(),
    limitations: z.array(nonempty).min(1),
    reproductionInstructions: nonempty,
    artifacts: z.array(referenceUrl).min(1),
    reviewStatus: z.enum(["pending", "reviewed"]),
    reviewer: nonempty.nullable(),
    reviewedAt: date.nullable(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.reviewStatus === "reviewed" && (!r.reviewer || !r.reviewedAt))
      ctx.addIssue({
        code: "custom",
        message: "Measurements need accountable review",
      });
    if (r.cost !== null && !r.costEvidence)
      ctx.addIssue({
        code: "custom",
        message: "Cost needs its billing evidence",
      });
  });
export type Evaluation = z.infer<typeof evaluationSchema>;
const stable = (value: unknown): string =>
  value && typeof value === "object" && !Array.isArray(value)
    ? JSON.stringify(
        Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [k, stable(v)]),
        ),
      )
    : JSON.stringify(value);
export function protocolDifferences(
  a: EvaluationProtocol,
  b: EvaluationProtocol,
) {
  return (Object.keys(a) as (keyof EvaluationProtocol)[]).filter(
    (key) => stable(a[key]) !== stable(b[key]),
  );
}
export function comparisonReadiness(
  a: unknown,
  b: unknown,
  sources: readonly Assessment[],
) {
  const left = evaluationSchema.safeParse(a),
    right = evaluationSchema.safeParse(b);
  if (!left.success || !right.success)
    return {
      comparable: false,
      reasons: ["Complete measurement records are unavailable"],
    };
  const reasons: string[] = [];
  if (left.data.id === right.data.id)
    reasons.push("Distinct evaluation records are required");
  for (const result of [left.data, right.data]) {
    const source = sources
      .map((s) => assessmentSchema.safeParse(s))
      .find((s) => s.success && s.data.id === result.assessmentId);
    if (
      !source?.success ||
      source.data.reviewStatus !== "reviewed" ||
      source.data.access !== "open" ||
      !source.data.methodology ||
      source.data.type !==
        (result.origin === "savan-run"
          ? "savan-evaluation"
          : "independent-benchmark")
    )
      reasons.push("Reviewed, accessible measured evidence is required");
    if (result.reviewStatus !== "reviewed" || result.runs < 2)
      reasons.push("Reviewed repeated measurements are required");
  }
  if (left.data.origin !== right.data.origin)
    reasons.push("External reported and Savan-run measurements stay separate");
  if (protocolDifferences(left.data.protocol, right.data.protocol).length)
    reasons.push("Task, dataset, metrics or controlled conditions differ");
  if (left.data.runs !== right.data.runs) reasons.push("Run counts differ");
  return { comparable: reasons.length === 0, reasons: [...new Set(reasons)] };
}
// No report access, permissions, measurements or independent assessments claimed.
export const assessments: Assessment[] = [];
export const evaluations: Evaluation[] = [];
export const researchLeads = ["Gartner", "Forrester", "Reuters"];
