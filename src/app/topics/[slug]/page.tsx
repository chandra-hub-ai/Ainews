import Link from "next/link";
import { topics, topicSlug, guides } from "@/lib/catalog";
import { catalog } from "@/lib/products";
import { releases } from "@/lib/content";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs, ReleaseCard, ToolCard, EmptyState } from "../../Reader";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = topics.find((t) => topicSlug(t) === slug);
  return pageMetadata(
    item || "Unavailable topic",
    "Developments, tools and evaluation guidance for " +
      (item || "technical teams"),
    "/topics/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const topic = topics.find((t) => topicSlug(t) === slug);
  if (!topic) notFound();
  const [allProducts, rows] = await Promise.all([catalog(), releases(topic)]);
  const products = allProducts.filter((p) => p.category === topic);
  const reading = guides.filter((g) => g.category === topic);
  return (
    <div className="page">
      <Breadcrumbs
        items={[{ label: "Topics", href: "/topics" }, { label: topic }]}
      />
      <h1>{topic}</h1>
      <p className="lede">
        Explore what changed in this area, the tools available and questions to
        use in your evaluation.
      </p>
      <section className="reader-section">
        <h2>Latest developments</h2>
        {rows.length ? (
          <div className="reader-grid">
            {rows.map((r) => (
              <ReleaseCard key={r.id} release={r} />
            ))}
          </div>
        ) : (
          <EmptyState>No published developments in this topic yet.</EmptyState>
        )}
      </section>
      <section className="reader-section">
        <h2>Tools for this topic</h2>
        {products.length ? (
          <div className="reader-grid">
            {products.map((p) => (
              <ToolCard key={p.slug} product={p} />
            ))}
          </div>
        ) : (
          <p>
            No tool profiles in this topic yet.{" "}
            <Link href="/products">Browse all tools →</Link>
          </p>
        )}
      </section>
      <section className="reader-section">
        <h2>Evaluation guides</h2>
        {reading.length ? (
          reading.map((g) => (
            <article className="reader-card" key={g.slug}>
              <h3>
                <Link href={"/analysis/" + g.slug}>{g.title}</Link>
              </h3>
              <p>{g.description}</p>
            </article>
          ))
        ) : (
          <p>
            No guides in this topic yet.{" "}
            <Link href="/analysis/choose-a-coding-assistant">
              Read the coding-assistant evaluation guide →
            </Link>
          </p>
        )}
        {topic === "AI Coding Tools" && (
          <p>
            <Link href="/compare">
              Compare Claude Code and GitHub Copilot →
            </Link>
          </p>
        )}
      </section>
      <p>
        <Link href="/topics">Back to all topics →</Link>
      </p>
    </div>
  );
}
