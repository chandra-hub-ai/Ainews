import { Breadcrumbs } from "../../Reader";
import { guides } from "@/lib/catalog";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { topicSlug } from "@/lib/catalog";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = guides.find((g) => g.slug === slug);
  return pageMetadata(
    item?.title || "Unavailable analysis",
    item?.description || "This analysis is unavailable.",
    "/analysis/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();
  return (
    <article className="page prose">
      <Breadcrumbs
        items={[
          { label: "Topics", href: "/topics" },
          { label: g.category, href: "/topics/" + topicSlug(g.category) },
          { label: "Evaluation guide" },
        ]}
      />
      <div className="eyebrow">ORIGINAL GUIDE / {g.category}</div>
      <h1>{g.title}</h1>
      <p className="lede">{g.description}</p>
      <div className="notice">
        Editorial evaluation framework · October 19, 2026 · No measured
        performance or current price claims.
      </div>
      <p>{g.body}</p>
      <a href={"/topics/" + topicSlug(g.category)}>
        Related products and releases in {g.category}
      </a>
      <h2>Make the evaluation repeatable</h2>
      <p>
        Define success before the pilot. Use an agreed review rubric and a fixed
        spending limit. Retain the results and the date of the vendor terms you
        reviewed so the decision can be revisited when pricing or capabilities
        change.
      </p>
      <a className="button" href="/compare">
        Explore the comparison ↗
      </a>
    </article>
  );
}
