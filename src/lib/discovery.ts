import type { MetadataRoute } from "next";
import { topics, topicSlug, guides } from "./catalog";
import { catalog } from "./products";
import { db, configured } from "./db";
export async function publicSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const products = (await catalog()).filter((p) => !p.demo);
  const base = process.env.APP_URL || "http://localhost:3000";
  const rows = configured()
    ? (
        await db().query(
          "SELECT slug,published_at,category,contribution,CASE WHEN updated_at>=published_at AND updated_at<=now() THEN updated_at ELSE published_at END AS updated_at FROM reader_content WHERE status='published' AND is_demo=false AND published_at IS NOT NULL AND published_at<=now() ORDER BY slug",
        )
      ).rows
    : [];
  const offline = configured()
    ? (
        await db().query(
          "SELECT d.slug FROM offline_documents d JOIN offline_revisions r ON r.id=d.released_id WHERE NOT d.synthetic AND NOT d.withdrawn AND r.review->>'state'='approved' AND r.review->>'permission'='allowed'",
        )
      ).rows
    : [];
  const eligibleTopics = new Set([
    ...products.map((p) => p.category),
    ...rows.map((r) => r.category),
    ...guides.map((g) => g.category),
  ]);
  return [
    ...offline.map((d) => ({ url: base + "/library/" + d.slug })),
    ...[
      "",
      "/products",
      "/compare",
      "/releases",
      "/pricing",
      "/topics",
      "/newsletter",
      ...products.map((p) => "/products/" + p.slug),
      ...products.map((p) => "/pricing/" + p.slug),
      ...topics
        .filter((t) => eligibleTopics.has(t))
        .map((t) => "/topics/" + topicSlug(t)),
      ...guides.map((g) => "/analysis/" + g.slug),
    ].map((path) => ({ url: base + path })),
    ...[
      ...new Set<string>(
        rows
          .filter((r) => r.contribution)
          .map((r) => r.contribution.author.slug),
      ),
    ].map((slug) => ({ url: base + "/authors/" + slug })),
    ...rows.map((r) => ({
      url: base + "/releases/" + r.slug,
      lastModified: r.updated_at || r.published_at,
    })),
  ];
}
