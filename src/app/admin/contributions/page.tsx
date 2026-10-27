import { profileReviewHash } from "@/lib/contributions/workflow";
import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import { contributorAccessEnabled } from "@/lib/contributions/policy";
import { reviewerChecklist } from "@/lib/contributions/schema";
import ReviewForm from "./ReviewForm";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Contributor editorial review",
  robots: { index: false, follow: false },
};
const descriptions = [
  "Relevance and practical usefulness",
  "Original contribution rather than copied or promotional material",
  "Sources support factual statements",
  "No unsupported benchmark, pricing or superiority claims",
  "Affiliations, sponsorships and conflicts disclosed",
  "Links are relevant, safe and not excessive promotion",
  "No inappropriate personal or confidential information",
  "Attribution, reuse permissions and rights reviewed",
  "AI-assistance disclosure is honest; no misleading filler",
  "Author profile and byline reviewed; no unsupported credential claims",
];
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page prose">
        <h1>Editor sign-in required</h1>
        <Link href="/admin">Sign in to the editorial desk</Link>
      </div>
    );
  }
  if (!contributorAccessEnabled())
    return (
      <div className="page prose">
        <h1>Contributor program is closed</h1>
        <p>
          Contributor access and collection are disabled in this workspace. Use
          the separate disposable fixture to exercise review. No actual
          submissions are accepted.
        </p>
        <Link href="/admin">Editorial desk</Link>
      </div>
    );
  const rows = (
    await db().query(
      "SELECT s.*,c.slug,c.display_name,c.bio,c.affiliation,c.links,c.is_demo,r.document AS review_document,r.version AS review_version FROM contributor_submissions s JOIN contributors c ON c.id=s.contributor_id LEFT JOIN contribution_revisions r ON r.id=s.current_revision_id ORDER BY s.updated_at DESC LIMIT 100",
    )
  ).rows;
  const requests = (
    await db().query(
      "SELECT * FROM contribution_requests ORDER BY created_at DESC LIMIT 50",
    )
  ).rows;
  const counts = (
    await db().query(
      "SELECT state,count(*)::int AS count FROM contributor_submissions GROUP BY state",
    )
  ).rows;
  const readership = (
    await db().query(
      "SELECT sum(m.count) FILTER(WHERE m.event='page_view') AS views,sum(m.count) FILTER(WHERE m.event='engaged') AS engagements FROM metrics m JOIN content c ON m.path='/releases/'||c.slug WHERE c.contributor_submission_id IS NOT NULL AND c.status='published' AND c.is_demo=false AND m.traffic_class='observed'",
    )
  ).rows[0];
  return (
    <div className="page prose">
      <p>
        <Link href="/admin">← Editorial desk</Link>
      </p>
      <h1>Contributor review queue</h1>
      <p>
        Non-demo published contribution readership:{" "}
        {readership.views === null
          ? "No observed page-view events"
          : readership.views + " page-view events"}
        ;{" "}
        {readership.engagements === null
          ? "no observed engagement events"
          : readership.engagements + " engagement events"}
        . These are events, not unique people. No new analytics collector is
        enabled.
      </p>
      <p>
        Approval is bound to one immutable revision. It creates or updates an
        unpublished record in the existing editorial pipeline. Final
        verification and publication remain separate and disabled.
      </p>
      <p>
        Observed workflow totals:{" "}
        {counts
          .map((r) => r.state.replaceAll("_", " ") + ": " + r.count)
          .join(" · ") || "No submissions"}
        . No reputation or readership rankings are inferred.
      </p>
      {rows.length ? (
        rows.map((r) => (
          <section className="panel" key={r.id}>
            <p>
              {r.is_demo ? "SYNTHETIC FIXTURE · " : ""}
              {r.state.replaceAll("_", " ")} · record version {r.version} ·
              submitted version {r.review_version || "none"}
            </p>
            <h2>
              {r.review_document?.title ||
                r.document.title ||
                "Untitled private draft"}
            </h2>
            <p>
              Attribution profile: {r.display_name}. Biography:{" "}
              {r.bio || "Not supplied"}. Affiliation (self-reported):{" "}
              {r.affiliation || "None supplied"}.
            </p>
            <p>Profile links (not fetched): {r.links.join(" · ") || "None"}</p>
            {r.review_document ? (
              <>
                <p className="lede">{r.review_document.summary}</p>
                <div className="contribution-body">
                  {r.review_document.body}
                </div>
                <details>
                  <summary>References, disclosures and declarations</summary>
                  <dl>
                    {Object.entries(r.review_document)
                      .filter(
                        ([key]) => !["title", "summary", "body"].includes(key),
                      )
                      .map(([key, value]) => (
                        <div key={key}>
                          <dt>{key.replaceAll("_", " ")}</dt>
                          <dd className="contribution-body">
                            {Array.isArray(value)
                              ? value.join("\n")
                              : String(value)}
                          </dd>
                        </div>
                      ))}
                  </dl>
                </details>

                {["submitted", "in_review"].includes(r.state) && (
                  <ReviewForm
                    key={r.version}
                    id={r.id}
                    version={r.version}
                    revision={r.current_revision_id}
                    profileHash={profileReviewHash(
                      r,
                      r.review_document.attribution_name,
                    )}
                    checks={reviewerChecklist.map((key, i) => ({
                      key,
                      label: descriptions[i],
                    }))}
                  />
                )}
              </>
            ) : (
              <p>
                No submitted immutable revision; this private draft is not ready
                for editorial approval.
              </p>
            )}
            <details>
              <summary>Decision history and internal notes</summary>
              <DecisionHistory id={r.id} />
            </details>
          </section>
        ))
      ) : (
        <p>No submissions in this fixture.</p>
      )}
      <h2>Reports, corrections and withdrawal requests</h2>
      {requests.map((r) => (
        <section key={r.id} className="panel">
          <h3>
            {r.kind} · {r.state}
          </h3>
          <p>{r.message}</p>
          <p>Recorded response: {r.response || "None"}</p>
          {r.state === "open" && (
            <form action="/api/admin/contributions" method="post">
              <input type="hidden" name="action" value="close_request" />
              <input type="hidden" name="id" value={r.id} />
              <label>
                Contributor-visible resolution
                <textarea
                  name="feedback"
                  required
                  minLength={10}
                  maxLength={2000}
                />
              </label>
              <button>Record resolution</button>
            </form>
          )}
        </section>
      ))}
    </div>
  );
}
async function DecisionHistory({ id }: { id: string }) {
  const rows = (
    await db().query(
      "SELECT decision,public_feedback,internal_note,created_at FROM contribution_decisions WHERE submission_id=$1 ORDER BY created_at DESC",
      [id],
    )
  ).rows;
  return (
    <>
      {rows.map((r, i) => (
        <div key={i}>
          <p>
            {r.decision} · {new Date(r.created_at).toISOString()}
          </p>
          <p>Contributor feedback: {r.public_feedback || "None"}</p>
          <p>Internal: {r.internal_note || "None"}</p>
        </div>
      ))}
    </>
  );
}
