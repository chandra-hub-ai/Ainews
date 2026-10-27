import Link from "next/link";
import { glossary, learningGuides } from "@/lib/learning/content";
import { Breadcrumbs, TableRegion } from "../../Reader";
import { requireLearningPreview, draftMetadata } from "../Preview";
export function generateMetadata() {
  return draftMetadata(
    "Learning coverage inventory",
    "/learn/inventory",
    "Draft completeness and pending source review for each requested concept and guide.",
  );
}
export default async function Page() {
  await requireLearningPreview();
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Learn", href: "/learn" },
          { label: "Coverage inventory" },
        ]}
      />
      <h1>Coverage and review inventory</h1>
      <p>
        {glossary.length} complete glossary drafts and {learningGuides.length}{" "}
        complete scenario-guide drafts.{" "}
        <strong>
          All need editorial and source review; none is publication-ready.
        </strong>{" "}
        No external sources are verified and no assessments are recorded.
      </p>
      <TableRegion id="learning-inventory" label="Requested concept coverage">
        <table>
          <caption>
            Canonical concepts, contextual guides and review status
          </caption>
          <thead>
            <tr>
              <th scope="col">Concept / aliases</th>
              <th scope="col">Deeper guide</th>
              <th scope="col">Draft / review</th>
            </tr>
          </thead>
          <tbody>
            {glossary.map((e) => (
              <tr key={e.slug}>
                <th scope="row">
                  <Link href={"/learn/glossary#" + e.slug}>{e.term}</Link>
                  <p>{e.aliases.join(", ")}</p>
                </th>
                <td>
                  <Link href={"/learn/guides/" + e.guide}>
                    {learningGuides.find((g) => g.slug === e.guide)?.title}
                  </Link>
                </td>
                <td>Complete draft · Needs source review</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <h2>Remaining work</h2>
      <ul>
        <li>
          Obtain authorized primary references for definitions, protocol/version
          details and overloaded terminology.
        </li>
        <li>
          Review each guide and learning path for technical accuracy and
          audience fit.
        </li>
        <li>
          Verify actual report metadata, method, access and permitted use before
          adding external assessments.
        </li>
        <li>
          Complete manual mobile, keyboard, screen-reader and hydration
          acceptance.
        </li>
        <li>
          Decide any later publication scope separately; production visibility
          is deliberately unavailable.
        </li>
      </ul>
    </>
  );
}
