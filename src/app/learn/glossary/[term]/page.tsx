import { notFound, redirect } from "next/navigation";
import { resolveTerm } from "@/lib/learning/content";
import { requireLearningPreview, draftMetadata } from "../../Preview";
export function generateMetadata() {
  return draftMetadata(
    "Glossary alias",
    "/learn/glossary",
    "Aliases resolve to one canonical glossary entry.",
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ term: string }>;
}) {
  await requireLearningPreview();
  const { term } = await params;
  const entry = resolveTerm(term);
  if (!entry) notFound();
  redirect("/learn/glossary#" + entry.slug);
}
