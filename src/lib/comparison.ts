import type { Product } from "./products";
export type ComparisonQuery = {
  provider?: string | string[];
  left?: string | string[];
  right?: string | string[];
};
const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.slice(0, 150);
export function selectComparison(catalog: Product[], query: ComparisonQuery) {
  const provider = first(query.provider) || "";
  const providers = [...new Set(catalog.map((p) => p.vendor))].sort();
  const available = catalog.filter((p) => !provider || p.vendor === provider);
  const leftSlug = first(query.left) ?? available[0]?.slug ?? "";
  const rightSlug =
    first(query.right) ??
    available.find((p) => p.slug !== leftSlug)?.slug ??
    "";
  const left = available.find((p) => p.slug === leftSlug),
    right = available.find((p) => p.slug === rightSlug);
  const errors: string[] = [];
  if (provider && !providers.includes(provider))
    errors.push(
      "That provider is unavailable. Reset the filter to see available profiles.",
    );
  if (!available.length)
    errors.push("No available profiles match this provider.");
  else if (left && first(query.right) === "" && available.length >= 2)
    errors.push("Choose a second profile to compare with " + left.name + ".");
  else if (!left || !right)
    errors.push(
      "Choose two available profiles. A previous selection may have been removed or may not match the provider filter.",
    );
  if (left && right && left.slug === right.slug)
    errors.push("Choose two different profiles to compare.");
  return {
    provider,
    providers,
    available,
    leftSlug,
    rightSlug,
    products: errors.length ? [] : [left!, right!],
    errors,
  };
}
