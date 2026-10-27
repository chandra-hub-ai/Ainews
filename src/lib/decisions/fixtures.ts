import { syntheticEntries } from "../data/fixtures";
import type { Entry, Observation } from "../data/schema";
export function platformEntries(): Entry[] {
  const rows = structuredClone(syntheticEntries());
  rows[0].profile.name = "DEMO Terminal Workshop";
  rows[1].profile.name = "DEMO Editor Workshop";
  rows[1].identity.type = "tool";
  rows[1].profile.fit = "Synthetic editor-centered coding workflow practice";
  rows[0].identity.related_ids = [rows[2].identity.id];
  rows[1].identity.related_ids = [rows[2].identity.id];
  for (const [index, e] of rows.entries()) {
    if (index > 1) continue;
    const base = e.observations.find((o) => o.kind === "capability")!;
    e.observations = e.observations.filter((o) => o.kind !== "capability");
    for (const key of [
      "git",
      "terminal",
      "ide",
      "managed",
      "self_hosted",
      "no_training",
    ] as const) {
      const support =
        key === "git" ||
        key === "managed" ||
        (index === 0 && key === "terminal") ||
        (index === 1 && key === "ide")
          ? "supported"
          : key === "self_hosted"
            ? "not supported"
            : "not established";
      e.observations.push({
        ...structuredClone(base),
        kind: "capability",
        key: "demo-requirement-" + key,
        capability: "Synthetic " + key + " support",
        requirement_key: key,
        support,
        limitation: false,
      } as Observation);
    }
  }
  return rows;
}
