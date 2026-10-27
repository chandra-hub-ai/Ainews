import Link from "next/link";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { guides, topicSlug } from "@/lib/catalog";
import { catalog } from "@/lib/products";
import { releases } from "@/lib/content";
import { trendingReleases } from "@/lib/trending";
import { dateLabel } from "./Reader";
export const metadata = {
  title: "Understand AI. Choose with clarity.",
  description:
    "Explore AI tools by workflow, compare their trade-offs, and understand developments with sources and dated pricing evidence.",
  alternates: { canonical: "/" },
};
export const dynamic = "force-dynamic";
const excerpt = (value: unknown) => {
  const text = String(value || "").trim();
  return text.length > 180 ? text.slice(0, 177).trimEnd() + "…" : text;
};
export default async function Home() {
  const [latest, products, trending] = await Promise.all([
    releases(),
    catalog(),
    trendingReleases(),
  ]);
  const preview = learningPreviewAllowed();
  const starts = [
    [
      "/decide",
      "Start a team decision",
      "Requirements, evidence, costs and a brief",
    ],
    [
      "/compare",
      "Explore alternatives",
      "Two or three profiles. Clear trade-offs.",
    ],
    ["/releases", "Explore developments", "Changes and practical context"],
    [
      preview ? "/learn/glossary" : "/analysis/choose-a-coding-assistant",
      preview ? "Understand a concept" : "Plan your evaluation",
      preview ? "Plain-language local drafts" : "A practical evaluation guide",
    ],
  ];
  return (
    <div className="page reader-home">
      <div className="home-opening">
        <div className="intro">
          <p className="eyebrow">AI intelligence for practical decisions</p>
          <h1>
            Understand AI.
            <br />
            <span>Choose with clarity.</span>
          </h1>
          <p className="lede">
            Understand your options, inspect the evidence, estimate the cost,
            and make an AI decision you can revisit.
          </p>
          <p className="home-audience">
            For developers, architects and technical founders in small
            engineering teams.
          </p>
        </div>
        <section className="home-start" aria-labelledby="start-heading">
          <h2 id="start-heading">What would you like to do?</h2>
          <nav className="starting-actions" aria-label="Start exploring">
            {starts.map(([href, title, description]) => (
              <Link key={href} href={href}>
                <strong>
                  <span className="home-action-title">{title}</span>
                  <span className="home-action-arrow" aria-hidden="true">
                    →
                  </span>
                </strong>
                <span>{description}</span>
              </Link>
            ))}
          </nav>
        </section>
      </div>
      <ul className="home-reading-notes" aria-label="What to expect">
        <li>Sources to check</li>
        <li>Dates for context</li>
        <li>Limitations explained</li>
        <li>No account needed</li>
      </ul>
      <section className="home-section" aria-labelledby="latest-heading">
        <div className="section-heading">
          <h2 id="latest-heading">Latest developments</h2>
          <Link href="/releases">All developments →</Link>
        </div>
        {latest.length ? (
          <ul className="home-editorial-list home-latest-list">
            {latest.slice(0, 3).map((r) => (
              <li key={r.id}>
                <article>
                  <div className="card-meta">
                    <Link href={"/topics/" + topicSlug(r.category)}>
                      {r.category}
                    </Link>
                    {r.is_demo && (
                      <span className="demo-badge">Fictional demo release</span>
                    )}
                    <span>Published {dateLabel(r.published_at)}</span>
                  </div>
                  <h3>
                    <Link href={"/releases/" + r.slug}>{r.title}</Link>
                  </h3>
                  {r.contribution && (
                    <p className="card-meta">
                      {r.contribution.document.is_sponsored
                        ? "Sponsored contributed"
                        : "Contributed"}{" "}
                      {r.contribution.document.kind} · By{" "}
                      <Link href={"/authors/" + r.contribution.author.slug}>
                        {r.contribution.author.name}
                      </Link>
                    </p>
                  )}
                  <p>
                    {r.implications && <strong>Why it matters: </strong>}
                    {excerpt(r.implications || r.summary)}
                  </p>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <p className="home-empty">
            No reviewed developments are available yet. Explore the tool
            profiles and guides below.
          </p>
        )}
      </section>
      <div className="home-reading-grid">
        <section className="home-section" aria-labelledby="tools-heading">
          <div className="section-heading">
            <h2 id="tools-heading">Tools to evaluate</h2>
            <Link href="/products">Browse tools →</Link>
          </div>
          <p className="home-section-note">
            A starting point for your own evaluation, without rankings or
            endorsements.
          </p>
          {products.length ? (
            <ul className="home-editorial-list home-two-columns">
              {products.slice(0, 2).map((p) => (
                <li key={p.slug}>
                  <article>
                    <div className="card-meta">
                      <span>{p.vendor}</span>
                      {p.demo && (
                        <span className="demo-badge">
                          Fictional demo product
                        </span>
                      )}
                    </div>
                    <h3>
                      <Link href={"/products/" + p.slug}>{p.name}</Link>
                    </h3>
                    <p>{excerpt(p.fit)}</p>
                    <p className="card-meta">
                      {p.demo
                        ? "Synthetic review date"
                        : "Source review recorded"}
                      : {dateLabel(p.checked)}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          ) : (
            <p className="home-empty">No tool profiles are available yet.</p>
          )}
        </section>
        <section className="home-section" aria-labelledby="guides-heading">
          <div className="section-heading">
            <h2 id="guides-heading">Practical guides</h2>
            {preview && (
              <Link href="/learn/paths">Learning paths · local drafts →</Link>
            )}
          </div>
          <ul className="home-editorial-list home-two-columns">
            {guides.map((g) => (
              <li key={g.slug}>
                <article>
                  <p className="card-meta">Evaluation guide · Analysis</p>
                  <h3>
                    <Link href={"/analysis/" + g.slug}>{g.title}</Link>
                  </h3>
                  <p>{g.description}</p>
                </article>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <nav className="home-further" aria-label="More ways to explore">
        <Link href="/pricing">Explore pricing evidence →</Link>
        <Link href="/topics">Browse topics →</Link>
      </nav>
      {trending.length > 0 && (
        <section className="home-section" aria-labelledby="engagement-heading">
          <h2 id="engagement-heading">Engaged with this week</h2>
          <p className="home-section-note">
            Observed engagement events over seven calendar days, not unique
            readers. Demo activity is excluded.
          </p>
          {trending.map((item) => (
            <p key={item.id}>
              <Link href={"/releases/" + item.slug}>{item.title}</Link> ·{" "}
              {item.engagements} engagement events
            </p>
          ))}
        </section>
      )}
    </div>
  );
}
