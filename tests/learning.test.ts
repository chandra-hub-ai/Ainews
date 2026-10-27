import test from "node:test";
import assert from "node:assert/strict";
import {
  glossary,
  learningGuides,
  learningPaths,
  resolveTerm,
  searchGlossary,
  pathPosition,
} from "../src/lib/learning/content";
import { learningPreviewAllowed } from "../src/lib/learning/visibility";
import { toolTaxonomy, toolCategoryIds } from "../src/lib/tool-taxonomy";
import { products } from "../src/lib/catalog";
import {
  assessments,
  evaluations,
  assessmentSchema,
  evaluationSchema,
  protocolSchema,
  protocolDifferences,
  comparisonReadiness,
} from "../src/lib/learning/evidence";
import { selectComparison } from "../src/lib/comparison";

test("learning drafts are confined to safe loopback demo mode and cannot enable services", () => {
  const safe: NodeJS.ProcessEnv = {
    NODE_ENV: "development",
    LOCAL_DEMO_MODE: "true",
    APP_URL: "http://127.0.0.1:3000",
  };
  assert(learningPreviewAllowed(safe));
  const denied: NodeJS.ProcessEnv[] = [
    { NODE_ENV: "development" },
    { ...safe, NODE_ENV: "production" },
    { ...safe, LOCAL_DEMO_MODE: "false" },
    { ...safe, APP_URL: "https://example.invalid" },
    { ...safe, LEARN_PREVIEW_ENABLED: "false" },
  ];
  for (const env of denied) assert.equal(learningPreviewAllowed(env), false);
  for (const flag of [
    "INGEST_ENABLED",
    "LLM_ENABLED",
    "EMAIL_ENABLED",
    "CAMPAIGNS_ENABLED",
    "PUBLIC_INDEXING_ENABLED",
    "PUBLICATION_ENABLED",
  ])
    assert.equal(
      learningPreviewAllowed({ ...safe, [flag]: "true" }),
      false,
      flag,
    );
});

test("glossary aliases have one canonical target; local search handles case, acronyms, punctuation and empty states", () => {
  assert.equal(resolveTerm("LLM")?.slug, "large-language-model");
  assert.equal(
    resolveTerm("Model Context Protocol")?.slug,
    "model-context-protocol",
  );
  assert.equal(resolveTerm("context-management")?.slug, "context-engineering");
  assert.equal(resolveTerm("Foundational AI")?.slug, "foundational-ai");
  assert.equal(resolveTerm("ADLC")?.slug, "ai-development-lifecycle");
  assert.equal(searchGlossary("mCp")[0]?.slug, "model-context-protocol");
  assert.equal(
    searchGlossary("RAG")[0]?.slug,
    "retrieval-augmented-generation",
  );
  assert.equal(searchGlossary("nonexistent-terminology").length, 0);
  assert.equal(searchGlossary("<script>").length, 0);
  assert.equal(searchGlossary("文字").length, 0);
  assert.equal(searchGlossary("").length, glossary.length);
});

test("draft inventory is complete and every concept, guide, path and related concept link resolves", () => {
  assert.equal(new Set(glossary.map((e) => e.slug)).size, glossary.length);
  for (const entry of glossary) {
    for (const field of [
      entry.definition,
      entry.example,
      entry.why,
      entry.misconception,
    ])
      assert(field.trim().length > 20, entry.slug);
    for (const alias of [entry.term, ...entry.aliases])
      assert.equal(resolveTerm(alias)?.slug, entry.slug, alias);
    for (const related of entry.related)
      assert(resolveTerm(related), entry.slug + " -> " + related);
    assert(learningGuides.some((g) => g.slug === entry.guide));
    assert.equal(entry.status, "draft-needs-source-review");
    assert.equal(entry.sourceReferences.length, 0);
  }
  for (const guide of learningGuides) {
    assert(guide.steps.length >= 4);
    assert(
      guide.outcomes.length && guide.tradeoffs.length && guide.next.length,
    );
    for (const term of guide.terms)
      assert(resolveTerm(term), guide.slug + " -> " + term);
    assert.equal(guide.status, "draft-needs-source-review");
    assert.equal(guide.sourceReferences.length, 0);
  }
  for (const path of learningPaths) {
    assert(path.guides.length >= 2);
    path.guides.forEach((guide, index) => {
      assert(learningGuides.some((g) => g.slug === guide));
      const position = pathPosition(guide, path.slug)!;
      assert.equal(position.index, index);
      assert.equal(position.previous, path.guides[index - 1]);
      assert.equal(position.next, path.guides[index + 1]);
    });
  }
  assert.equal(pathPosition("understand-a-model", "operate-ai"), undefined);
  assert.equal(pathPosition("missing", "fundamentals"), undefined);
});

