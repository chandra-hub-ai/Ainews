import { reviewRequested } from "./review-policy";
import { productPreviewAllowed } from "./decisions/engine";
import { demoInstalled } from "./demo";
import { z } from "zod";
import { db, transaction } from "./db";
import { hash } from "./security";
import { channels } from "./channels";
export function analyticsEnabled() {
  return (
    !reviewRequested() &&
    !productPreviewAllowed() &&
    process.env.ANALYTICS_ENABLED === "true" &&
    process.env.POLICIES_APPROVED === "true"
  );
}
export const eventSchema = z.object({
  path: z
    .string()
    .regex(/^\/[a-z0-9/-]*$/)
    .max(200)
    .refine(
      (p) =>
        !p.startsWith("/admin") &&
        !p.startsWith("/api") &&
        !p.startsWith("/contribute") &&
        !p.startsWith("/data-preview") &&
        !p.startsWith("/preview") &&
        !p.startsWith("/decisions") &&
        !p.startsWith("/newsletter/"),
    ),
  event: z.enum([
    "page_view",
    "engaged",
    "session",
    "scenario_started",
    "shortlist_reached",
    "evidence_inspected",
    "cost_scenario",
    "decision_brief",
    "project_reopened",
    "review_requested",
  ]),
  session: z.string().uuid(),
  channel: z.enum(channels),
  campaign: z.uuid().optional(),
});
export async function recordEvent(input: unknown) {
  const data = eventSchema.parse(input);
  if (!analyticsEnabled() || (await demoInstalled())) return false;
  if (
    data.path.startsWith("/releases/contribution-") &&
    !(
      await db().query(
        "SELECT 1 FROM reader_content WHERE slug=$1 AND status='published' AND is_demo=false",
        [data.path.slice("/releases/".length)],
      )
    ).rowCount
  )
    return false;
  return transaction(async (c) => {
    const key = hash(
      `${new Date().toISOString().slice(0, 10)}:${data.session}:${data.event}:${data.event === "session" ? "" : data.path}`,
    );
    if (
      !(
        await c.query(
          "INSERT INTO analytics_receipts(digest,expires_at) VALUES($1,now()+interval '25 hours') ON CONFLICT DO NOTHING RETURNING digest",
          [key],
        )
      ).rowCount
    )
      return false;
    await c.query(
      "INSERT INTO metrics(event,path,channel,count,traffic_class) VALUES($1,$2,$3,1,'observed') ON CONFLICT(day,event,path,topic,channel,traffic_class) DO UPDATE SET count=metrics.count+1",
      [data.event, data.event === "session" ? "/" : data.path, data.channel],
    );
    if (
      data.campaign &&
      (
        await c.query(
          "SELECT 1 FROM campaigns WHERE id=$1 AND status='queued' AND is_demo=false",
          [data.campaign],
        )
      ).rowCount
    )
      await c.query(
        "INSERT INTO campaign_metrics(campaign_id,event,count) VALUES($1,$2,1) ON CONFLICT(day,campaign_id,event) DO UPDATE SET count=campaign_metrics.count+1",
        [data.campaign, data.event],
      );
    return true;
  });
}
export async function audience() {
  const [growth, acquisitionRows, cohorts, metrics, finance] =
    await Promise.all([
      db().query(
        "SELECT date_trunc('day',created_at)::date AS day,count(*)::int requested,count(*) FILTER(WHERE confirmed_at IS NOT NULL)::int confirmed FROM subscribers WHERE is_demo=false GROUP BY 1 ORDER BY 1 DESC LIMIT 30",
      ),
      db().query(
        "SELECT acquisition,count(*)::int requested,count(*) FILTER(WHERE confirmed_at IS NOT NULL)::int confirmed FROM subscribers WHERE is_demo=false GROUP BY acquisition",
      ),
      db().query(
        "SELECT date_trunc('month',confirmed_at)::date cohort,count(*)::int confirmed,count(*) FILTER(WHERE status='active')::int retained FROM subscribers WHERE is_demo=false AND confirmed_at IS NOT NULL GROUP BY 1 ORDER BY 1",
      ),
      db().query(
        "SELECT event,channel,sum(count)::int count FROM metrics WHERE traffic_class='observed' AND day>current_date-30 GROUP BY event,channel",
      ),
      db().query(
        "SELECT currency,kind,observed,sum(amount)::text total FROM finance_entries WHERE is_demo=false AND (settlement='cash' OR observed=false) AND day>=date_trunc('month',current_date) GROUP BY currency,kind,observed",
      ),
    ]);
  return {
    growth: growth.rows,
    acquisition: acquisitionRows.rows,
    cohorts: cohorts.rows,
    metrics: metrics.rows,
    finance: finance.rows,
  };
}
