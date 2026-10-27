import Link from "next/link";
import { stale, eligible, type Entity } from "@/lib/data/store";
import type { Observation } from "@/lib/data/schema";
export function observationLabel(o: Observation, measurementAllowed = false) {
  if (o.kind === "pricing")
    return `${o.component}: ${o.value_state === "known" ? `${o.amount} ${o.currency}` : o.value_state} / ${o.unit} · Plan ${o.plan ?? "not established"} · Provider ${o.provider ?? "not established"} · Region ${o.region ?? "not established"} · Effective ${o.effective_on ?? "not established"}`;
  if (o.kind === "capability")
    return `${o.limitation ? "Limitation" : "Capability"} — ${o.capability}: ${o.support}`;
  if (
    o.kind === "evaluation" &&
    (!measurementAllowed ||
      !o.scale ||
      !o.applicable_version ||
      !o.evaluated_on ||
      !o.dataset_version ||
      !o.protocol_version ||
      !o.configuration ||
      o.direction === "not established")
  )
    return `${o.task}: numerical measurement not displayed — complete eligible scale, version, date and protocol evidence is required. Evaluator: ${o.evaluator}. Limitations: ${o.limitations}`;
  if (o.kind === "evaluation")
    return `${o.task}: ${o.value ?? "not established"} ${o.unit} (${o.direction}); version ${o.applicable_version ?? "not established"}; dataset ${o.dataset_version ?? "not established"}; protocol ${o.protocol_version ?? "not established"}; scale ${o.scale ?? "not established"}; configuration ${o.configuration ?? "not established"}; evaluated ${o.evaluated_on ?? "not established"}; runs ${o.runs ?? "not established"}; variability ${o.variability ?? "not established"}; evaluator ${o.evaluator}; limitations: ${o.limitations}`;
  return "Profile claims and workflow evidence";
}
export default function DataEvidence({ entity }: { entity: Entity }) {
  return (
    <section id={"evidence-" + entity.slug} className="article-section">
      <h2>Evidence and change history</h2>
      <p>
        Observations are dated records, not live quotes. Import time is not a
        source publication or evaluation date. Unknown prices are not free.
        Coverage is limited.
      </p>
      {entity.observations.length === 0 && <p>No eligible observations.</p>}
      <ol>
        {entity.observations.map(({ id, payload: o, review }) => (
          <li key={id}>
            <h3>
              {o.change}: {observationLabel(o, eligible(review, entity.demo))}
            </h3>
            <p>
              Conditions: {o.conditions} · Applicable version:{" "}
              {o.applicable_version ?? "Not established"}
            </p>
            <p>
              {entity.observations.some((n) => n.payload.replaces === o.key)
                ? "A later observation supersedes or corrects this record. "
                : ""}
              {o.change_note}
              {o.replaces ? ` · Replaces ${o.replaces}` : ""}
            </p>
            <p>
              {review.state} / {review.permission} ·{" "}
              {stale(o)
                ? "Stale observation"
                : "Within observation freshness window"}{" "}
              · Observed {o.provenance.observed_on} · Source published{" "}
              {o.provenance.published_on ?? "Not established"}
            </p>
            <p>
              {o.provenance.evidence_type} — {o.provenance.publisher}:{" "}
              <a href={o.provenance.url} rel="noreferrer noopener">
                Source reference
              </a>
            </p>
            <blockquote>{o.provenance.excerpt}</blockquote>
            <p>
              Attribution: {o.provenance.attribution} · Reuse restrictions:{" "}
              {o.provenance.restrictions}
            </p>
          </li>
        ))}
      </ol>
      <Link
        href={
          "/topics/" +
          entity.profile.category.toLowerCase().replaceAll(" ", "-")
        }
      >
        Related reviewed developments →
      </Link>
      {" · "}
      <Link href="/learn">Learning paths and glossary →</Link>
    </section>
  );
}
