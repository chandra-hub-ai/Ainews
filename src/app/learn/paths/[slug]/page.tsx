import Link from "next/link";
import { notFound } from "next/navigation";
import { learningPaths, learningGuides } from "@/lib/learning/content";
import { Breadcrumbs } from "../../../Reader";
import { requireLearningPreview, draftMetadata } from "../../Preview";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return draftMetadata(
    learningPaths.find((p) => p.slug === slug)?.title || "Unavailable path",
    "/learn/paths/" + slug,
    "An ordered local draft reading path, with no account or completion tracking.",
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireLearningPreview();
  const { slug } = await params;
  const path = learningPaths.find((p) => p.slug === slug);
  if (!path) notFound();
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Learn", href: "/learn" }, { label: path.title }]}
      />
      <h1>{path.title}</h1>
      <p className="lede">{path.description}</p>
      <p>
        Follow these steps in order or return to a step when needed. No
        completion state is stored.
      </p>
      <ol className="learning-paths">
        {path.guides.map((slug, i) => {
          const g = learningGuides.find((g) => g.slug === slug)!;
          return (
            <li key={slug}>
              <h2>
                <Link href={"/learn/guides/" + slug + "?path=" + path.slug}>
                  Step {i + 1}: {g.title}
                </Link>
              </h2>
              <p>{g.outcomes[0]}</p>
            </li>
          );
        })}
      </ol>
      {path.slug === "choose-tools" && (
        <section>
          <h2>Apply this path to a team decision</h2>
          <p>
            State your repository task, separate product capabilities from model
            and endpoint claims, leave unsupported requirements unresolved, and
            estimate usage plus human review. Save the assumptions before
            planning representative tests. This is preparation, not a completed
            evaluation.
          </p>
          <Link href="/preview/decide">
            Try the synthetic local decision exercise →
          </Link>
        </section>
      )}
      <Link href="/learn">Choose another learning path →</Link>
    </>
  );
}
