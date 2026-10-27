import Link from "next/link";
import { glossary, resolveTerm, searchGlossary } from "@/lib/learning/content";
import { Breadcrumbs } from "../../Reader";
import { requireLearningPreview, draftMetadata } from "../Preview";
export function generateMetadata() {
  return draftMetadata(
    "AI glossary",
    "/learn/glossary",
    "Search local draft definitions by term, acronym and alias. All definitions await source review.",
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await requireLearningPreview();
  const params = await searchParams;
  const q = (Array.isArray(params.q) ? params.q[0] : params.q || "").slice(
    0,
    160,
  );
  const results = searchGlossary(q);
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Learn", href: "/learn" }, { label: "Glossary" }]}
      />
      <h1>AI glossary</h1>
      <p className="lede">
        Plain-language definitions with examples and caveats. Expand an entry
        for details. Every definition is an unreviewed local draft.
      </p>
      <form
        className="filter-form"
        action="/learn/glossary"
        method="get"
        role="search"
        key={q}
      >
        <label htmlFor="glossary-query">Term, acronym or alias</label>
        <input
          id="glossary-query"
          name="q"
          type="search"
          maxLength={160}
          defaultValue={q}
          placeholder="For example: MCP or context engineering"
        />
        <button type="submit">Search glossary</button>
        {q && <Link href="/learn/glossary">Clear search</Link>}
      </form>
      <p role="status">
        {results.length} {results.length === 1 ? "entry" : "entries"}
        {q ? " matching “" + q + "”" : " in the glossary"}.
      </p>
      {!results.length && (
        <div className="empty">
          <p>
            No term, acronym or alias matches this search. Try a shorter
            spelling or browse all terms.
          </p>
          <Link href="/learn/glossary">Browse all terms →</Link>
        </div>
      )}
      {!q && (
        <details>
          <summary>Browse all {glossary.length} terms</summary>
          <nav aria-label="Glossary term index" className="glossary-index">
            {glossary.map((e) => (
              <Link key={e.slug} href={"#" + e.slug}>
                {e.term}
              </Link>
            ))}
          </nav>
        </details>
      )}
      {results.map((e) => (
        <section className="glossary-entry" key={e.slug} id={e.slug}>
          <h2>{e.term}</h2>
          <p>{e.definition}</p>
          <p className="status">Local draft · Needs source review</p>
          <details>
            <summary>
              Example, why it matters and related terms for {e.term}
            </summary>
            <dl>
              <dt>Acronyms and aliases</dt>
              <dd>
                {e.aliases.length
                  ? e.aliases.join(", ")
                  : "No additional alias recorded."}
              </dd>
              <dt>Example</dt>
              <dd>{e.example}</dd>
              <dt>Why it matters</dt>
              <dd>{e.why}</dd>
              <dt>Common misconception</dt>
              <dd>{e.misconception}</dd>
            </dl>
            <p>
              Related concepts:{" "}
              {e.related.map((slug, i) => (
                <span key={slug}>
                  {i > 0 ? " · " : ""}
                  <Link href={"/learn/glossary#" + slug}>
                    {resolveTerm(slug)?.term || slug}
                  </Link>
                </span>
              ))}
            </p>
            <p>
              <Link href={"/learn/guides/" + e.guide}>
                Read the contextual guide →
              </Link>
            </p>
            <p>
              <strong>Sources:</strong> external references are not yet supplied
              or checked. Source review is required before any public release;
              this definition is not verified by the existing vendor profiles.
            </p>
            <Link href={"/learn/glossary#" + e.slug}>
              Canonical link to {e.term}
            </Link>
          </details>
        </section>
      ))}
    </>
  );
}
