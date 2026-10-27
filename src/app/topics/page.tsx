import { catalog } from "@/lib/products";
import { releases } from "@/lib/content";
import { guides } from "@/lib/catalog";
import Link from "next/link";
import { topics, topicSlug } from "@/lib/catalog";
import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "../Reader";
export const metadata = pageMetadata(
  "AI topics",
  "Explore AI developments, tools and guides by topic.",
  "/topics",
);
export default async function Page() {
  const [products, updates] = await Promise.all([catalog(), releases()]);
  const available = new Set([
    ...products.map((p) => p.category),
    ...updates.map((p) => p.category),
    ...guides.map((g) => g.category),
  ]);
  return (
    <div className="page">
      <Breadcrumbs items={[{ label: "Topics" }]} />
      <h1>Follow the work that matters to you</h1>
      <p className="lede">
        Each topic connects published developments, relevant tools and
        evaluation guides. Coverage varies; empty topics say so.
      </p>
      <div className="reader-grid">
        {topics
          .filter((t) => available.has(t))
          .map((t) => (
            <Link className="journey" key={t} href={"/topics/" + topicSlug(t)}>
              <h2>{t}</h2>
              <p>
                {t === "AI Coding Tools"
                  ? "Repository workflows, editor assistants and evaluation methods."
                  : t === "AI Models"
                    ? "Model versions, capabilities and evidence limits."
                    : t === "AI Business Tools"
                      ? "Workflow fit, operating costs and adoption questions."
                      : "Available updates and practical context for " +
                        t.toLowerCase() +
                        "."}
              </p>
            </Link>
          ))}
      </div>
    </div>
  );
}
