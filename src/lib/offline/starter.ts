import { readFile } from "node:fs/promises";
import { glossary, learningGuides, learningPaths } from "../learning/content";
import { guides } from "../catalog";
import {
  stableId,
  documentDigest,
  bundleSchema,
  type OfflineDocument,
} from "./schema";
export async function starterBundle() {
  const old = JSON.parse(
    await readFile("content/official/2026-10-19-starter.json", "utf8"),
  );
  const documents: OfflineDocument[] = [];
  const base = (
    key: string,
    kind: OfflineDocument["kind"],
    slug: string,
    title: string,
    summary: string,
    body: string,
  ): OfflineDocument => ({
    id: stableId(key),
    revision_id: stableId(key + ":revision:1"),
    previous_revision: null,
    kind,
    slug,
    title,
    summary,
    body,
    topics: ["AI Coding Tools"],
    aliases: [],
    related: [],
    sources: [],
    claims: [],
    synthetic: false,
    gaps: [
      "Editorial source and display-permission review required; no new verification was performed.",
    ],
    attributes: {},
    correction: "",
  });
  const source = (id: string) => {
    const s = old.sources.find((s: any) => s.id === id);
    return {
      id: s.id,
      publisher: s.title,
      url: s.url,
      published_on: s.published || null,
      observed_on: s.checked || null,
      attribution: s.title,
      restrictions: s.scope + " Reuse permissions remain unreviewed.",
      excerpt: "",
    };
  };
  for (const p of old.profiles) {
    const d = base(
      "official:" + p.slug,
      p.slug.includes("sonnet") || p.slug.includes("gpt") ? "model" : "tool",
      p.slug,
      p.name,
      p.fit,
      p.capabilities + "\n\nLimitations: " + p.limitations,
    );
    d.topics = [p.category];
    d.sources = old.profile_sources[p.slug].map(source);
    d.attributes = { ...p, legacy_product_slug: p.slug };
    delete d.attributes.demo;
    d.gaps.push(
      "Full archived source text and claim-level verification are unavailable; historical profile is not a current verified claim.",
    );
    d.claims = [
      {
        id: "profile",
        text: p.capabilities,
        sources: d.sources.map((s) => s.id),
        verified_on: null,
        limitations: p.limitations,
      },
    ];
    documents.push(d);
  }
  for (const p of old.releases) {
    const d = base(
      "official:" + p.slug,
      "update",
      p.slug,
      p.title,
      p.summary,
      p.key_changes +
        "\n\n" +
        p.implications +
        "\n\nAlternatives: " +
        p.alternatives,
    );
    d.topics = [p.category];
    d.attributes.legacy_content_slug = p.slug;
    d.sources = [source(p.source)];
    d.sources[0].excerpt = p.source_excerpt;
    d.claims = p.claims.map((c: any, i: number) => ({
      id: "claim-" + i,
      text: c.claim || c.text || c.quote,
      sources: [p.source],
      verified_on: null,
      limitations:
        "Retained local excerpt only; verification and permission review required.",
    }));
    documents.push(d);
  }
  for (const [i, p] of old.prices.entries()) {
    const key = "official-price:" + p.product_slug + ":" + i;
    const d = base(
      key,
      "pricing",
      p.product_slug + "-price-" + i,
      p.product_slug + " — " + p.plan,
      "Historical pricing observation requiring review",
      p.note || "Historical local observation; no price refresh performed.",
    );
    d.sources = [source(p.source)];
    d.related = [stableId("official:" + p.product_slug)];
    d.attributes = {
      plan: p.plan,
      amount: p.amount ?? null,
      currency: p.currency,
      unit: p.unit,
      observed_on: p.observed_at,
    };
    d.claims = [
      {
        id: "price",
        text: "Retained historical pricing observation; see source and conditions.",
        sources: [p.source],
        verified_on: null,
        limitations: p.note || "Current applicability not verified",
      },
    ];
    d.gaps.push(
      "Current effective price, exact conditions and reuse permission require source evidence; do not treat as a current quote.",
    );
    documents.push(d);
  }
  for (const g of guides) {
    documents.push(
      base(
        "analysis:" + g.slug,
        "analysis",
        "analysis-" + g.slug,
        g.title,
        g.description,
        g.body,
      ),
    );
  }
  for (const g of glossary) {
    const d = base(
      "glossary:" + g.slug,
      "glossary",
      g.slug,
      g.term,
      g.definition,
      [
        g.definition,
        "Example: " + g.example,
        "When it matters: " + g.why,
        "Common misunderstanding: " + g.misconception,
      ].join("\n\n"),
    );
    d.aliases = g.aliases;
    d.related = g.related
      .filter((id) => glossary.some((x) => x.slug === id))
      .map((id) => stableId("glossary:" + id));
    documents.push(d);
  }
  for (const g of learningGuides) {
    const d = base(
      "guide:" + g.slug,
      "guide",
      g.slug,
      g.title,
      g.scenario,
      [
        g.scenario,
        "Audience: " + g.audience,
        ...g.steps.map(([title, body]) => "## " + title + "\n" + body),
        g.example.text,
        "Trade-offs: " + g.tradeoffs.join(" "),
        "Next: " + g.next.join(" "),
      ].join("\n\n"),
    );
    documents.push(d);
  }
  for (const p of learningPaths) {
    const d = base(
      "path:" + p.slug,
      "path",
      "path-" + p.slug,
      p.title,
      p.description,
      "Follow the related guides in the supplied reading order; no completion tracking is inferred.",
    );
    d.related = p.guides.map((id) => stableId("guide:" + id));
    documents.push(d);
  }
  for (const d of documents) d.content_hash = documentDigest(d);
  return bundleSchema.parse({
    schema_version: 1,
    id: stableId("savan-offline-starter-v1"),
    title:
      "Retained official excerpts and original learning drafts — no new source verification",
    documents,
  });
}
