import { z } from "zod";
export const costUnits = {
  input_tokens: {
    label: "Input tokens",
    unit: "million tokens",
    divisor: 1000000,
    retry: true,
  },
  output_tokens: {
    label: "Output tokens",
    unit: "million tokens",
    divisor: 1000000,
    retry: true,
  },
  cache_reads: {
    label: "Cache reads",
    unit: "million tokens",
    divisor: 1000000,
    retry: true,
  },
  cache_writes: {
    label: "Cache writes",
    unit: "million tokens",
    divisor: 1000000,
    retry: true,
  },
  tool_calls: {
    label: "Tool calls",
    unit: "1000 calls",
    divisor: 1000,
    retry: true,
  },
  retrieval: {
    label: "Retrieval",
    unit: "1000 requests",
    divisor: 1000,
    retry: true,
  },
  storage: { label: "Storage", unit: "GB-month", divisor: 1, retry: false },
  hosting: {
    label: "Hosting",
    unit: "instance-month",
    divisor: 1,
    retry: false,
  },
  observability: {
    label: "Observability",
    unit: "million events",
    divisor: 1000000,
    retry: false,
  },
  subscriptions: {
    label: "Subscriptions",
    unit: "seat-month",
    divisor: 1,
    retry: false,
  },
  human_review: {
    label: "Human review",
    unit: "hour",
    divisor: 1,
    retry: false,
  },
  endpoint_fee: {
    label: "Endpoint/platform fees",
    unit: "month",
    divisor: 1,
    retry: false,
  },
} as const;
export type CostKey = keyof typeof costUnits;
const number = z.number().finite().nonnegative().max(1e12).nullable();
export const costLineSchema = z
  .object({
    category: z.enum(Object.keys(costUnits) as [CostKey, ...CostKey[]]),
    applicable: z.enum(["yes", "no", "unknown"]),
    quantity: number,
    rate: number,
    currency: z.string().regex(/^[A-Z]{3}$/),
    basis: z.literal("user assumption"),
    priced_on: z.iso.date().nullable().default(null),
    note: z.string().max(600),
  })
  .strict();
export const costScenarioSchema = z
  .object({
    currency: z.string().regex(/^[A-Z]{3}$/),
    retry_factor: z.number().finite().min(1).max(20).nullable(),
    lines: z.array(costLineSchema).length(12),
  })
  .strict()
  .superRefine((v, c) => {
    if (new Set(v.lines.map((l) => l.category)).size !== 12)
      c.addIssue({
        code: "custom",
        message: "Keep each cost category exactly once",
      });
  });
export type CostScenario = z.infer<typeof costScenarioSchema>;
export function emptyCosts(currency = "USD"): CostScenario {
  return {
    currency,
    retry_factor: null,
    lines: (Object.keys(costUnits) as CostKey[]).map((category) => ({
      category,
      applicable: "unknown",
      quantity: null,
      rate: null,
      currency,
      basis: "user assumption",
      priced_on: null,
      note: "",
    })),
  };
}
export function calculateCosts(value: unknown) {
  const s = costScenarioSchema.parse(value);
  const lines = s.lines.map((l) => {
    const u = costUnits[l.category];
    let reason = "";
    if (l.applicable === "no")
      return {
        ...l,
        amount: null,
        status: "excluded" as const,
        calculation:
          "Explicitly excluded as not applicable; not an observed zero cost.",
      };
    if (l.applicable === "unknown") reason = "Applicability is unknown";
    else if (l.currency !== s.currency)
      reason = "Different currency; no conversion assumed";
    else if (l.quantity === null || l.rate === null)
      reason = "Quantity or rate is unknown";
    else if (u.retry && s.retry_factor === null)
      reason = "Retry assumption is unknown";
    const amount = reason
      ? null
      : (l.quantity! / u.divisor) * l.rate! * (u.retry ? s.retry_factor! : 1);
    return {
      ...l,
      amount,
      status: reason ? ("unknown" as const) : ("estimated" as const),
      calculation:
        reason ||
        `${l.quantity} ÷ ${u.divisor} × ${l.rate} ${l.currency}${u.retry ? " × " + s.retry_factor + " retry factor" : ""}`,
    };
  });
  const unknown = lines.filter((l) => l.status === "unknown");
  const knownSubtotal = lines.reduce((n, l) => n + (l.amount ?? 0), 0);
  return {
    currency: s.currency,
    period: "month",
    kind: "estimate, not a quote or expenditure",
    knownSubtotal,
    total: unknown.length ? null : knownSubtotal,
    unknownCategories: unknown.map((l) => l.category),
    lines,
  };
}
