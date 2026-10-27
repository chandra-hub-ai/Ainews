import Link from "next/link";
import { notFound } from "next/navigation";
import { authorWork } from "@/lib/contributions/public";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rows = await authorWork(slug);
  return pageMetadata(
    rows[0]?.contribution.author.name || "Unavailable contributor",
    "Published contributed work and author-provided profile.",
    "/authors/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rows = await authorWork(slug);
  if (!rows.length) notFound();
  const a = rows[0].contribution.author;
  return (
    <article className="page prose">
      <p className="eyebrow">
        Contributor profile · author-provided information
      </p>
      {rows[0].is_demo && (
        <p className="notice">
          SYNTHETIC FIXTURE — not a real author or published contribution.
        </p>
      )}
      <h1>{a.name}</h1>
      <p>{a.bio || "No public biography supplied."}</p>
      {a.affiliation && (
        <p>
          Author-provided affiliation: {a.affiliation}. No independent
          credential verification is asserted.
        </p>
      )}
      <ul>
        {a.links.map((url: string) => (
          <li key={url}>
            <a href={url} rel="nofollow noopener noreferrer">
              Author-provided link
            </a>
          </li>
        ))}
      </ul>
      <h2>Approved published contributions</h2>
      <ul>
        {rows.map((r) => (
          <li key={r.slug}>
            <Link href={"/releases/" + r.slug}>{r.title}</Link> ·{" "}
            {r.contribution.document.kind}
          </li>
        ))}
      </ul>
    </article>
  );
}
