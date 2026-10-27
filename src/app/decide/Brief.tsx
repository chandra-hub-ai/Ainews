import type { DecisionEnvelope } from "@/lib/decisions/engine";
import { costUnits } from "@/lib/decisions/costs";
import { TableRegion } from "../components/TableRegion";
export default function Brief({ envelope }: { envelope: DecisionEnvelope }) {
  const s = envelope.snapshot;
  return (
    <article className="decision-brief">
      <h2>Your coding-workflow decision brief</h2>
      {s.synthetic && (
        <aside className="notice">
          <strong>
            SYNTHETIC LOCAL PREVIEW — not real vendor evidence or a completed
            evaluation.
          </strong>
        </aside>
      )}
      <p>{s.input.task}</p>
      <p>
        Prepared {s.created_at} · Logic {s.engine_version} · {s.input.team_size}{" "}
        team members
      </p>
      <p>
        Deployment: {s.input.deployment}; data handling: {s.input.data_handling}
        ; integrations: {s.input.integrations.join(", ")}; monthly budget:{" "}
        {s.input.budget === null
          ? "Unknown"
          : s.input.budget + " " + s.input.currency}
        .
      </p>
      <p>{s.rationale}</p>
      <p>
        The export signature detects changes to this local snapshot. It does not
        certify source accuracy, permission or evaluation results. Keep this
        file private; reopening requires this workspace’s signing key.
      </p>
      <h3>Shortlist and requirement evidence</h3>
      {s.shortlist.map((item) => (
        <section className="reader-section" key={item.candidate.id}>
          <h4>
            {item.candidate.name} · {item.candidate.type}
          </h4>
          <p>{item.candidate.purpose}</p>
          <p>
            <strong>{item.disposition}</strong>
          </p>
          <p>
            Vendor: {item.candidate.vendor}; exact version:{" "}
            {item.candidate.version || "Not reported"}; underlying models:{" "}
            {item.candidate.models.length
              ? "Related identities require separate review"
              : "Not established"}
            ; hosting/API endpoint:{" "}
            {item.candidate.endpoint || "Not established"}. These are distinct
            from a packaged product.
          </p>
          {!!item.candidate.contexts?.length && (
            <details>
              <summary>
                Separate provider, endpoint and subscription context
              </summary>
              <ul>
                {item.candidate.contexts.map((c) => (
                  <li key={c.id}>
                    <strong>
                      {c.kind}: {c.name}
                    </strong>
                    <p>
                      {c.billing_basis} · {c.conditions}
                    </p>
                    {c.provenance && (
                      <p>
                        Evidence: {c.provenance.evidence_type} ·{" "}
                        {c.provenance.publisher} · Observed{" "}
                        {c.provenance.observed_on}; published{" "}
                        {c.provenance.published_on || "Not reported"}.{" "}
                        {c.provenance.restrictions}{" "}
                        <a href={c.provenance.url} rel="noreferrer noopener">
                          Context evidence source
                        </a>
                      </p>
                    )}
                    {c.url && (
                      <a href={c.url} rel="noreferrer noopener">
                        Original context source
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <TableRegion
            id={"requirements-" + s.id + "-" + item.candidate.id}
            label={"Requirements for " + item.candidate.name}
          >
            <table>
              <caption>
                Source-supported conditions, not a compliance certification
              </caption>
              <thead>
                <tr>
                  <th>Requirement</th>
                  <th>Assessment</th>
                  <th>Evidence / conditions</th>
                </tr>
              </thead>
              <tbody>
                {item.matrix.map((row) => (
                  <tr key={row.requirement}>
                    <th scope="row">{row.requirement.replaceAll("_", " ")}</th>
                    <td>{row.status}</td>
                    <td>
                      {row.evidence.length
                        ? row.evidence.map((e, i) => (
                            <p key={i}>
                              {e.support}: {e.conditions} ·{" "}
                              <a href={e.source} rel="noreferrer noopener">
                                Source
                              </a>
                            </p>
                          ))
                        : "No applicable structured evidence supplied."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          <details>
            <summary>Capabilities, limitations and original evidence</summary>
            <p>{item.candidate.capabilities}</p>
            <p>Limitations: {item.candidate.limitations}</p>
            <ul>
              {item.candidate.references.map((r, i) => (
                <li key={i}>
                  <a href={r.url} rel="noreferrer noopener">
                    {r.publisher}
                  </a>{" "}
                  · {r.kind} · Observed {r.observed_on}; source published{" "}
                  {r.published_on || "Not reported"}. {r.limitations}
                </li>
              ))}
            </ul>
          </details>
          <h4>Monthly cost scenario</h4>
          <p>
            {item.costs.kind}. Known subtotal:{" "}
            {item.costs.knownSubtotal.toFixed(2)} {item.costs.currency}; total:{" "}
            {item.costs.total === null
              ? "Unknown — resolve applicability and missing costs"
              : item.costs.total.toFixed(2) + " " + item.costs.currency}
            .
          </p>
          <TableRegion
            id={"costs-" + s.id + "-" + item.candidate.id}
            label={"Cost assumptions for " + item.candidate.name}
          >
            <table>
              <thead>
                <tr>
                  <th>Category / rate unit</th>
                  <th>Calculation</th>
                  <th>Estimate</th>
                </tr>
              </thead>
              <tbody>
                {item.costs.lines.map((l) => (
                  <tr key={l.category}>
                    <th scope="row">
                      {costUnits[l.category].label} /{" "}
                      {costUnits[l.category].unit}
                    </th>
                    <td>
                      {l.calculation}
                      <p>
                        {l.note} · Assumed pricing date:{" "}
                        {l.priced_on || "Not provided"}
                      </p>
                    </td>
                    <td>
                      {l.status === "excluded"
                        ? "Explicitly excluded"
                        : l.amount === null
                          ? "Unknown"
                          : l.amount.toFixed(2) + " " + l.currency}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableRegion>
          <p>
            Rates and quantities are user assumptions, not live prices or
            observed spending. Taxes, annual-plan commitments and unlisted
            conditions require separate review. No mixed-currency conversion is
            performed.
          </p>
        </section>
      ))}
      <h3>Proposed evaluation plan</h3>
      <p>{s.evaluation_plan.status}</p>
      <ol>
        {s.evaluation_plan.tasks.map((t, i) => (
          <li key={i}>
            <strong>{t.task}</strong>
            <p>{t.acceptance}</p>
          </li>
        ))}
      </ol>
      <p>Quality checks: {s.evaluation_plan.quality_checks.join("; ")}.</p>
      <p>
        Failure categories: {s.evaluation_plan.failure_categories.join("; ")}.
      </p>
      <p>
        Latency target:{" "}
        {s.evaluation_plan.latency_target_ms === null
          ? "Not set"
          : s.evaluation_plan.latency_target_ms + " ms"}
        . {s.evaluation_plan.cost_target_note}
      </p>
      <h3>Unresolved questions</h3>
      {s.unresolved.length ? (
        <ul>
          {s.unresolved.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ul>
      ) : (
        <p>
          Verify source conditions, rights and pilot results before adoption. No
          universal winner is implied.
        </p>
      )}
      <h3>Revision history</h3>
      <ul>
        {s.revision_history.map((r, i) => (
          <li key={i}>
            {r.at}: {r.action}
            {r.previous_digest
              ? " · Previous snapshot " + r.previous_digest
              : ""}
          </li>
        ))}
      </ul>
    </article>
  );
}
