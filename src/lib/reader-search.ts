// Pass only reader-eligible records; never pass private database rows.
export type SearchRecord = {
  title: string;
  description: string;
  href: string;
  type: "Tool" | "Development" | "Guide" | "Glossary";
  aliases?: string[];
  draft?: boolean;
};
export const cleanQuery = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] || "" : value || "").trim().slice(0, 160);
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export function searchRecords(
  records: SearchRecord[],
  query: string,
  type: string,
  scope: string,
  previewAllowed: boolean,
) {
  const words = normalize(query.slice(0, 160)).split(" ").filter(Boolean);
  if (!words.length) return [];
  return records
    .filter((r) =>
      scope === "preview"
        ? previewAllowed && r.draft === true
        : scope === "public" && !r.draft,
    )
    .filter((r) => !type || r.type === type)
    .filter((r) => {
      const text = normalize(
        [r.title, r.description, ...(r.aliases || [])].join(" "),
      );
      return words.every((w) => text.includes(w));
    })
    .sort(
      (a, b) =>
        Number(normalize(b.title) === normalize(query)) -
          Number(normalize(a.title) === normalize(query)) ||
        a.title.localeCompare(b.title),
    );
}
