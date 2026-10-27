import Link from "next/link";
import { admin } from "@/lib/security";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { demoInstalled } from "@/lib/demo";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Fictional demo source",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  if (!(await demoInstalled())) notFound();
  const { slug } = await params;
  const article = (
    await db().query("SELECT * FROM content WHERE slug=$1 AND is_demo=true", [
      slug,
    ])
  ).rows[0];
  const product = (
    await db().query("SELECT * FROM products WHERE slug=$1 AND is_demo=true", [
      slug,
    ])
  ).rows[0];
  if (!article && !product) notFound();
  if (article && article.status !== "published") {
    try {
      await admin();
    } catch {
      notFound();
    }
  }
  return (
    <article className="page prose">
      <div className="demo-badge">OFFLINE FICTIONAL SOURCE</div>
      <h1>{article?.title || product.record.name}</h1>
      <div className="notice">
        This is a locally authored fixture. The stored https://demo.invalid
        reference is intentionally reserved and is never fetched. It is not
        evidence of a real vendor announcement, product, price or security
        claim.
      </div>
      {article ? (
        <>
          <h2>Fictional announcement excerpt</h2>
          <p>{article.source_excerpt}</p>
          <h2>Review exercise</h2>
          <p>
            Check that the article distinguishes claimed changes, practical
            evaluation guidance and alternatives. All dates and publication
            states belong to the demo scenario.
          </p>
        </>
      ) : (
        <>
          <h2>Fictional capabilities</h2>
          <p>{product.record.capabilities}</p>
          <h2>Fictional limitations</h2>
          <p>{product.record.limitations}</p>
          <a className="button" href={"/pricing/" + slug}>
            Inspect synthetic pricing history ↗
          </a>
        </>
      )}
      <p>
        <Link href={article ? "/releases/" + slug : "/products/" + slug}>
          Back to the {article ? "development" : "tool profile"} →
        </Link>
      </p>
    </article>
  );
}
