import { reviewRequested } from "../review-policy";
import { createHmac, randomUUID } from "node:crypto";
import { z } from "zod";
import { catalog } from "../products";
import { listEntities, stale } from "../data/store";
import { digest } from "../data/store";
import { equal, secret } from "../security";
import { calculateCosts, emptyCosts } from "./costs";
import { decisionInputSchema, type DecisionInput } from "./schema";
export type Candidate = {
  contexts?: {
    id: string;
    kind: string;
    name: string;
    billing_basis: string;
    provider_id?: string | null;
    model_version_id?: string | null;
    provenance?: {
      publisher: string;
      url: string;
      evidence_type: string;
      observed_on: string;
      published_on: string | null;
      restrictions: string;
    };
    conditions: string;
    url: string | null;
  }[];
  id: string;
  name: string;
  vendor: string;
  type: "model" | "tool";
  version: string | null;
  purpose: string;
  capabilities: string;
  limitations: string;
  demo: boolean;
  models: string[];
  endpoint: string | null;
  references: {
    url: string;
    publisher: string;
    observed_on: string;
    published_on: string | null;
    kind: string;
    limitations: string;
  }[];
  requirements: {
    key: string;
    support: "supported" | "not supported" | "not established";
    conditions: string;
    source: string;
  }[];
};
export function productPreviewAllowed() {
  try {
    const u = new URL(process.env.DATABASE_URL || "");
    return (
      process.env.PRODUCT_LOCAL_PREVIEW === "true" &&
      process.env.NODE_ENV !== "production" &&
      process.env.REVIEW_MODE !== "true" &&
      ["127.0.0.1", "localhost"].includes(u.hostname) &&
      u.pathname === "/discovery_product_test"
    );
  } catch {
    return false;
  }
}
export async function decisionCandidates(
  preview = false,
): Promise<Candidate[]> {
  if (preview && !productPreviewAllowed())
    throw Error("Synthetic scenario preview unavailable");
  const managed = await listEntities({
    scope: preview ? "preview" : "public",
    limit: 50,
  });
  const rows: Candidate[] = managed
    .filter(
      (e) =>
        e.identity.type === "model" || e.profile.category === "AI Coding Tools",
    )
    .map((e) => ({
      id: e.slug,
      name: e.profile.name,
      vendor: e.profile.vendor,
      type: e.identity.type,
      version: e.identity.exact_version,
      purpose: e.profile.fit,
      capabilities: e.profile.capabilities,
      limitations: e.profile.limitations,
      demo: e.demo,
      models: e.identity.related_ids.filter((id) =>
        managed.some(
          (other) =>
            other.identity.id === id && other.identity.type === "model",
        ),
      ),
      endpoint: null,
      references: e.observations.map((o) => ({
        url: o.payload.provenance.url,
        publisher: o.payload.provenance.publisher,
        observed_on: o.payload.provenance.observed_on,
        published_on: o.payload.provenance.published_on,
        kind: o.payload.provenance.evidence_type,
        limitations: o.payload.provenance.restrictions,
      })),
      requirements: e.observations
        .filter((o) => o.payload.kind === "capability" && !stale(o.payload))
        .map((o) => {
          const p = o.payload;
          return p.kind === "capability"
            ? {
                key:
                  "requirement_key" in p ? String(p.requirement_key || "") : "",
                support: p.support,
                conditions: p.conditions,
                source: p.provenance.url,
              }
            : {
                key: "",
                support: "not established" as const,
                conditions: "",
                source: "",
              };
        }),
    }));
  if (!preview) {
    for (const p of (await catalog()).filter(
      (p) =>
        !p.demo &&
        p.category === "AI Coding Tools" &&
        !rows.some((r) => r.id === p.slug),
    ))
      rows.push({
        id: p.slug,
        name: p.name,
        vendor: p.vendor,
        type: p.entity_type || "tool",
        version: p.exact_version || null,
        purpose: p.fit,
        capabilities: p.capabilities,
        limitations: p.limitations,
        demo: false,
        models: [],
        endpoint: null,
        references: [
          {
            url: p.url,
            publisher: p.vendor,
            observed_on: p.checked,
            published_on: null,
            kind: "vendor profile reference; not an independent measurement",
            limitations:
              "Legacy dated profile; structured requirement evidence and endpoint/model mappings not established.",
          },
        ],
        requirements: [],
      });
  }
  const contextRows =
    rows.length && process.env.DATABASE_URL
      ? (
          await (
            await import("../db")
          )
            .db()
            .query(
              "SELECT id,kind,record,review FROM data_subjects WHERE record->>'product_slug'=ANY($1::text[]) AND is_demo=$2",
              [rows.map((r) => r.id), preview],
            )
        ).rows
      : [];
  for (const row of rows) {
    row.contexts = contextRows
      .filter(
        (s) =>
          s.record.product_slug === row.id &&
          (preview ||
            (s.review.state === "approved" &&
              s.review.permission === "allowed" &&
              s.review.released_on)),
      )
      .map((s) => ({
        id: s.id,
        kind: s.kind,
        name: s.record.name,
        billing_basis: s.record.billing_basis,
        conditions: s.record.conditions,
        url: s.record.url,
        provider_id: s.record.provider_id,
        model_version_id: s.record.model_version_id,
        provenance: s.record.provenance,
      }));
    row.endpoint = row.contexts.find((c) => c.kind === "endpoint")?.url || null;
  }
  return rows;
}
export function evaluateDecision(
  value: unknown,
  candidates: Candidate[],
  preview = false,
) {
  const input = decisionInputSchema.parse(value);
  const selected = input.candidates.map((id) =>
    candidates.find((c) => c.id === id),
  );
  if (selected.some((c) => !c || (!preview && c.demo)))
    throw Error("Candidate unavailable or not eligible");
  const required = [
    ...input.integrations,
    ...(input.deployment === "either" ? [] : [input.deployment]),
    ...(input.data_handling === "standard" || input.data_handling === "unknown"
      ? []
      : [input.data_handling]),
  ];
  const shortlist = selected.map((c) => {
    const candidate = c!;
    const matrix = required.map((key) => {
      const claims = candidate.requirements.filter((r) => r.key === key);
      const support = new Set(claims.map((r) => r.support));
      return {
        requirement: key,
        status:
          support.has("supported") && support.has("not supported")
            ? "insufficient evidence"
            : support.has("not supported")
              ? "fails"
              : support.has("supported")
                ? "meets under reported conditions"
                : "insufficient evidence",
        evidence: claims,
      };
    });
    const excluded = candidate.type !== "tool";
    const costs = calculateCosts(
      input.costs.find((x) => x.candidate === candidate.id)?.scenario ||
        emptyCosts(input.currency),
    );
    const exceedsBudget =
      costs.total !== null &&
      input.budget !== null &&
      costs.currency === input.currency &&
      costs.total > input.budget;
    const failures = matrix.filter((r) => r.status === "fails");
    const unresolved = matrix.filter(
      (r) => r.status === "insufficient evidence",
    );
    return {
      candidate,
      matrix,
      costs,
      disposition: excluded
        ? "excluded — underlying model is not a packaged coding workflow"
        : failures.length
          ? "excluded by recorded unsupported requirements"
          : exceedsBudget
            ? "outside the supplied budget assumptions"
            : unresolved.length
              ? "needs evidence before a pilot decision"
              : "candidate for a bounded pilot; verify source conditions",
      reasons: [
        ...(excluded
          ? [
              "Models, packaged products, hosting providers and endpoints have distinct access and billing.",
            ]
          : []),
        ...failures.map(
          (r) => "Source reports no support for " + r.requirement,
        ),
        ...unresolved.map((r) => "Insufficient evidence for " + r.requirement),
        ...(exceedsBudget
          ? [
              "Estimated monthly total exceeds the stated budget; this is not a vendor quote.",
            ]
          : []),
      ],
    };
  });
  return {
    format: "savan-decision-v1" as const,
    id: randomUUID(),
    engine_version: "coding-workflow-v1",
    created_at: new Date().toISOString(),
    synthetic: preview,
    input,
    shortlist,
    rationale:
      "No universal winner is selected. Explicit unsupported requirements exclude candidates; missing evidence remains unresolved. Sponsorship, clicks and affiliate relationships are never inputs.",
    unresolved: [
      ...(input.data_handling === "unknown"
        ? ["Specify data-handling requirements before a pilot."]
        : []),
      ...(input.data_handling === "data_residency"
        ? [
            "Record the exact region, subprocessors and configuration in your task; a generic source condition is not confirmation of your jurisdiction requirements.",
          ]
        : []),
      ...shortlist
        .filter((s) => s.costs.currency !== input.currency)
        .map(
          (s) =>
            s.candidate.name +
            ": scenario currency differs from the budget; no exchange-rate conversion or budget assessment is supplied.",
        ),
      ...shortlist.flatMap((s) => s.reasons),
      ...shortlist
        .filter((s) => s.costs.total === null)
        .map(
          (s) =>
            s.candidate.name +
            ": total cost remains unknown until applicable items and assumptions are resolved.",
        ),
    ],
    evaluation_plan: {
      status: "proposed plan — no evaluation has been executed",
      tasks: [
        {
          task: input.task,
          acceptance:
            "Use a representative non-sensitive repository; define expected changes and tests before running a pilot.",
        },
        {
          task: "Fix a bounded failing test",
          acceptance:
            "Tests pass, the root cause is explained and no unrelated behavior changes.",
        },
        {
          task: "Implement a small repository change",
          acceptance:
            "Human review confirms correctness, maintainability and permitted scope.",
        },
        {
          task: "Review failure and permission boundaries",
          acceptance:
            "Classify incorrect output, unsafe actions, unsupported claims, retries and integration failures.",
        },
      ],
      quality_checks: [
        "Human code review",
        "Reproducible repository and dependency versions",
        "Required automated checks",
        "Permissions and data-handling review",
      ],
      failure_categories: [
        "incorrect result",
        "unsafe action",
        "unverified claim",
        "integration failure",
        "excess cost",
        "excess latency",
      ],
      latency_target_ms: input.latency_target_ms,
      monthly_budget: input.budget,
      currency: input.currency,
      cost_target_note:
        "Owner-supplied targets are acceptance assumptions, not measured results.",
    },
    revision_history: [
      {
        at: new Date().toISOString(),
        action: input.previous_digest
          ? "explicit recalculation or revision"
          : "initial decision brief",
        previous_digest: input.previous_digest,
      },
    ],
  };
}
export type DecisionSnapshot = ReturnType<typeof evaluateDecision>;
export type DecisionEnvelope = {
  format: "savan-signed-decision-v1";
  snapshot: DecisionSnapshot;
  signature: string;
};
export function signDecision(snapshot: DecisionSnapshot): DecisionEnvelope {
  if (Buffer.byteLength(JSON.stringify(snapshot)) > 240000)
    throw Error(
      "Brief exceeds safe export size; reduce selected detail or assumptions",
    );
  return {
    format: "savan-signed-decision-v1",
    snapshot,
    signature: createHmac("sha256", secret("TOKEN_SECRET"))
      .update(digest(snapshot))
      .digest("hex"),
  };
}
export function verifyDecision(value: unknown): DecisionEnvelope {
  if (Buffer.byteLength(JSON.stringify(value) || "") > 262144)
    throw Error("Brief exceeds supported size");
  const e = z
    .object({
      format: z.literal("savan-signed-decision-v1"),
      snapshot: z.unknown(),
      signature: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .strict()
    .parse(value);
  const expected = createHmac("sha256", secret("TOKEN_SECRET"))
    .update(digest(e.snapshot))
    .digest("hex");
  if (!equal(e.signature, expected))
    throw Error(
      "Brief cannot be verified in this installation; it may be modified or from another signing key",
    );
  const snapshot = e.snapshot as DecisionSnapshot;
  if (snapshot?.format !== "savan-decision-v1")
    throw Error("Unsupported decision format");
  return e as DecisionEnvelope;
}
export async function buildDecision(input: unknown, preview = false) {
  if (reviewRequested()) throw Error("Protected review is read-only");
  return signDecision(
    evaluateDecision(input, await decisionCandidates(preview), preview),
  );
}
