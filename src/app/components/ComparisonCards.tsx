import Link from "next/link";
import type { Product } from "@/lib/products";
import type { Entity } from "@/lib/data/store";
import { stale } from "@/lib/data/store";
import { eligible } from "@/lib/data/store";
import { observationLabel } from "../DataEvidence";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { comparisonHref, removeComparison } from "@/lib/comparison-journey";
export type ComparisonItem = { profile: Product; entity: Entity | null };
export function EvidenceHelp() {
  return (
    <details className="comparison-help">
      <summary>Understand capabilities and evidence labels</summary>
      <p>
        <strong>Agentic:</strong> a tool can carry out multiple steps toward a
        task; review its permissions and outputs.{" "}
        <strong>Context window:</strong> the amount of input a model can
        consider at once; an unreported limit is not unlimited capacity.
      </p>
      <p>
        <strong>Not evaluated:</strong> this catalog supplies no eligible
        measurement. <strong>Not reported:</strong> the source-backed record
        does not supply that field. <strong>Conflicting evidence:</strong>{" "}
        observations disagree and need review. “Not applicable” is used only
        where a record establishes that distinction.
      </p>
      <p>
        Source review is not an independent performance test. Vendor claims and
        independent measurements remain distinct. Unknown pricing is not free.
      </p>
      {learningPreviewAllowed() && (
        <Link href="/learn/glossary">Explore glossary definitions →</Link>
      )}
    </details>
  );
}
export default function ComparisonCards({
  items,
  slugs = items.map((i) => i.profile.slug),
  path = "/compare",
  type = "all",
  provider = "",
  single = false,
}: {
  items: ComparisonItem[];
  slugs?: string[];
  path?: string;
  type?: string;
  provider?: string;
  single?: boolean;
}) {
  return (
    <div
      className="comparison-cards"
      style={{ "--comparison-count": items.length } as React.CSSProperties}
    >
      {items.map(({ profile: p, entity: e }) => {
        const observations = e?.observations || [];
        const current = observations.filter(
          (o) =>
            !stale(o.payload) &&
            !["withdrawal", "superseded"].includes(o.payload.change) &&
            !observations.some((n) => n.payload.replaces === o.payload.key),
        );
        const prices = current.filter((o) => o.payload.kind === "pricing");
        const evaluations = current.filter(
          (o) => o.payload.kind === "evaluation",
        );
        const complete = evaluations.filter((o) => {
          const m = o.payload;
          return (
            m.kind === "evaluation" &&
            eligible(o.review, false) &&
            m.value !== null &&
            m.applicable_version &&
            m.evaluated_on &&
            m.dataset_version &&
            m.protocol_version &&
            m.configuration &&
            m.scale &&
            m.direction !== "not established"
          );
        });
        const evidenceHref =
          path === "/data-preview"
            ? "/data-preview?entity=" + p.slug + "#evidence-" + p.slug
            : e
              ? "/products/" + p.slug + "#evidence-" + p.slug
              : "/pricing/" + p.slug;
        const detailHref =
          path === "/data-preview"
            ? "/data-preview?entity=" + p.slug
            : "/products/" + p.slug;
        return (
          <article
            key={p.slug}
            className="comparison-card"
            aria-labelledby={"comparison-name-" + p.slug}
          >
            <header className="comparison-card-identity">
              <p className="eyebrow">
                {p.entity_type || e?.identity.type || "tool"} · {p.vendor}
              </p>
              <h2 id={"comparison-name-" + p.slug}>{p.name}</h2>
              <p>
                Exact version:{" "}
                {p.exact_version || e?.identity.exact_version || "Not reported"}
              </p>
              <p>
                {p.demo
                  ? "SYNTHETIC DEMO — not a real offer"
                  : e
                    ? "Reviewed catalog evidence"
                    : "Dated profile-source review"}
              </p>
              <p className="card-meta">
                {e
                  ? `Profile review: ${e.review.state}; display permission: ${e.review.permission}.`
                  : `Source review recorded ${p.checked}; no independent measurement supplied.`}
              </p>
            </header>
            <section>
              <h3>Purpose and workflow</h3>
              <p>{p.fit}</p>
            </section>
            <section>
              <h3>Capabilities and boundaries</h3>
              <p>{p.capabilities}</p>
              <p>
                <strong>Limitations:</strong> {p.limitations}
              </p>
              <p>
                <strong>Integration considerations:</strong>{" "}
                {current
                  .filter(
                    (o) =>
                      o.payload.kind === "capability" &&
                      /integration|deployment|access|api/i.test(
                        o.payload.capability,
                      ),
                  )
                  .map((o) => observationLabel(o.payload))
                  .join("; ") ||
                  "Not reported in the available structured evidence. Check access, permissions and deployment requirements before a pilot."}
              </p>
            </section>
            <section>
              <h3>Pricing basis</h3>
              {prices.length ? (
                <ul>
                  {prices.map((o) => (
                    <li key={o.id}>
                      <p>{observationLabel(o.payload)}</p>
                      <p>{o.payload.conditions}</p>
                      <p>
                        Observed {o.payload.provenance.observed_on}; source
                        published{" "}
                        {o.payload.provenance.published_on || "Not reported"}.
                      </p>
                      <a
                        href={o.payload.provenance.url}
                        rel="noreferrer noopener"
                      >
                        {o.payload.provenance.publisher} ·{" "}
                        {o.payload.provenance.evidence_type}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <p>{p.pricing}</p>
                  <p>
                    No eligible current numerical price is supplied here.
                    Missing pricing is not free.
                  </p>
                </>
              )}
            </section>
            <section>
              <h3>Evaluation evidence</h3>
              {complete.length ? (
                <ul>
                  {complete.map((o) => (
                    <li key={o.id}>
                      <p>{observationLabel(o.payload, true)}</p>
                      <p>{o.payload.conditions}</p>
                      <a
                        href={o.payload.provenance.url}
                        rel="noreferrer noopener"
                      >
                        {o.payload.provenance.evidence_type} · source and
                        methodology reference
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>
                  {evaluations.length
                    ? "Not reported: complete reviewed measurement, version, execution date or protocol evidence is unavailable."
                    : "Not evaluated in this catalog: no eligible measurement record is available."}{" "}
                  No score or ranking is inferred.
                </p>
              )}
            </section>
            <section>
              <h3>Sources and freshness</h3>
              <p>
                {p.demo
                  ? "Synthetic observation date"
                  : "Profile-source review date"}
                : {p.checked}. Not a live check.
              </p>
              {e ? (
                <p>
                  {observations.length} dated evidence records. Review each
                  claim’s source, attribution and reuse restrictions.
                </p>
              ) : (
                <a
                  href={p.demo ? "/demo/sources/" + p.slug : p.url}
                  rel="noreferrer noopener"
                >
                  {p.demo
                    ? "Synthetic source reference"
                    : "Official profile reference"}
                </a>
              )}
              <Link href={evidenceHref}>View evidence and history →</Link>
            </section>
            <footer className="comparison-card-actions">
              <Link href={detailHref}>View details →</Link>
              {!single && (
                <Link
                  href={comparisonHref(removeComparison(slugs, p.slug), {
                    path,
                    type,
                    provider,
                  })}
                  aria-label={"Remove " + p.name + " from comparison"}
                >
                  Remove from comparison
                </Link>
              )}
              {single && (
                <Link
                  href={comparisonHref([p.slug], {
                    type: p.entity_type || "tool",
                    path,
                  })}
                >
                  Compare with another profile →
                </Link>
              )}
            </footer>
          </article>
        );
      })}
    </div>
  );
}
