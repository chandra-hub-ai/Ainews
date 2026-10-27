import { reviewRequested } from "./review-policy";
import type { Metadata } from "next";
export function indexingEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    !reviewRequested(env) &&
    env.PUBLIC_INDEXING_ENABLED === "true" &&
    env.NODE_ENV === "production" &&
    env.LOCAL_DEMO_MODE !== "true"
  );
}
export function pageMetadata(
  title: string,
  description: string,
  path: string,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website" },
    twitter: { card: "summary", title, description },
  };
}
export function jsonLd(value: unknown) {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}
export function releaseStructuredData(r: Record<string, any>, base: string) {
  const valid = (v: unknown) =>
    v &&
    Number.isFinite(new Date(v as string).getTime()) &&
    new Date(v as string).getTime() <= Date.now();
  if (
    r.status !== "published" ||
    r.is_demo ||
    !valid(r.published_at) ||
    !valid(r.verified_at)
  )
    return null;
  return {
    "@context": "https://schema.org",
    "@type": r.contribution
      ? r.contribution.document.kind === "Tutorial"
        ? "TechArticle"
        : "Article"
      : "NewsArticle",
    ...(r.contribution
      ? {
          author: {
            "@type": "Person",
            name: r.contribution.author.name,
            url: base + "/authors/" + r.contribution.author.slug,
          },
          articleSection: "Contributed " + r.contribution.document.kind,
        }
      : {}),
    headline: r.title,
    description: r.summary,
    datePublished: new Date(r.published_at).toISOString(),
    dateModified: new Date(
      valid(r.updated_at) &&
        new Date(r.updated_at).getTime() >= new Date(r.published_at).getTime()
        ? r.updated_at
        : r.published_at,
    ).toISOString(),
    citation: r.contribution
      ? r.contribution.document.references
      : r.source_url,
    publisher: { "@type": "Organization", name: "Savan LLC" },
    mainEntityOfPage: base + "/releases/" + r.slug,
  };
}
