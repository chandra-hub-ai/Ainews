import type { Product } from "./products";
import { selectComparison, type ComparisonQuery } from "./comparison";
export type JourneyQuery = ComparisonQuery & {
  third?: string | string[];
  type?: string | string[];
};
export const queryValue = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v)?.slice(0, 150) || "";
export function comparisonHref(
  slugs: string[],
  options: { provider?: string; type?: string; path?: string } = {},
) {
  if (slugs.length > 3) throw Error("Maximum three profiles");
  const q = new URLSearchParams();
  q.set("left", slugs[0] || "");
  q.set("right", slugs[1] || "");
  if (slugs[2]) q.set("third", slugs[2]);
  if (options.provider) q.set("provider", options.provider);
  if (options.type) q.set("type", options.type);
  return (options.path || "/compare") + "?" + q;
}
export function comparisonJourney(catalog: Product[], query: JourneyQuery) {
  const provider = queryValue(query.provider),
    requestedType = queryValue(query.type);
  const first = catalog.find((p) => p.slug === queryValue(query.left));
  const type = requestedType || first?.entity_type || "tool";
  const typeAvailable = catalog.filter(
    (p) => type === "all" || (p.entity_type || "tool") === type,
  );
  const base = selectComparison(typeAvailable, {
    provider,
    left: query.left,
    right: query.right,
  });
  const explicit =
    query.left !== undefined ||
    query.right !== undefined ||
    query.third !== undefined;
  const slugs = explicit
    ? [
        queryValue(query.left),
        queryValue(query.right),
        queryValue(query.third),
      ].filter(Boolean)
    : [base.leftSlug, base.rightSlug].filter(Boolean);
  const errors: string[] = [];
  if (!["model", "tool", "all"].includes(type))
    errors.push("That entity type is unavailable. Reset the comparison.");
  const selected = slugs
    .map((s) => base.available.find((p) => p.slug === s))
    .filter((p): p is Product => Boolean(p));
  if (slugs.some((s) => !base.available.some((p) => p.slug === s)))
    errors.push(
      "A selected profile is unavailable or does not match the filters. Choose an available profile.",
    );
  if (new Set(slugs).size !== slugs.length)
    errors.push("Choose different profiles; duplicates are not compared.");
  if (provider && !base.providers.includes(provider))
    errors.push("That provider is unavailable. Reset the provider filter.");
  return {
    provider,
    type,
    available: base.available,
    providers: base.providers,
    slugs,
    selected: errors.length ? [] : selected,
    errors,
    crossType: new Set(selected.map((p) => p.entity_type || "tool")).size > 1,
  };
}
export function addComparison(slugs: string[], slug: string) {
  if (slugs.includes(slug)) return slugs;
  if (slugs.length >= 3) throw Error("Maximum three profiles");
  return [...slugs, slug];
}
export function removeComparison(slugs: string[], slug: string) {
  return slugs.filter((s) => s !== slug);
}
