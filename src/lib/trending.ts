import { reviewRequested } from "./review-policy";
import { db, configured } from "./db";
import { demoInstalled } from "./demo";

// Only currently published, non-demo releases qualify. Page views are not
// engagement and these aggregates are not a unique-person count.
export async function trendingReleases() {
  if (reviewRequested() || !configured() || (await demoInstalled())) return [];
  return (
    await db().query(
      `SELECT c.id,c.slug,c.title,sum(m.count)::int AS engagements
       FROM content c JOIN metrics m ON m.path='/releases/' || c.slug
       WHERE c.status='published' AND c.is_demo=false
         AND m.traffic_class='observed' AND m.event='engaged' AND m.day>=current_date-6
         AND m.day<=current_date
       GROUP BY c.id,c.slug,c.title HAVING sum(m.count)>0
       ORDER BY engagements DESC,c.slug LIMIT 3`,
    )
  ).rows;
}
