import { db, configured } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  if (!configured())
    return Response.json({ status: "unconfigured" }, { status: 503 });
  try {
    const rows = (await db().query("SELECT name FROM schema_migrations")).rows;
    const ready = [
      "001_initial.sql",
      "002_operations.sql",
      "003_delivery.sql",
      "004_alert_preferences.sql",
      "005_campaign_attribution.sql",
      "006_campaign_review.sql",
      "007_demo_fixtures.sql",
      "008_monitoring.sql",
      "009_contributions.sql",
      "010_data_comparisons.sql",
      "011_decision_platform.sql",
    ].every((name) => rows.some((r) => r.name === name));
    return Response.json(
      { status: ready ? "ready" : "migration_required" },
      { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503 });
  }
}
