import Link from "next/link";
import { cleanQuery, searchRecords } from "@/lib/reader-search";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { toolTaxonomy } from "@/lib/tool-taxonomy";
import { catalog } from "@/lib/products";
import { topics, topicSlug } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs, dateLabel } from "../Reader";
export const metadata = pageMetadata(
  "Models & Tools",
  "Explore AI tool workflows, capabilities, limitations and pricing evidence.",
  "/products",
);
export const dynamic = "force-dynamic";
const short = (text: string) =>
  text.length > 180 ? text.slice(0, 177).trimEnd() + "…" : text;
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    topic?: string | string[];
    q?: string | string[];
    provider?: string | string[];
    type?: string | string[];
  }>;
}) {
  const query = await searchParams;
  const topic = cleanQuery(query.topic),
    q = cleanQuery(query.q),
    provider = cleanQuery(query.provider);
  const type = cleanQuery(query.type);
  const selected = topics.find((t) => topicSlug(t) === topic);
  const all = await catalog();
  const providers = [...new Set(all.map((p) => p.vendor))].sort();
  const eligible = all.filter(
    (p) =>
      (!topic || p.category === selected) &&
      (!type || (p.entity_type || "tool") === type) &&
      (!provider || p.vendor === provider),
  );
  const matches = new Set(
    searchRecords(
      eligible.map((p) => ({
        title: p.name,
        description: [
          p.vendor,
          p.fit,
          p.capabilities,
          p.category,
          ...(p.aliases || []),
        ].join(" "),
        href: p.slug,
        type: "Tool" as const,
      })),
      q,
      "Tool",
      "public",
      false,
    ).map((p) => p.href),
  );
  const products = q ? eligible.filter((p) => matches.has(p.slug)) : eligible;
  return (
    <div className="page tools-directory">
      <Breadcrumbs items={[{ label: "Models & Tools" }]} />
      <h1>Models &amp; Tools</h1>
      <p className="lede">
        Find a tool for your workflow, then check its limits and evidence.
      </p>
      <p className="directory-scope">
        Models and tools are distinct. Coverage is limited to available reviewed
        profiles.
      </p>
      <form
        key={JSON.stringify([topic, q, provider, type])}
        className="directory-filter"
        method="get"
        action="/products"
        role="search"
        aria-label="Filter models and tools"
      >
        <div className="directory-field directory-query">
          <label htmlFor="tool-workflow">Workflow or tool name</label>
          <input
            id="tool-workflow"
            name="q"
            type="search"
            maxLength={160}
            defaultValue={q}
            placeholder="Try terminal or editor"
          />
        </div>
        <div className="directory-field">
          <label htmlFor="tool-topic">Topic</label>
          <select id="tool-topic" name="topic" defaultValue={topic}>
            <option value="">All topics</option>
            {topic && !selected && <option value={topic}>Unknown topic</option>}
            {topics.map((t) => (
              <option key={t} value={topicSlug(t)}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="directory-field">
          <label htmlFor="tool-provider">Provider</label>
          <select id="tool-provider" name="provider" defaultValue={provider}>
            <option value="">All providers</option>
            {provider && !providers.includes(provider) && (
              <option value={provider}>Unknown provider</option>
            )}
            {providers.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <label>
          Entity type
          <select name="type" defaultValue={type}>
            <option value="">Models and tools</option>
            <option value="model">Models</option>
            <option value="tool">Tools</option>
          </select>
        </label>
        <div className="directory-filter-actions">
          <button type="submit">Apply filters</button>
          {(topic || q || provider || type) && (
            <Link href="/products">Clear filter</Link>
          )}
        </div>
      </form>
      <p className="directory-count" role="status">
        {topic
          ? selected
            ? "Showing: " + selected
            : "Unknown topic. Clear the filter to see tools."
          : "Showing all topics"}
        {provider
          ? providers.includes(provider)
            ? " · " + provider
            : " · Unknown provider. Clear the filter to see tools."
          : ""}{" "}
        · {products.length} {products.length === 1 ? "profile" : "profiles"}
        {q ? " matching “" + q + "”" : ""}
      </p>
      <section aria-labelledby="tool-results-heading">
        <h2 id="tool-results-heading" className="sr-only">
          Tool results
        </h2>
        {products.length ? (
          <ul className="directory-results">
            {products.map((p) => (
              <li key={p.slug}>
                <article aria-labelledby={"tool-" + p.slug}>
                  <div className="card-meta">
                    <span>{p.vendor}</span>
                    <span>
                      {p.entity_type || "tool"}
                      {p.exact_version ? " · " + p.exact_version : ""}
                    </span>
                    <span>{p.category}</span>
                    {p.demo && (
                      <span className="demo-badge">Fictional demo product</span>
                    )}
                  </div>
                  <h3 id={"tool-" + p.slug}>
                    <Link href={"/products/" + p.slug}>{p.name}</Link>
                  </h3>
                  <p className="directory-fit">
                    <strong>Suitable workflow: </strong>
                    {short(p.fit)}
                  </p>
                  <p className="card-meta">
                    {p.demo
                      ? "Synthetic review date"
                      : "Source review recorded"}
                    : {dateLabel(p.checked)}
                  </p>
                  <details className="directory-detail">
                    <summary>Capabilities and limitations</summary>
                    <p>{p.capabilities}</p>
                    <p>
                      <strong>Limitations: </strong>
                      {p.limitations}
                    </p>
                    <p>
                      <strong>Pricing basis: </strong>
                      {p.pricing}
                    </p>
                  </details>
                  <div className="directory-links">
                    <Link
                      href={"/products/" + p.slug}
                      aria-label={
                        "View profile — Use cases and limitations for " + p.name
                      }
                    >
                      View profile →
                    </Link>
                    <Link
                      href={
                        "/compare?left=" +
                        encodeURIComponent(p.slug) +
                        "&right="
                      }
                      aria-label={"Compare " + p.name + " with another tool"}
                    >
                      Compare →
                    </Link>
                    <Link
                      href={"/pricing/" + p.slug}
                      aria-label={"Pricing evidence for " + p.name}
                    >
                      Pricing evidence →
                    </Link>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <div className="directory-empty">
            <h3>
              {all.length
                ? "No profiles match these filters"
                : "No profiles are available yet"}
            </h3>
            <p>
              {all.length
                ? "Try a broader workflow, choose All topics or All providers, or clear the filters."
                : "Reviewed profiles will appear here when available."}
            </p>
            {(topic || q || provider || type) && (
              <Link href="/products">Show all profiles →</Link>
            )}
          </div>
        )}
      </section>
      <details className="directory-coverage">
        <summary>Coverage and evidence</summary>
        <p>
          A tool may use several underlying models. Exact model versions are
          listed separately when reviewed evidence is available. Inclusion is
          not a ranking or endorsement.
        </p>
        <p>
          Recorded review dates are dated observations, not live checks or
          current-price guarantees. Read the full profile and pricing evidence
          before a pilot.
        </p>
        {learningPreviewAllowed() && (
          <>
            <p>Local learning drafts, awaiting source review:</p>
            <ul>
              {toolTaxonomy.map((c) => (
                <li key={c.id}>
                  <Link href={"/learn/taxonomy#" + c.id}>{c.label}</Link>
                </li>
              ))}
            </ul>
            <Link href="/learn/evaluate">How to judge tool evidence →</Link>
          </>
        )}
      </details>
    </div>
  );
}
