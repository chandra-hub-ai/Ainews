import Link from "next/link";
import { releases } from "@/lib/content";
import { topics, topicSlug } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs, ReleaseCard, EmptyState } from "../Reader";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "Latest AI developments",
  "Recent AI announcements, practical implications and dated sources. Filter by topic.",
  "/releases",
);
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string | string[] }>;
}) {
  const query = await searchParams;
  const topic = Array.isArray(query.topic) ? query.topic[0] : query.topic;
  const selected = topics.find((t) => topicSlug(t) === topic);
  const invalid = Boolean(topic && !selected);
  const rows = invalid ? [] : await releases(selected);
  return (
    <div className="page">
      <Breadcrumbs items={[{ label: "Latest" }]} />
      <h1>Latest AI developments</h1>
      <p className="lede">
        See what changed, why it matters and where the information came from.
        Most recently published first.
      </p>
      <form
        key={topic || "all"}
        className="filter-form"
        method="get"
        action="/releases"
      >
        <label htmlFor="release-topic">Filter by topic</label>
        <select id="release-topic" name="topic" defaultValue={topic || ""}>
          <option value="">All topics</option>
          {invalid && <option value={topic}>Unknown topic</option>}
          {topics.map((t) => (
            <option key={t} value={topicSlug(t)}>
              {t}
            </option>
          ))}
        </select>
        <button type="submit">Apply filter</button>
        {topic && <Link href="/releases">Clear filter</Link>}
      </form>
      <p role="status">
        {invalid
          ? "Unknown topic. Clear the filter to see all developments."
          : selected
            ? "Showing: " + selected
            : "Showing all topics"}
      </p>
      <section className="reader-section" aria-label="Development results">
        <h2 className="sr-only">Development results</h2>
        {rows.length ? (
          <div className="release-list">
            {rows.map((r) => (
              <ReleaseCard key={r.id} release={r} />
            ))}
          </div>
        ) : (
          <EmptyState>
            {invalid
              ? "This topic filter is not available."
              : "No published developments for this selection yet. Explore the tools or topic guides while coverage is prepared."}
          </EmptyState>
        )}
      </section>
    </div>
  );
}
