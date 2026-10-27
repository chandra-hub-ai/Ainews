import Link from "next/link";
import { learningPaths } from "@/lib/learning/content";
import { requireLearningPreview, draftMetadata } from "../Preview";
import { Breadcrumbs } from "../../Reader";
export function generateMetadata() {
  return draftMetadata(
    "Learning paths",
    "/learn/paths",
    "Ordered local draft learning paths.",
  );
}
export default async function Page() {
  await requireLearningPreview();
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Learn", href: "/learn" },
          { label: "Learning Paths" },
        ]}
      />
      <h1>Choose a learning path</h1>
      <p>
        Start with your goal. Each path gives a reading order, without an
        account or stored progress.
      </p>
      <ol className="learning-paths">
        {learningPaths.map((p) => (
          <li key={p.slug}>
            <h2>
              <Link href={"/learn/paths/" + p.slug}>{p.title}</Link>
            </h2>
            <p>
              {p.description} {p.guides.length} reading steps.
            </p>
          </li>
        ))}
      </ol>
    </>
  );
}
