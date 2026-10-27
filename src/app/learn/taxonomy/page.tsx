import Link from "next/link";
import { toolTaxonomy, toolCategoryIds } from "@/lib/tool-taxonomy";
import { catalog } from "@/lib/products";
import { Breadcrumbs, TableRegion } from "../../Reader";
import { requireLearningPreview, draftMetadata } from "../Preview";
export function generateMetadata() {
  return draftMetadata(
    "Tool categories",
    "/learn/taxonomy",
    "A shared classification and evaluation questions, linked to the existing tool catalog.",
  );
}
export default async function Page() {
  await requireLearningPreview();
  const products = await catalog();
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Learn", href: "/learn" },
          { label: "Tool categories" },
        ]}
      />
      <h1>Tool categories and evaluation questions</h1>
      <p className="lede">
        Choose the capability you need, then inspect evidence for a specific
        task. Categories are not rankings. This uses the existing tool catalog
        rather than a duplicate directory.
      </p>
      <TableRegion id="tool-taxonomy" label="Shared tool categories">
        <table>
          <caption>
            Classification draft; absent coverage is not a claim about the
            market
          </caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Ask before evaluating</th>
              <th scope="col">Existing profiles</th>
            </tr>
          </thead>
          <tbody>
            {toolTaxonomy.map((c) => (
              <tr key={c.id}>
                <th scope="row" id={c.id}>
                  {c.label}
                </th>
                <td>{c.question}</td>
                <td>
                  {products
                    .filter((p) => toolCategoryIds(p).includes(c.id))
                    .map((p) => (
                      <p key={p.slug}>
                        <Link href={"/products/" + p.slug}>{p.name}</Link>
                        {p.demo ? " — fictional demo" : ""}
                      </p>
                    ))}
                  {!products.some((p) => toolCategoryIds(p).includes(c.id)) &&
                    "No classified profile available. No tool is inferred or recommended."}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableRegion>
      <div className="card-links">
        <Link href="/products">Browse existing tool profiles →</Link>
        <Link href="/compare">Compare coding assistants →</Link>
        <Link href="/learn/evaluate">Judge the evidence →</Link>
      </div>
    </>
  );
}
