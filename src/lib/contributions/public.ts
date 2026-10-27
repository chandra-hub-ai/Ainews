import { configured, db } from "../db";
import { demoAllowed } from "../demo";
import { reviewRequested } from "../review-policy";
export async function authorWork(slug: string) {
  if (!configured() || reviewRequested() || !/^[a-z0-9-]{1,100}$/.test(slug))
    return [];
  return (
    await db().query(
      "SELECT slug,title,summary,category,contribution,published_at,is_demo FROM reader_content WHERE status='published' AND contribution->'author'->>'slug'=$1 AND (is_demo=false OR $2) ORDER BY published_at DESC LIMIT 30",
      [slug, demoAllowed()],
    )
  ).rows;
}
export async function contributedTutorials() {
  if (!configured() || reviewRequested()) return [];
  return (
    await db().query(
      "SELECT slug,title,summary,contribution FROM reader_content WHERE status='published' AND contribution->'document'->>'kind' IN ('Tutorial','Technical document') AND (is_demo=false OR $1) ORDER BY published_at DESC LIMIT 10",
      [demoAllowed()],
    )
  ).rows;
}
