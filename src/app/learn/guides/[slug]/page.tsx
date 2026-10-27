import Link from "next/link";
import { notFound } from "next/navigation";
import {
  learningGuides,
  pathPosition,
  resolveTerm,
} from "@/lib/learning/content";
import { Breadcrumbs } from "../../../Reader";
import {
  requireLearningPreview,
  draftMetadata,
  DraftSources,
} from "../../Preview";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return draftMetadata(
    learningGuides.find((g) => g.slug === slug)?.title || "Unavailable guide",
    "/learn/guides/" + slug,
    "An original local draft scenario guide; editorial and source review pending.",
  );
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ path?: string | string[] }>;
}) {
  await requireLearningPreview();
  const { slug } = await params;
  const g = learningGuides.find((g) => g.slug === slug);
  if (!g) notFound();
  const query = await searchParams;
  const position = pathPosition(
    slug,
    typeof query.path === "string" ? query.path : undefined,
  );
  return (
    <article className="learn-article">
      <Breadcrumbs
        items={[{ label: "Learn", href: "/learn" }, { label: "Guide" }]}
      />
      <p className="eyebrow">Original local draft · Source review pending</p>
      <h1>{g.title}</h1>
      {position && (
        <nav className="notice" aria-label="Learning path progress">
          <p>
            <Link href={"/learn/paths/" + position.path.slug}>
              {position.path.title}
            </Link>{" "}
            · Step {position.index + 1} of {position.path.guides.length}{" "}
            (reading position, not tracked completion)
          </p>
          <ol>
            {position.path.guides.map((step, i) => (
              <li key={step}>
                <Link
                  href={"/learn/guides/" + step + "?path=" + position.path.slug}
                  aria-current={step === slug ? "step" : undefined}
                >
                  Step {i + 1}:{" "}
                  {learningGuides.find((g) => g.slug === step)!.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <p className="lede">{g.audience}</p>
      <details>
        <summary>Audience and prerequisites</summary>
        <p>{g.prerequisites}</p>
      </details>
      <section className="reader-section">
        <h2>What you will learn</h2>
        <ul>
          {g.outcomes.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </section>
      <section className="article-section">
        <h2>The scenario</h2>
        <p>{g.scenario}</p>
      </section>
      <section className="article-section">
        <h2>Work through the decision</h2>
        <ol className="guide-steps">
          {g.steps.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <aside className="notice">
        <h2>{g.example.title}</h2>
        <p>{g.example.text}</p>
      </aside>
      <section className="article-section">
        <h2>Tradeoffs and limitations</h2>
        <ul>
          {g.tradeoffs.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section className="article-section">
        <h2>Your next steps</h2>
        <ul>
          {g.next.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <section className="article-section">
        <h2>Concepts in the canonical glossary</h2>
        <div className="card-links">
          {g.terms.map((term) => (
            <Link key={term} href={"/learn/glossary#" + term}>
              {resolveTerm(term)?.term || term}
            </Link>
          ))}
        </div>
      </section>
      <section className="article-section">
        <h2>Apply this to a tool decision</h2>
        <p>
          Learning explains the concepts; existing profiles describe products
          and their stated limitations.
        </p>
        <div className="card-links">
          <Link href="/products">Find a tool by workflow →</Link>
          <Link href="/compare">Compare available profiles →</Link>
          <Link href="/releases">Check recent developments →</Link>
        </div>
      </section>
      <DraftSources related={g.related} />
      {position && (
        <nav
          className="card-links"
          aria-label="Previous and next learning step"
        >
          {position.previous && (
            <Link
              href={
                "/learn/guides/" +
                position.previous +
                "?path=" +
                position.path.slug
              }
            >
              ← Previous step
            </Link>
          )}
          {position.next ? (
            <Link
              href={
                "/learn/guides/" + position.next + "?path=" + position.path.slug
              }
            >
              Next step →
            </Link>
          ) : (
            <Link href={"/learn/paths/" + position.path.slug}>
              End of path: review the steps →
            </Link>
          )}
        </nav>
      )}
      <p>
        <Link href="/learn">Back to learning paths →</Link>
      </p>
    </article>
  );
}
