import Link from "next/link";
import {
  learningAreas,
  learningGuides,
  glossary,
} from "@/lib/learning/content";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "../../../Reader";
import { requireLearningPreview, draftMetadata } from "../../Preview";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area } = await params;
  return draftMetadata(
    learningAreas.find((a) => a.slug === area)?.title ||
      "Unavailable learning area",
    "/learn/sections/" + area,
    "Local draft guides and glossary concepts grouped by learning area.",
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  await requireLearningPreview();
  const { area } = await params;
  const item = learningAreas.find((a) => a.slug === area);
  if (!item) notFound();
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Learn", href: "/learn" }, { label: item.title }]}
      />
      <h1>{item.title}</h1>
      <p className="lede">{item.description}</p>
      <h2>Read in context</h2>
      {learningGuides
        .filter((g) => g.area === area)
        .map((g) => (
          <article className="reader-card" key={g.slug}>
            <h3>
              <Link href={"/learn/guides/" + g.slug}>{g.title}</Link>
            </h3>
            <p>{g.audience}</p>
          </article>
        ))}
      <h2>Related glossary concepts</h2>
      <ul>
        {glossary
          .filter((e) => e.area === area)
          .map((e) => (
            <li key={e.slug}>
              <Link href={"/learn/glossary#" + e.slug}>{e.term}</Link>
            </li>
          ))}
      </ul>
      {area === "evidence" && (
        <p>
          <Link href="/learn/evaluate">
            Open the evidence and evaluation framework →
          </Link>
        </p>
      )}
    </>
  );
}
