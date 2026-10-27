import Link from "next/link";
import { releases } from "@/lib/content";
import { guides } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "../Reader";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "Research and evaluation methods",
  "Inspect reviewed analysis, source evidence and practical evaluation methods for small engineering teams.",
  "/research",
);
export default async function Page() {
  const rows = (await releases()).filter(
    (r) =>
      !r.is_demo &&
      r.contribution &&
      ["Analysis", "Evaluation", "Case study", "Technical document"].includes(
        r.contribution.document.kind,
      ),
  );
  return (
    <div className="page prose">
      <Breadcrumbs items={[{ label: "Research" }]} />
      <h1>Research you can inspect.</h1>
      <p className="lede">
        Check the method, conditions and limitations before turning a claim into
        a team decision.
      </p>
      <h2>Evaluation frameworks</h2>
      <ul>
        {guides.map((g) => (
          <li key={g.slug}>
            <Link href={"/analysis/" + g.slug}>{g.title}</Link>
            <p>Editorial evaluation framework; not a completed benchmark.</p>
          </li>
        ))}
      </ul>
      <h2>Reviewed research and case studies</h2>
      {rows.length ? (
        <ul>
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={"/releases/" + r.slug}>{r.title}</Link>
              <p>{r.summary}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          No eligible case studies or research records are available yet.
          Unreviewed and synthetic submissions remain outside this collection.
        </p>
      )}
      <Link href="/decide">Start a coding-workflow decision →</Link>
      {" · "}
      <Link href="/compare">Inspect available alternatives →</Link>
    </div>
  );
}
