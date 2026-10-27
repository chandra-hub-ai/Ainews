import { productPreviewAllowed } from "./decisions/engine";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { transaction } from "./db";
export const financeSchema = z.object({
  day: z.iso.date(),
  kind: z.enum(["revenue", "cost", "acquisition_cost", "affiliate_conversion"]),
  source: z.string().min(1).max(100),
  amount: z.coerce.number().finite().nonnegative().max(99999999),
  currency: z.string().regex(/^[A-Z]{3}$/),
  observed: z.boolean(),
  settlement: z
    .enum(["unclassified", "cash", "credit", "estimate"])
    .default("unclassified"),
  reference: z.string().min(5).max(1000),
});
export async function recordFinance(value: unknown, actor: string) {
  const f = financeSchema.parse(value);
  if (new Date(f.day).getTime() > Date.now() && f.observed)
    throw new Error("Future expenses cannot be observed");
  const id = randomUUID();
  await transaction(async (c) => {
    await c.query(
      "INSERT INTO finance_entries(id,day,kind,source,amount,currency,observed,reference,is_demo,settlement) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [
        id,
        f.day,
        f.kind,
        f.source,
        f.amount,
        f.currency,
        f.observed,
        f.reference,
        productPreviewAllowed(),
        f.settlement,
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'record_finance',$2)",
      [actor, id],
    );
  });
}
export function financialRatios(
  rows: { currency: string; kind: string; observed: boolean; total: string }[],
  sessions: number,
  subscribers: number,
) {
  return [
    ...new Set(rows.filter((r) => r.observed).map((r) => r.currency)),
  ].map((currency) => {
    const get = (kind: string) => {
      const match = rows.find(
        (r) => r.observed && r.currency === currency && r.kind === kind,
      );
      return match ? Number(match.total) : null;
    };
    const revenue = get("revenue"),
      cost = get("cost"),
      acquisition = get("acquisition_cost");
    return {
      currency,
      revenue,
      cost,
      contribution:
        revenue !== null && cost !== null && acquisition !== null
          ? revenue - cost - acquisition
          : null,
      revenuePerSession:
        revenue !== null && sessions ? revenue / sessions : null,
      revenuePerSubscriber:
        revenue !== null && subscribers ? revenue / subscribers : null,
      costPerConfirmedSignup:
        acquisition !== null && subscribers ? acquisition / subscribers : null,
    };
  });
}
