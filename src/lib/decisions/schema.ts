import { z } from "zod";
import { costScenarioSchema, emptyCosts } from "./costs";
export const requirementKeys = [
  "terminal",
  "ide",
  "git",
  "ci",
  "self_hosted",
  "managed",
  "no_training",
  "data_residency",
] as const;
export const decisionInputSchema = z
  .object({
    task: z.string().trim().min(20).max(1200),
    team_size: z.number().int().min(1).max(100),
    deployment: z.enum(["managed", "self_hosted", "either"]),
    data_handling: z.enum([
      "standard",
      "no_training",
      "data_residency",
      "unknown",
    ]),
    integrations: z
      .array(z.enum(["terminal", "ide", "git", "ci"]))
      .min(1)
      .max(4),
    budget: z.number().finite().nonnegative().max(1e9).nullable(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    latency_target_ms: z.number().finite().positive().max(3600000).nullable(),
    candidates: z
      .array(
        z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .max(100),
      )
      .min(2)
      .max(3),
    costs: z
      .array(
        z
          .object({
            candidate: z.string().max(100),
            scenario: costScenarioSchema,
          })
          .strict(),
      )
      .max(3),
    previous_digest: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .nullable(),
  })
  .strict()
  .superRefine((v, c) => {
    if (new Set(v.candidates).size !== v.candidates.length)
      c.addIssue({
        code: "custom",
        message: "Choose two or three different candidates",
      });
    if (
      new Set(v.costs.map((x) => x.candidate)).size !== v.costs.length ||
      v.costs.some((x) => !v.candidates.includes(x.candidate))
    )
      c.addIssue({
        code: "custom",
        message: "Cost scenarios must match distinct selected candidates",
      });
  });
export type DecisionInput = z.infer<typeof decisionInputSchema>;
export const emptyDecision: DecisionInput = {
  task: "Evaluate a coding workflow for repository changes, tests and human review.",
  team_size: 3,
  deployment: "either",
  data_handling: "unknown",
  integrations: ["git"],
  budget: null,
  currency: "USD",
  latency_target_ms: null,
  candidates: [],
  costs: [],
  previous_digest: null,
};
export { emptyCosts };
