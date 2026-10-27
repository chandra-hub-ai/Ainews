import Link from "next/link";
import { searchContent } from "@/lib/offline/search";
import { cleanQuery } from "@/lib/reader-search";
import { Breadcrumbs } from "../Reader";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Search",
  alternates: { canonical: "/search" },
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = await searchParams,
    q = cleanQuery(p.q),
    kind = cleanQuery(p.kind || p.type),
    topic = cleanQuery(p.topic);
  const legacy: Record<string, string> = {
    Tool: "tool",
    Development: "update",
    Guide: "guide",
    Glossary: "glossary",
  };
  const type = legacy[kind] || kind;
  const result = await searchContent({
    q,
    kind: type,
    topic,
    page: Number(cleanQuery(p.page) || 1),
  });
  const href = (page: number) =>
    "/search?" +
    new URLSearchParams({ q, kind: type, topic, page: String(page) });
  return (
    <div className="page">
      <Breadcrumbs items={[{ label: "Search" }]} />
      <h1>Find an answer</h1>
      <p>
        Search released tools, updates and learning material by topic, title or
        acronym.
      </p>
      <form
        action="/search"
        method="get"
        className="reader-search"
        role="search"
      >
        <label>
          Search
          <input type="search" name="q" defaultValue={q} maxLength={160} />
        </label>
        <label>
          Type
          <select name="kind" defaultValue={type}>
            <option value="">All content</option>
            {[
              "update",
              "analysis",
              "tool",
              "model",
              "pricing",
              "glossary",
              "guide",
              "path",
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <input name="topic" defaultValue={topic} />
        </label>
        <button>Search</button>
        <Link href="/search">Reset</Link>
      </form>
      <p role="status">
        {q
          ? result.total + " results; page " + result.page
          : "Enter a topic, tool or concept."}
      </p>
      <ul className="discovery-results">
        {result.rows.map((r) => (
          <li key={r.key}>
            <small>{r.kind}</small>
            <h2>
              <Link href={r.href}>{r.title}</Link>
            </h2>
            <p>{r.summary}</p>
            <p>{r.snippet}</p>
          </li>
        ))}
      </ul>
      {q && !result.rows.length && (
        <p>
          No eligible released content matches. Try a broader phrase or{" "}
          <Link href="/learn">explore learning resources</Link>. Private drafts
          are not public results.
        </p>
      )}
      <nav aria-label="Search pages">
        {result.page > 1 && (
          <Link href={href(result.page - 1)}>Previous page</Link>
        )}
        {result.page * 20 < result.total && (
          <Link href={href(result.page + 1)}>Next page</Link>
        )}
      </nav>
    </div>
  );
}
