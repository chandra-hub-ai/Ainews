import Link from "next/link";
import { admin } from "@/lib/security";
import { db, configured } from "@/lib/db";
import SignOut from "./SignOut";
import { prioritize } from "@/lib/priority";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Editorial desk",
  robots: { index: false, follow: false },
};
export default async function Page() {
  let authenticated = false;
  try {
    await admin();
    authenticated = true;
  } catch {}
  if (!authenticated)
    return (
      <div className="page prose">
        <div className="eyebrow">SAVAN LLC / RESTRICTED</div>
        <h1>Editorial desk</h1>
        <Link href="/admin/data">Data &amp; Comparisons review →</Link>
        <p>
          Use your named editor account, password and authenticator code. HTTPS
          is required in production.
        </p>
        <form action="/api/admin/session" method="post">
          <label>
            Username
            <input name="username" required autoComplete="username" />
          </label>
          <label>
            Admin password
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </label>
          <label>
            Authenticator code
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              autoComplete="one-time-code"
            />
          </label>
          <button>Sign in</button>
        </form>
      </div>
    );
  if (!configured())
    return <div className="page">Database not configured.</div>;
  const [subs, events, queue, runs] = await Promise.all([
    db().query(
      "SELECT status,count(*)::int AS count FROM subscribers WHERE is_demo=false GROUP BY status",
    ),
    db().query(
      "SELECT event,path,sum(count)::int AS count FROM metrics WHERE traffic_class='observed' GROUP BY event,path ORDER BY sum(count) DESC LIMIT 30",
    ),
    db().query(
      "SELECT c.*,e.flags,e.claims,s.importance FROM content c LEFT JOIN content_evidence e ON e.content_id=c.id LEFT JOIN sources s ON s.id=c.source_id ORDER BY c.id",
    ),
    db().query(
      "SELECT * FROM ingestion_runs ORDER BY created_at DESC LIMIT 10",
    ),
  ]);
  const active = subs.rows.find((r) => r.status === "active")?.count || 0;
  return (
    <div className="page">
      <div className="eyebrow">OPERATIONS / OBSERVED DATA</div>
      <h1>The editorial desk.</h1>
      <SignOut />
      <p>
        <a href="/admin/demo">Local demo subscriber list & workflow guide ↗</a>
      </p>
      <a className="button" href="/admin/operations">
        Campaigns, catalog & operations ↗
      </a>
      <div className="metrics">
        {[
          ["Active subscribers", active],
          [
            "Pending confirmation",
            subs.rows.find((r) => r.status === "pending")?.count || 0,
          ],
          ["Content records", queue.rowCount],
          ["Revenue", "Not connected"],
        ].map(([name, value]) => (
          <div className="panel" key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="notice">
        Acquisition, retention cohorts and the financial evidence ledger are
        available in Operations. Aggregate page views and browser sessions are
        not unique people. No inferred financial amounts are presented as
        observations. Email delivery:{" "}
        {process.env.EMAIL_ENABLED === "true" ? "enabled" : "disabled"}.
      </div>
      <h2>Content performance</h2>
      {events.rows.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Path</th>
                <th>Observed count</th>
              </tr>
            </thead>
            <tbody>
              {events.rows.map((e, i) => (
                <tr key={i}>
                  <td>{e.event}</td>
                  <td>{e.path}</td>
                  <td>{e.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No observed events yet.</p>
      )}
      <p>
        <a href="/admin/offline">Offline content pipeline →</a>
        {" · "}
        <a href="/admin/preview/home">Genuine draft preview →</a>
        {" · "}
        <a href="/admin/business">Business owner review →</a>
        {" · "}
        <a href="/admin/review-signals">Review signals →</a>
        {" · "}
        <a href="/admin/data">Data &amp; Comparisons review →</a>
        {" · "}
        <a href="/admin/contributions">Contributor editorial review →</a>
      </p>
      <h2>Editorial queue</h2>
      <p>
        Read each original source, complete analysis, save, explicitly verify,
        then publish. Rollbacks restore an earlier revision as a draft.
      </p>
      <p>
        Drafts and verified items appear first, followed by published history.
        Editorial priority is recalculated on each visit. It does not establish
        truth or authorize publication.
      </p>
      <a href="/admin/sources">Source coverage and monitoring health ↗</a>
      {prioritize(queue.rows).map((r) => (
        <div className="panel" key={r.id}>
          <span className="tag">
            {r.is_demo ? "DEMO · " : ""}
            {r.status} · revision {r.version}
          </span>
          <h3>{r.title}</h3>
          <a
            href={
              r.contributor_submission_id
                ? "/admin/contributions"
                : r.is_demo
                  ? "/demo/sources/" + r.slug
                  : r.source_url
            }
            rel="noopener noreferrer"
            target="_blank"
          >
            {r.contributor_submission_id
              ? "Review contributed revision ↗"
              : r.is_demo
                ? "Review fictional demo source ↗"
                : "Review original source ↗"}
          </a>
          <details>
            <summary>Source excerpt (untrusted)</summary>
            <p>{r.source_excerpt}</p>
          </details>
          {r.flags?.length > 0 && (
            <div className="notice">Quality flags: {r.flags.join(" · ")}</div>
          )}
          <details>
            <summary>Editorial priority: {r.priority.score} — reasons</summary>
            {r.priority.parts.map((part: any) => (
              <p key={part.label}>
                {part.label}: {part.points} — {part.reason}
              </p>
            ))}
          </details>
          {r.claims?.length > 0 && (
            <details>
              <summary>
                Generated evidence claims (requires human review)
              </summary>
              <pre style={{ whiteSpace: "pre-wrap" }}>
                {JSON.stringify(r.claims, null, 2)}
              </pre>
            </details>
          )}
          <form action="/api/admin/content" method="post">
            <input name="id" value={r.id} type="hidden" />
            <input name="version" value={r.version} type="hidden" />
            {[
              "title",
              "vendor",
              "summary",
              "implications",
              "alternatives",
              "key_changes",
            ].map((k) => (
              <label key={k}>
                {k.replaceAll("_", " ")}
                <textarea
                  name={k}
                  defaultValue={r[k]}
                  readOnly={Boolean(r.contributor_submission_id)}
                />
              </label>
            ))}
            <label>
              {r.contributor_submission_id
                ? "Editorial handoff date"
                : "Announcement date"}
              <input
                type="date"
                name="announced_at"
                readOnly={Boolean(r.contributor_submission_id)}
                defaultValue={
                  r.announced_at
                    ? new Date(r.announced_at).toISOString().slice(0, 10)
                    : ""
                }
              />
            </label>
            <button name="action" value="generate" disabled>
              Draft generation moved to offline worker
            </button>
            <button
              name="action"
              value="save"
              disabled={Boolean(r.contributor_submission_id)}
            >
              Save draft
            </button>
            <label>
              <input type="checkbox" name="checked" />I reviewed the source,
              date, claims and conflicts, and added original value.
            </label>
            <div className="actions">
              <button name="action" value="verify">
                Verify
              </button>
              <button
                name="action"
                value="publish"
                disabled={process.env.PUBLICATION_ENABLED !== "true"}
              >
                Publish verified version
              </button>
              <button name="action" value="rollback">
                Rollback to draft
              </button>
            </div>
          </form>
        </div>
      ))}
      <h2>Ingestion health</h2>
      {runs.rows.length ? (
        runs.rows.map((r) => (
          <p key={r.id}>
            {r.source_id}: {r.status} — {r.detail}
          </p>
        ))
      ) : (
        <p>
          No ingestion runs recorded. Source enablement requires a documented
          permission review.
        </p>
      )}
      <h2>Monetization</h2>
      <p>
        Manage actual program approvals, disclosures, verification dates and
        campaign reviews in Operations. Only approved, active and freshly
        verified partner links can redirect.
      </p>
    </div>
  );
}
