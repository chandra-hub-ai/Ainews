import { notFound } from "next/navigation";
import Link from "next/link";
import { readDocuments } from "@/lib/offline/store";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const r = (await readDocuments({ slug }))[0];
  return pageMetadata(
    r?.document.title || "Unavailable content",
    r?.document.summary || "This content is unavailable.",
    "/library/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params,
    r = (await readDocuments({ slug }))[0];
  if (!r) notFound();
  const d = r.document;
  return (
    <article className="page prose">
      <p>{d.kind}</p>
      <h1>{d.title}</h1>
      <p className="lede">{d.summary}</p>
      <div className="contribution-body">{d.body}</div>
      <h2>Evidence and limitations</h2>
      {d.sources.map((s) => (
        <p key={s.id}>
          {s.publisher} · {s.observed_on || "Observation date unknown"} ·{" "}
          {s.restrictions}
        </p>
      ))}
      <p>
        <Link href="/search">Find related content →</Link>
      </p>
    </article>
  );
}
