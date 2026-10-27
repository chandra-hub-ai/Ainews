import Link from "next/link";
import {
  assessments,
  evaluations,
  evidenceTypes,
  researchLeads,
  comparisonReadiness,
} from "@/lib/learning/evidence";
import { Breadcrumbs, TableRegion } from "../../Reader";
import { requireLearningPreview, draftMetadata } from "../Preview";
export function generateMetadata() {
  return draftMetadata(
    "Tool evidence and evaluation",
    "/learn/evaluate",
    "Distinguish evidence types and inspect the requirements for a reproducible comparison. No measurements recorded.",
  );
}
const meanings: Record<string, string> = {
  "vendor-documentation":
    "Describes a vendor’s interface or claims; it is not independent performance evidence.",
  "independent-benchmark":
    "Measures defined tasks under a reviewable method. Independence and reproducibility must be checked.",
  "analyst-research":
    "An attributed assessment using its stated scope and method. A placement or opinion is not automatically a measured benchmark.",
  "news-reporting":
    "Reports events or claims. Reporting a score does not turn the article into a benchmark execution.",
  "savan-evaluation":
    "A Savan-run measurement only when an actual authorized evaluation, artifacts and accountable review exist. None exists here.",
};
const requirements = [
  [
    "Task and dataset",
    "Task, dataset name/version/digest, protocol identifier/version and representative limitations.",
  ],
  [
    "System and date",
    "Tool and model names/versions, actual evaluation date, controlled configuration and environment.",
  ],
  [
    "Quality",
    "Metric, unit, scoring method, score direction and observed value. No inferred overall quality score.",
  ],
  [
    "Latency and throughput",
    "Measurement boundary, statistic, load, cache/warmup policy, milliseconds and throughput with its unit.",
  ],
  [
    "Cost and tokens",
    "Currency/basis, billing evidence, input/output tokens and tokenizer basis where applicable. Unknown cost stays absent.",
  ],
  [
    "Repeated runs",
    "Run count and variability method/description. Reviewed repeated measurements are required for comparison.",
  ],
  [
    "Accountability",
    "Evaluator, organization, conflicts, limitations, reproduction instructions, harness version and artifact references.",
  ],
  [
    "Attribution and review",
    "External-reported or Savan-run origin, supporting assessment, reviewer/date, accessible method and permitted use.",
  ],
];
export default async function Page() {
  await requireLearningPreview();
  const pairs = evaluations
    .flatMap((left, i) =>
      evaluations.slice(i + 1).map((right) => ({
        left,
        right,
        readiness: comparisonReadiness(left, right, assessments),
      })),
    )
    .filter((p) => p.readiness.comparable);
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Learn", href: "/learn" },
          { label: "Tooling and Evidence" },
        ]}
      />
      <h1>Judge evidence before comparing tools</h1>
      <p className="lede">
        Start with the task and inspect what each source supports. No overall
        score combines unrelated evaluations.
      </p>
      <div className="notice">
        <strong>Not independently evaluated</strong>
        <p>
          No external assessments or Savan-run measurements are recorded. This
          preview runs no benchmarks. Existing product profiles use recorded
          vendor references, not independent certifications.
        </p>
      </div>
      <div className="card-links">
        <Link href="/learn/guides/evaluate-tool-evidence">
          Work through a tool decision →
        </Link>
        <Link href="/learn/taxonomy">Shared tool categories →</Link>
        <Link href="/compare">Existing coding comparison →</Link>
      </div>
      <section className="article-section">
        <h2>Five different evidence types</h2>
        <dl>
          {evidenceTypes.map((type) => (
            <div key={type}>
              <dt>{type.replaceAll("-", " ")}</dt>
              <dd>{meanings[type]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="article-section">
        <h2>Attributed assessments</h2>
        {assessments.length ? (
          assessments.map((a) => (
            <article className="reader-card" key={a.id}>
              <h3>{a.title}</h3>
              <p>
                {a.type} · {a.publisher} · {a.author || "Author not supplied"} ·{" "}
                {a.publishedAt}
              </p>
              <p>
                Review: {a.reviewStatus}. Access: {a.access} — {a.accessNotes}.
                Permitted use: {a.usagePermission}.
              </p>
              <p>
                Method:{" "}
                {a.methodology ||
                  "Unavailable; measured comparison is not supported."}
              </p>
              <ul>
                {a.supportedClaims.map((claim) => (
                  <li key={claim}>{claim}</li>
                ))}
              </ul>
              <a href={a.url}>Recorded assessment reference ↗</a>
            </article>
          ))
        ) : (
          <div className="empty">
            No assessment is available to attribute. No endorsement, placement
            or report access is inferred.
          </div>
        )}
        <details>
          <summary>
            Owner-requested research leads, not assessment records
          </summary>
          <p>
            {researchLeads.join(", ")}: names supplied in the brief only. No
            report title, author, date, URL, score, placement, access or reuse
            permission has been verified. Classify each actual item by its
            method rather than treating the publishers as interchangeable
            benchmarking providers. No logos or proprietary charts are used.
          </p>
        </details>
      </section>
      <section className="article-section">
        <h2>Prepare a complete evaluation record</h2>
        <p>
          This is a structured record specification, not a benchmark runner. No
          numerical placeholder is a measurement.
        </p>
        <TableRegion
          id="evaluation-record"
          label="Evaluation record requirements"
        >
          <table>
            <caption>
              Required evidence fields; no fictional performance results
            </caption>
            <thead>
              <tr>
                <th scope="col">Record area</th>
                <th scope="col">Information required</th>
              </tr>
            </thead>
            <tbody>
              {requirements.map(([label, description]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
      </section>
      <section className="article-section">
        <h2>Comparable measured results</h2>
        <p>
          Records must pass review and share task, dataset, metric
          units/methods, controlled configuration/environment, load, timing
          definitions, cost/tokenizer basis and harness. External reported
          results stay separate from Savan-run measurements. A named reviewer
          must still assess relevance to your work.
        </p>
        {!pairs.length ? (
          <div className="empty">
            No comparable reviewed measurements are available. Do not infer
            results from vendor documentation or the coding comparison.
          </div>
        ) : (
          pairs.map(({ left, right }) => (
            <TableRegion
              key={left.id + right.id}
              id={"result-" + left.id + "-" + right.id}
              label="Reviewed comparable measurements"
            >
              <table>
                <caption>
                  {left.origin} · {left.protocol.task} · protocol{" "}
                  {left.protocol.id}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Observed metric</th>
                    <th scope="col">
                      {left.tool} {left.toolVersion} / {left.modelVersion}
                    </th>
                    <th scope="col">
                      {right.tool} {right.toolVersion} / {right.modelVersion}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [
                      "Quality (" + left.protocol.scoreUnit + ")",
                      left.qualityValue,
                      right.qualityValue,
                    ],
                    ["Latency, milliseconds", left.latencyMs, right.latencyMs],
                    [
                      "Throughput (" + left.protocol.throughputUnit + ")",
                      left.throughput,
                      right.throughput,
                    ],
                    [
                      "Cost (" +
                        left.protocol.costCurrency +
                        " / " +
                        left.protocol.costBasis +
                        ")",
                      left.cost ?? "Unavailable",
                      right.cost ?? "Unavailable",
                    ],
                    ["Date", left.evaluatedAt, right.evaluatedAt],
                    ["Runs", left.runs, right.runs],
                    [
                      "Variability",
                      left.variability.description,
                      right.variability.description,
                    ],
                    [
                      "Limitations",
                      left.limitations.join("; "),
                      right.limitations.join("; "),
                    ],
                  ].map(([label, a, b]) => (
                    <tr key={String(label)}>
                      <th scope="row">{label}</th>
                      <td>{a}</td>
                      <td>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableRegion>
          ))
        )}
      </section>
    </>
  );
}
