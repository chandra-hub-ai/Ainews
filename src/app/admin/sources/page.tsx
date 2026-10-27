import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import { sourceHealth } from "@/lib/sources";
import { topics } from "@/lib/catalog";
import { approvedFeed } from "@/lib/ingestion";
const allowlistState = (url: string) => {
  try {
    approvedFeed(url);
    return "Exact URL allowlisted (permission and enablement still required)";
  } catch {
    return "URL not allowlisted; fetching blocked";
  }
};
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Source registry and monitoring",
  robots: { index: false, follow: false },
};
const show = (v: unknown) =>
  v ? new Date(v as string).toISOString() : "Not recorded";
export default async function Page() {
  try {
    await admin();
  } catch {
    return <Link href="/admin">Sign in to review sources</Link>;
  }
  const sources = (await db().query("SELECT * FROM sources ORDER BY id")).rows;
  const runs = (
    await db().query(
      "SELECT source_id,status,detail,created_at FROM ingestion_runs ORDER BY created_at DESC LIMIT 30",
    )
  ).rows;
  const initial = {
    id: "",
    name: "",
    url: "",
    source_type: "rss",
    topics: [],
    importance: 2,
    polling_minutes: 60,
    permission_note: "",
    permission_reviewer: "",
    permission_reviewed_at: null,
    access_limitations: "",
  };
  return (
    <div className="page">
      <h1>Source coverage & monitoring</h1>
      <Link href="/admin/operations">Return to operations</Link>
      <p>
        Registry configuration never fetches. Saving disables the source. Global
        ingestion is{" "}
        {process.env.INGEST_ENABLED === "true" ? "enabled" : "disabled"}; no
        registry setting grants access permission or expands the exact code
        allowlist. Live enablement is deliberately unavailable in this local
        configuration UI.
      </p>
      {[...sources, initial].map((s) => (
        <details className="panel" key={s.id || "new"}>
          <summary>
            {s.name || s.id || "Add disabled source"}{" "}
            {s.id ? "— " + sourceHealth(s) : ""}
          </summary>
          {s.id && <p>{allowlistState(s.url)}</p>}
          {s.id && (
            <p>
              Coverage: {s.topics.join(", ") || "Not specified"}; importance{" "}
              {s.importance}/5; interval {s.polling_minutes} minutes; failures{" "}
              {s.consecutive_failures}. Last attempted {show(s.last_attempt_at)}
              ; successful {show(s.last_success_at)}; next eligible{" "}
              {show(s.next_check_at)}. Conditional metadata:{" "}
              {s.etag ? "ETag recorded" : "No ETag"};{" "}
              {s.last_modified ? "Last-Modified recorded" : "No Last-Modified"}.
            </p>
          )}
          <form action="/api/admin/operations" method="post">
            <input type="hidden" name="action" value="source" />
            {[
              ["source_id", s.id],
              ["name", s.name],
              ["url", s.url],
              ["permission_reviewer", s.permission_reviewer],
              ["owner_role", s.owner_role || ""],
              [
                "permission_reviewed_at",
                s.permission_reviewed_at
                  ? show(s.permission_reviewed_at).slice(0, 10)
                  : "",
              ],
            ].map(([key, value]) => (
              <label key={key}>
                {key}
                <input
                  name={key}
                  defaultValue={value}
                  required={["source_id", "name", "url"].includes(key)}
                  readOnly={key === "source_id" && !!s.id}
                  type={
                    key === "permission_reviewed_at"
                      ? "date"
                      : key === "url"
                        ? "url"
                        : "text"
                  }
                />
              </label>
            ))}
            <label>
              Allowed collection method
              <select
                name="collection_method"
                defaultValue={s.collection_method || "unassigned"}
              >
                <option value="unassigned">Unassigned</option>
                <option value="manual">Manual local records</option>
                <option value="rss">RSS — still gated</option>
                <option value="atom">Atom — still gated</option>
              </select>
            </label>
            <label>
              Source type
              <select name="source_type" defaultValue={s.source_type}>
                <option>rss</option>
                <option>atom</option>
              </select>
            </label>
            <fieldset>
              <legend>Covered topics</legend>
              {topics.map((t) => (
                <label key={t}>
                  <input
                    name="topics"
                    type="checkbox"
                    value={t}
                    defaultChecked={s.topics.includes(t)}
                  />
                  {t}
                </label>
              ))}
            </fieldset>
            <label>
              Editorial importance
              <input
                name="importance"
                type="number"
                min={1}
                max={5}
                defaultValue={s.importance}
                required
              />
            </label>
            <label>
              Polling interval (minutes)
              <input
                name="polling_minutes"
                type="number"
                min={15}
                max={10080}
                defaultValue={s.polling_minutes}
                required
              />
            </label>
            <label>
              Permission evidence
              <textarea
                name="permission_note"
                defaultValue={s.permission_note}
              />
            </label>
            <label>
              Access and reuse limitations
              <textarea
                name="access_limitations"
                defaultValue={s.access_limitations}
              />
            </label>
            <button>Save configuration and disable source</button>
          </form>
        </details>
      ))}
      <h2>Recent bounded runs</h2>
      {runs.map((r, i) => (
        <p key={i}>
          {r.source_id} — {r.status} — {r.detail} — {show(r.created_at)}
        </p>
      ))}
    </div>
  );
}
