import { admin } from "@/lib/security";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { pageMetadata } from "@/lib/seo";
import { contributedTutorials } from "@/lib/contributions/public";
import Link from "next/link";
import {
  learningPaths,
  learningAreas,
  learningGuides,
} from "@/lib/learning/content";
import { Breadcrumbs } from "../Reader";
import { requireLearningPreview, draftMetadata } from "./Preview";
export async function generateMetadata() {
  const owner = await admin().catch(() => null);
  if (!learningPreviewAllowed() || !owner)
    return pageMetadata(
      "Learn for practical AI decisions",
      "Learning and evaluation resources for small engineering teams.",
      "/learn",
    );
  return draftMetadata(
    "Learn AI",
    "/learn",
    "Local draft learning paths, a canonical glossary and evidence-based evaluation planning.",
  );
}
export default async function Page() {
  const owner = await admin().catch(() => null);
  if (!learningPreviewAllowed() || !owner) {
    const rows = await contributedTutorials();
    return (
      <>
        <Breadcrumbs items={[{ label: "Learn" }]} />
        <h1>Learn for the decision in front of you.</h1>
        <p className="lede">
          Start with a task, inspect the evidence and plan how you will evaluate
          an AI workflow. No account is required.
        </p>
        <h2>Evaluation frameworks</h2>
        <p>
          <Link href="/analysis/choose-a-coding-assistant">
            Choose a coding workflow →
          </Link>
          {" · "}
          <Link href="/analysis/read-ai-pricing">
            Understand cost assumptions →
          </Link>
        </p>
        <h2>Reviewed learning material</h2>
        {rows.length ? (
          <ul>
            {rows.map((r) => (
              <li key={r.slug}>
                <Link href={"/releases/" + r.slug}>{r.title}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            No eligible contributed tutorials are available yet. Unreviewed
            glossary and path drafts remain outside public reading.
          </p>
        )}
        <Link href="/decide">Prepare an evaluation and decision brief →</Link>
      </>
    );
  }
  await requireLearningPreview();
  const community = await contributedTutorials();
  return (
    <>
      <Breadcrumbs items={[{ label: "Learn preview" }]} />
      <h1>Understand the concept. Check the evidence.</h1>
      <p className="lede">
        Start with a practical question, follow a short learning path and
        connect what you learn to existing tool profiles and evaluation guides.
        No account or progress tracking is required.
      </p>
      {community.length > 0 && (
        <section className="reader-section">
          <h2>Published contributed learning</h2>
          <ul>
            {community.map((r) => (
              <li key={r.slug}>
                <Link href={"/releases/" + r.slug}>{r.title}</Link> · By{" "}
                <Link href={"/authors/" + r.contribution.author.slug}>
                  {r.contribution.author.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="reader-section">
        <h2>Choose your learning path</h2>
        <ol className="learning-paths">
          {learningPaths.map((p) => (
            <li key={p.slug}>
              <h3>
                <Link href={"/learn/paths/" + p.slug}>{p.title}</Link>
              </h3>
              <p>
                {p.description} <span>{p.guides.length} reading steps.</span>
              </p>
            </li>
          ))}
        </ol>
        <p>
          Step numbers show the reading order, not stored completion. You decide
          when to move on.
        </p>
      </section>
      <section className="reader-section">
        <h2>Browse by learning area</h2>
        <div className="reader-grid two">
          {learningAreas.map((a) => (
            <section className="reader-card" key={a.slug}>
              <h3>
                <Link
                  href={
                    a.slug === "evidence"
                      ? "/learn/evaluate"
                      : "/learn/sections/" + a.slug
                  }
                >
                  {a.title}
                </Link>
              </h3>
              <p>{a.description}</p>
              <ul>
                {learningGuides
                  .filter((g) => g.area === a.slug)
                  .map((g) => (
                    <li key={g.slug}>
                      <Link href={"/learn/guides/" + g.slug}>{g.title}</Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
      <section className="article-section">
        <h2>Need a term explained?</h2>
        <p>
          <Link href="/learn/glossary">
            Search the glossary by term, acronym or alias →
          </Link>
        </p>
        <p>
          Try LLM, MCP, RAG or ADLC. Aliases point to one definition, not
          duplicate articles.
        </p>
      </section>
    </>
  );
}
