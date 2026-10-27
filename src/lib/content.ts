import { reviewRequested } from "./review-policy";
import { demoAllowed } from "./demo";
import { configured, db } from "./db";
export async function releases(category?: string) {
  if (!configured()) return [];
  return (
    await db().query(
      "SELECT * FROM reader_content WHERE status='published' AND (NOT $3 OR is_demo=true) AND (is_demo=false OR $1) AND ($2::text IS NULL OR category=$2) ORDER BY published_at DESC,id",
      [demoAllowed(), category || null, reviewRequested()],
    )
  ).rows;
}
export function publishable(row: Record<string, unknown>) {
  return (
    row.status === "verified" &&
    Boolean(
      row.verified_at &&
      row.source_url &&
      row.summary &&
      row.implications &&
      row.alternatives &&
      row.vendor &&
      row.announced_at &&
      row.key_changes,
    ) &&
    new Date(String(row.verified_at)).getTime() <= Date.now() &&
    Date.now() - new Date(String(row.verified_at)).getTime() < 7 * 86400000
  );
}
