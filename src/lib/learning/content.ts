import glossaryData from "./glossary-data.json";
import guideData from "./guides-data.json";
import pathData from "./paths-data.json";
export const glossary = glossaryData;
export const learningGuides = guideData;
export const learningPaths = pathData;
export const learningAreas = [
  {
    slug: "foundations",
    title: "Start Here",
    description:
      "AI literacy and foundations without assuming a technical background.",
  },
  {
    slug: "engineering",
    title: "Build with AI",
    description:
      "Separate prompts, context, integrations and bounded agent behavior.",
  },
  {
    slug: "operations",
    title: "Operate and Evaluate",
    description:
      "Connect quality, reliability, observability, lifecycle and cost.",
  },
  {
    slug: "evidence",
    title: "Tooling and Evidence",
    description: "Judge source types and prepare a comparable evaluation.",
  },
];
export const normalizeTerm = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function resolveTerm(value: string) {
  const query = normalizeTerm(value);
  return query
    ? glossary.find((entry) =>
        [entry.slug, entry.term, ...entry.aliases].some(
          (alias) => normalizeTerm(alias) === query,
        ),
      )
    : undefined;
}
export function searchGlossary(value: string) {
  const query = normalizeTerm(value.slice(0, 160));
  if (!value.trim()) return glossary;
  if (!query) return [];
  const exact = resolveTerm(value);
  return glossary
    .filter((entry) => {
      const text = normalizeTerm(
        [entry.term, entry.slug, ...entry.aliases].join(" "),
      );
      return query.split(" ").every((word) => text.includes(word));
    })
    .sort(
      (a, b) => Number(b.slug === exact?.slug) - Number(a.slug === exact?.slug),
    );
}
export function pathPosition(guideSlug: string, pathSlug?: string) {
  const path = learningPaths.find(
    (p) => p.slug === pathSlug && p.guides.includes(guideSlug),
  );
  if (!path) return undefined;
  const index = path.guides.indexOf(guideSlug);
  return {
    path,
    index,
    previous: path.guides[index - 1],
    next: path.guides[index + 1],
  };
}