test("evidence stays absent; incomplete, unattributed or incomparable records cannot produce measured comparisons", () => {
  assert.equal(assessments.length, 0);
  assert.equal(evaluations.length, 0);
  assert.equal(
    assessmentSchema.safeParse({
      publisher: "An organization name alone is not a source",
    }).success,
    false,
  );
  assert.equal(
    evaluationSchema.safeParse({ reviewStatus: "reviewed" }).success,
    false,
  );
  assert.equal(comparisonReadiness(undefined, undefined, []).comparable, false);
  // Protocol-only test input, with no performance measurements or executed benchmark.
  const protocol = protocolSchema.parse({
    id: "test-protocol",
    version: "test-version",
    task: "controlled task",
    dataset: {
      name: "test fixture",
      version: "fixture-version",
      digest: "fixture-digest",
    },
    configuration: { mode: "read-only" },
    environment: { runtime: "local fixture" },
    qualityMetric: "rubric",
    scoringMethod: "explicit acceptance",
    scoreUnit: "rubric outcome",
    scoreDirection: "higher",
    latencyBoundary: "end-to-end",
    latencyStatistic: "median",
    throughputUnit: "completed tasks per interval",
    load: "fixed test load",
    costCurrency: "same currency",
    costBasis: "per task",
    tokenizerBasis: "recorded tokenizer",
    cacheAndWarmup: "fixed policy",
    harnessVersion: "test-harness",
  });
  assert.deepEqual(
    protocolDifferences(protocol, {
      ...protocol,
      configuration: { mode: "read-only" },
    }),
    [],
  );
  for (const patch of [
    { task: "different task" },
    { dataset: { ...protocol.dataset, digest: "changed" } },
    { costBasis: "per batch" },
    { latencyBoundary: "first-token" as const },
    { scoringMethod: "different rubric" },
    { configuration: { mode: "different policy" } },
  ])
    assert(protocolDifferences(protocol, { ...protocol, ...patch }).length > 0);
});

test("shared tool taxonomy classifies existing profiles without inventing missing tool coverage", () => {
  assert.equal(
    new Set(toolTaxonomy.map((c) => c.id)).size,
    toolTaxonomy.length,
  );
  assert.equal(toolTaxonomy.length, 10);
  for (const product of products)
    assert.deepEqual(toolCategoryIds(product), ["coding-assistants"]);
});

test("comparison selections preserve column order and reject duplicate, unavailable or provider-incompatible choices", () => {
  assert.deepEqual(
    selectComparison(products, {}).products.map((p) => p.slug),
    ["claude-code", "github-copilot"],
  );
  assert.deepEqual(
    selectComparison(products, {
      left: "github-copilot",
      right: "claude-code",
    }).products.map((p) => p.slug),
    ["github-copilot", "claude-code"],
  );
  for (const query of [
    { left: "missing" },
    { left: "claude-code", right: "claude-code" },
    { provider: "Missing provider" },
    { provider: "Anthropic", left: "github-copilot" },
  ])
    assert(selectComparison(products, query).errors.length > 0);
  assert.equal(
    selectComparison(
      products.filter((p) => p.slug !== "github-copilot"),
      { right: "github-copilot" },
    ).products.length,
    0,
  );
  assert.deepEqual(
    selectComparison(products, { provider: "Anthropic" }).available.map(
      (p) => p.slug,
    ),
    ["claude-code"],
  );
  assert.equal(selectComparison([], {}).products.length, 0);
});

test("directory comparison links preserve the first profile and require an explicit second choice", () => {
  const selection = selectComparison(products, {
    left: "claude-code",
    right: "",
  });
  assert.equal(selection.leftSlug, "claude-code");
  assert.equal(selection.rightSlug, "");
  assert.equal(selection.products.length, 0);
  assert(
    selection.errors.some((message) =>
      message.includes("Choose a second profile"),
    ),
  );
  assert.deepEqual(
    selectComparison(products, {
      left: "claude-code",
      right: "github-copilot",
    }).products.map((p) => p.slug),
    ["claude-code", "github-copilot"],
  );
});
