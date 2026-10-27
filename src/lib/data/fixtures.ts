import type { Entry, Observation } from "./schema";
const today = new Date().toISOString().slice(0, 10);
export function syntheticEntries(): Entry[] {
  const ids = [
    "c81e8a31-27af-42a1-a963-b816d607c001",
    "c81e8a31-27af-42a1-a963-b816d607c002",
    "c81e8a31-27af-42a1-a963-b816d607c003",
  ];
  return ids.map((id, index) => {
    const type = index === 0 ? "tool" : "model";
    const name =
      index === 0 ? "DEMO Workshop Tool" : `DEMO Example Model ${index}`;
    const provenance = {
      publisher: "Synthetic Fixture Publisher",
      url: "https://example.invalid/synthetic-evidence",
      evidence_type: "vendor claim" as const,
      published_on: null,
      observed_on: today,
      source_id: "synthetic-record-" + index,
      content_version: "fixture-v1",
      excerpt:
        "Synthetic fixture only. This is not evidence about a real vendor, product, permission or benchmark.",
      attribution:
        "Synthetic fixture publisher — fictional attribution for testing",
      restrictions:
        "Local synthetic demonstration only; no real reuse permission established.",
    };
    const base = {
      provenance,
      change: "newly observed" as const,
      replaces: null,
      change_note: "Newly recorded synthetic observation; not a market change.",
      applicable_version: index === 0 ? null : "demo-version-" + index,
      conditions:
        "Synthetic local conditions only; not an actual offer or evaluation.",
    };
    const observations: Observation[] = [
      { ...base, key: "profile-v1", kind: "profile" },
      {
        ...base,
        key: "capability-v1",
        kind: "capability",
        capability: "Example workflow support",
        requirement_key: null,
        support: index === 1 ? "not established" : "supported",
        limitation: false,
      },
      {
        ...base,
        key: "price-v1",
        kind: "pricing",
        value_state: index === 1 ? "unknown" : "known",
        amount: index === 1 ? null : index === 0 ? 12 : 0,
        currency: "USD",
        unit: index === 0 ? "seat/month" : "million input tokens",
        component: index === 0 ? "seat" : "input",
        plan: "Synthetic example plan",
        provider: "Fictional Provider",
        region: null,
        effective_on: null,
      },
      {
        ...base,
        key: "evaluation-v1",
        kind: "evaluation",
        task: "Synthetic illustrative task",
        metric: "Example completion count",
        value: index === 0 ? null : 5 + index,
        unit: "synthetic tasks",
        direction: "higher",
        dataset_version: "demo-dataset-v1",
        protocol_version: "incompatible-protocol-" + index,
        configuration: "Not an executed test; illustrative fixture",
        evaluated_on: null,
        runs: null,
        variability: null,
        scale:
          "Synthetic illustrative count out of ten; not an executed measurement",
        evaluator: "Synthetic evaluator, not Savan",
        limitations:
          "No benchmark was run. Values are invented demonstration data and must not be used for decisions.",
      },
    ];
    return {
      demo: true,
      profile: {
        slug: "demo-data-" + (index + 1),
        name,
        vendor: "Fictional Provider",
        symbol: "D",
        category: "AI Coding Tools",
        url: "https://example.invalid/demo-product-" + index,
        pricing: "See synthetic observations. Unknown values are not free.",
        capabilities:
          "Fictional workflow capabilities for local evidence review only. Literal safety sample: <script>UNTRUSTED</script>",
        limitations: "No real performance or security assurance is provided.",
        fit:
          index === 0
            ? "Synthetic editorial workflow practice"
            : "Synthetic model evaluation planning",
        checked: today,
      },
      identity: {
        id,
        type,
        aliases: ["Example alias " + index],
        exact_version: type === "model" ? "demo-version-" + index : null,
        categories: ["AI Coding Tools"],
        use_cases: [index === 0 ? "editorial workflow" : "evaluation planning"],
        related_ids: index === 0 ? [ids[1]] : [],
      },
      observations,
    };
  });
}
