import ContributionArticle from "../../ContributionArticle";
import { reviewRequested } from "@/lib/review-policy";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { demoAllowed } from "@/lib/demo";
import { db, configured } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { pageMetadata, jsonLd, releaseStructuredData } from "@/lib/seo";
import { topicSlug, guides } from "@/lib/catalog";
import { catalog } from "@/lib/products";
import { releases } from "@/lib/content";
import { Breadcrumbs, ReleaseCard } from "../../Reader";
export const dynamic = "force-dynamic";
const displayDate = (value: unknown) =>
  value && Number.isFinite(new Date(value as string).getTime())
    ? new Date(value as string).toISOString().slice(0, 10)
    : "Not recorded";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!configured()) return { title: "Release" };
  const row = (
    await db().query(
      "SELECT title,summary FROM reader_content WHERE slug=$1 AND status='published' AND (NOT $3 OR is_demo=true) AND (is_demo=false OR $2)",
      [slug, demoAllowed(), reviewRequested()],
    )
  ).rows[0];
  return pageMetadata(
    row?.title || "Unavailable release",
    row?.summary || "This release is unavailable.",
    "/releases/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!configured()) notFound();
  const { slug } = await params;
  const r = (
    await db().query(
      "SELECT * FROM reader_content WHERE slug=$1 AND status='published' AND (NOT $3 OR is_demo=true) AND (is_demo=false OR $2)",
      [slug, demoAllowed(), reviewRequested()],
    )
  ).rows[0];
  if (!r) notFound();
  if (r.contribution) return <ContributionArticle release={r} />;
  const structured = releaseStructuredData(
    r,
    process.env.APP_URL || "http://localhost:3000",
  );
  const related = (await catalog()).filter((p) => p.category === r.category);
  const relatedReleases = (await releases(r.category))
    .filter((item) => item.id !== r.id)
    .slice(0, 2);
  return (
    <article className="page prose">
      {structured && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd(structured),
          }}
        />
      )}
      <Breadcrumbs
        items={[{ label: "Latest", href: "/releases" }, { label: r.title }]}
      />
      {r.is_demo && (
        <div className="notice">
          <strong>FICTIONAL DEMO RELEASE</strong>
          <p>
            This announcement, source, dates and verification state are
            synthetic fixtures. No actual vendor announcement or source
            verification is claimed.
          </p>
        </div>
      )}
      <div className="eyebrow">
        {r.vendor} / {r.category}
      </div>
      <h1>{r.title}</h1>
      <p className="lede">{r.summary}</p>
      <p>
        Announced {displayDate(r.announced_at)} · Published{" "}
        {displayDate(r.published_at)} · Verified {displayDate(r.verified_at)}
      </p>
      <section className="article-section" aria-labelledby="changed-heading">
        <p className="eyebrow">
          Reported facts{r.is_demo ? " · Fictional fixture" : ""}
        </p>
        <h2 id="changed-heading">What changed</h2>
        <p>{r.key_changes}</p>
      </section>
      <section className="article-section" aria-labelledby="impact-heading">
        <p className="eyebrow">
          Editorial analysis{r.is_demo ? " · Fictional fixture" : ""}
        </p>
        <h2 id="impact-heading">Who it affects & why it matters</h2>
        <p>{r.implications}</p>
        <h3>Alternatives to consider</h3>
        <p>{r.alternatives}</p>
      </section>
      <section className="article-section" aria-labelledby="unknown-heading">
        <h2 id="unknown-heading">Availability, pricing & open questions</h2>
        <p>
          No independent availability assessment is provided here. The
          announcement date alone does not establish access or pricing.
        </p>
        <p>
          Check the source for access restrictions and your plan's terms.
          Related tool profiles and pricing observations below provide
          additional context where available.
        </p>
      </section>
      <section className="article-section" aria-labelledby="source-heading">
        <h2 id="source-heading">Check the source</h2>
        <p>
          {r.is_demo
            ? "This is a local fictional reference, not evidence of a real announcement."
            : "The linked source supports the reported changes; the implications and evaluation advice above are editorial analysis."}
        </p>
        <a
          className="button"
          href={r.is_demo ? "/demo/sources/" + r.slug : r.source_url}
        >
          {r.is_demo
            ? "Read the fictional demo source ↗"
            : "Read the official source ↗"}
        </a>
      </section>
      {learningPreviewAllowed() && (
        <p>
          <Link href="/learn/guides/evaluate-tool-evidence">
            Local learning draft: how to judge the evidence behind a claim →
          </Link>
        </p>
      )}
      <h2>Practical next steps</h2>
      <p>
        Compare the announced change against a task you actually perform. Read
        the relevant tool limitations and check dated pricing evidence before
        choosing a pilot.
      </p>
      <p>
        <Link href={"/topics/" + topicSlug(r.category)}>
          Explore {r.category}
        </Link>{" "}
        · <Link href="/compare">Comparison framework</Link>
      </p>
      {related.map((p) => (
        <p key={p.slug}>
          <Link href={"/products/" + p.slug}>
            {p.name}: use cases & limitations
          </Link>
          {" · "}
          <Link href={"/pricing/" + p.slug}>Pricing observations</Link>
        </p>
      ))}
      {guides
        .filter((g) => g.category === r.category)
        .map((g) => (
          <p key={g.slug}>
            <Link href={"/analysis/" + g.slug}>{g.title}</Link>
          </p>
        ))}
      {relatedReleases.length > 0 && (
        <section className="article-section">
          <h2>Related developments</h2>
          {relatedReleases.map((item) => (
            <ReleaseCard key={item.id} release={item} />
          ))}
        </section>
      )}
      <p>
        <Link href="/releases">Back to latest developments →</Link>
      </p>
    </article>
  );
}
