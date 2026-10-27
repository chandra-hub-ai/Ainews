import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import Editor from "../business/Editor";
import Controls from "./Controls";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Local review signals",
  robots: { index: false, follow: false },
};
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <Link href="/admin">Editor sign-in required</Link>
      </div>
    );
  }
  const rows = (
    await db().query(
      "SELECT t.*,e.kind,e.entity_ids,e.evidence,e.reported_on,e.observed_at,e.reasons,e.is_demo FROM editorial_change_tasks t JOIN decision_change_events e ON e.id=t.change_id ORDER BY t.created_at DESC LIMIT 50",
    )
  ).rows;
  return (
    <div className="page prose">
      <h1>Observation-to-editorial review</h1>
      <p>
        Local normalized changes create draft review tasks. Explicit event
        identities group reports without discarding source evidence. No source
        fetching, global coverage, publication or outbound alerts are implied.
        Private reader brief contents are not displayed here.
      </p>
      <details>
        <summary>
          Link an existing article to affected entity identities
        </summary>
        <p>
          Use the article UUID and exact catalog slugs from editorial data. This
          associates evidence for future review tasks; it does not approve
          claims or publish content. Synthetic and genuine records cannot be
          mixed.
        </p>
        <Editor
          action="evidence_link"
          initial={{
            content_id: "",
            entity_ids: [],
            rationale:
              "Describe why this article depends on these exact entities.",
          }}
        />
      </details>
      {rows.length ? (
        rows.map((r) => (
          <section key={r.id}>
            <h2>
              {r.kind} · {r.state}
              {r.is_demo ? " · SYNTHETIC" : ""}
            </h2>
            <p>
              Source reported {r.reported_on || "Not known"}; observed{" "}
              {r.observed_at.toISOString()}.{" "}
              {r.triaged_at
                ? "Observation-to-triage " +
                  Math.max(
                    0,
                    r.triaged_at.getTime() - r.observed_at.getTime(),
                  ) +
                  " ms"
                : "Not triaged"}
              .{" "}
              {r.reviewed_at
                ? "Reviewed " + r.reviewed_at.toISOString()
                : "Not reviewed"}
              .
            </p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {JSON.stringify(
                {
                  entities: r.entity_ids,
                  evidence: r.evidence,
                  reasons: r.reasons,
                  draft: r.draft_fields,
                },
                null,
                2,
              )}
            </pre>
            {r.state !== "reviewed" && <Controls id={r.id} />}
          </section>
        ))
      ) : (
        <p>
          No local review signals recorded. Not checked does not mean no source
          changes.
        </p>
      )}
      <Link href="/admin/data">Review entity evidence and permissions →</Link>
      {" · "}
      <Link href="/admin/sources">Source ownership and health →</Link>
    </div>
  );
}
