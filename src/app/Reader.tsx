import Link from "next/link";
import { topicSlug } from "@/lib/catalog";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { toolTaxonomy, toolCategoryIds } from "@/lib/tool-taxonomy";
import type { Product } from "@/lib/products";
export function dateLabel(value: unknown) {
  const date = value ? new Date(value as string) : null;
  return date && Number.isFinite(date.getTime())
    ? date.toISOString().slice(0, 10)
    : "Not recorded";
}
export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link href="/">Home</Link>
        </li>
        {items.map((item, i) => (
          <li key={i}>
            {item.href ? (
              <Link href={item.href}>{item.label}</Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
const preview = (text: string) =>
  text.length > 240 ? text.slice(0, 237).trimEnd() + "…" : text;
export function ReleaseCard({ release: r }: { release: Record<string, any> }) {
  return (
    <article className="reader-card release-card">
      <div className="card-meta">
        <Link href={"/topics/" + topicSlug(r.category)}>{r.category}</Link>
        {r.is_demo && (
          <span className="demo-badge">Fictional demo release</span>
        )}
      </div>
      <h3>
        <Link href={"/releases/" + r.slug}>{r.title}</Link>
      </h3>
      {r.contribution && (
        <p className="card-meta">
          {r.contribution.document.is_sponsored
            ? "Sponsored contributed"
            : "Contributed"}{" "}
          {r.contribution.document.kind} · By{" "}
          <Link href={"/authors/" + r.contribution.author.slug}>
            {r.contribution.author.name}
          </Link>
        </p>
      )}
      <p>{preview(r.summary)}</p>
      {r.implications && (
        <p className="card-impact">
          <strong>Why it matters</strong> {preview(r.implications)}
        </p>
      )}
      <div className="card-meta">
        <span>{r.vendor}</span>
        <span>
          {r.is_demo ? "Demo announcement" : "Announced"}{" "}
          {dateLabel(r.announced_at)}
        </span>
        <span>Published {dateLabel(r.published_at)}</span>
      </div>
      <Link
        className="textlink"
        href={"/releases/" + r.slug}
        aria-label={"Read the explanation: " + r.title}
      >
        Read the explanation <span aria-hidden="true">→</span>
      </Link>
    </article>
  );
}
export function ToolCard({ product: p }: { product: Product }) {
  return (
    <article className="reader-card">
      <div className="card-meta">
        <Link href={"/topics/" + topicSlug(p.category)}>{p.category}</Link>
        {p.demo && <span className="demo-badge">Fictional demo product</span>}
      </div>
      <h3>
        <Link href={"/products/" + p.slug}>{p.name}</Link>
      </h3>
      <p>{preview(p.capabilities)}</p>
      {learningPreviewAllowed() &&
        toolCategoryIds(p).map((id) => (
          <p key={id} className="status">
            Learning preview category:{" "}
            <Link href={"/learn/taxonomy#" + id}>
              {toolTaxonomy.find((c) => c.id === id)?.label}
            </Link>
          </p>
        ))}
      <p>
        <strong>Suitable workflow:</strong> {p.fit}
      </p>
      <p className="card-meta">
        {p.demo ? "Synthetic review date" : "Source review recorded"}:{" "}
        {p.checked}
      </p>
      <div className="card-links">
        <Link
          href={"/products/" + p.slug}
          aria-label={"Use cases and limitations for " + p.name}
        >
          Use cases & limitations →
        </Link>
        <Link
          href={"/pricing/" + p.slug}
          aria-label={"Pricing evidence for " + p.name}
        >
          Pricing evidence →
        </Link>
      </div>
    </article>
  );
}
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <p>{children}</p>
      <div className="card-links">
        <Link href="/products">Browse tools →</Link>
        <Link href="/topics">Explore topics →</Link>
      </div>
    </div>
  );
}

export { TableRegion } from "./components/TableRegion";
