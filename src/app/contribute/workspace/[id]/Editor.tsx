"use client";
import { useEffect, useRef, useState } from "react";
import type { ContributionDocument } from "@/lib/contributions/schema";
type RecordState = {
  id: string | null;
  version: number | null;
  state: string;
  document: ContributionDocument;
};
const fields = [
  ["title", "Title", 180],
  ["summary", "Short summary", 600],
  ["body", "Article body (plain text)", 30000],
  ["audience", "Intended audience", 300],
  ["attribution_name", "Preferred public byline name", 100],
  ["affiliations", "Relevant affiliations", 1000],
  [
    "conflicts",
    "Sponsorships, affiliate interests and other conflicts (write None if none)",
    1500,
  ],
  ["ai_disclosure", "AI assistance disclosure (write None if none)", 1000],
  ["previous_url", "Original publication URL, if previously published", 2048],
] as const;
export default function Editor({
  initial,
  topics,
  kinds,
  enabled,
}: {
  initial: RecordState;
  topics: string[];
  kinds: string[];
  enabled: boolean;
}) {
  const [record, setRecord] = useState(initial),
    [preview, setPreview] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  const d = record.document;
  function update(key: string, value: unknown) {
    setRecord((r) => ({ ...r, document: { ...r.document, [key]: value } }));
    setMessage("Unsaved changes.");
  }
  async function act(action: "save" | "submit" | "withdraw") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/contributor/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          id: record.id,
          version: record.version,
          document: {
            ...d,
            references: d.references.map((s) => s.trim()).filter(Boolean),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Action blocked; your text is retained.");
        return;
      }
      setRecord(result);
      setMessage(
        action === "save"
          ? "Draft saved."
          : action === "submit"
            ? "Revision submitted for editorial review."
            : "Work withdrawn from review.",
      );
      if (!record.id)
        window.location.assign("/contribute/workspace/" + result.id);
    } catch {
      setError(
        "Unable to save. Your text is retained here; retry before leaving.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p role="status">
        State: {record.state.replaceAll("_", " ")} · version{" "}
        {record.version || "new"}. {message}
      </p>
      {error && (
        <div className="notice" role="alert" tabIndex={-1} ref={alert}>
          {error}
          {record.id && (
            <p>
              <a
                href={"/contribute/workspace/" + record.id}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open the saved version in another tab
              </a>{" "}
              · Copy unsaved text before comparing revisions.
            </p>
          )}
        </div>
      )}
      <p>
        Saving changes to submitted or approved work returns it to draft and
        invalidates that approval. Published work instead requires a correction
        or withdrawal request.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act("save");
        }}
      >
        <fieldset disabled={!enabled || busy}>
          <legend>Submission content</legend>
          {fields.map(([key, label, max]) => (
            <label key={key} htmlFor={"contribution-" + key}>
              {label}
              <textarea
                id={"contribution-" + key}
                name={key}
                value={String(d[key])}
                maxLength={max}
                rows={key === "body" ? 16 : 3}
                onChange={(e) => update(key, e.target.value)}
              />
            </label>
          ))}
          <label htmlFor="contribution-topic">
            Topic
            <select
              id="contribution-topic"
              value={d.topic}
              onChange={(e) => update("topic", e.target.value)}
            >
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label htmlFor="contribution-kind">
            Content type
            <select
              id="contribution-kind"
              value={d.kind}
              onChange={(e) => update("kind", e.target.value)}
            >
              {kinds.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label htmlFor="contribution-references">
            Public HTTPS references (one per line, maximum eight)
            <textarea
              id="contribution-references"
              value={d.references.join("\n")}
              onChange={(e) => update("references", e.target.value.split("\n"))}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={d.is_sponsored}
              onChange={(e) => update("is_sponsored", e.target.checked)}
            />
            This submission is sponsored or commercially commissioned. Explain
            the relationship in commercial interests.
          </label>
          <label>
            <input
              type="checkbox"
              checked={d.rights}
              onChange={(e) => update("rights", e.target.checked)}
            />
            I declare this is my original work or I have sufficient submission
            rights. This declaration is not proof of ownership.
          </label>
          <label>
            <input
              type="checkbox"
              checked={d.terms_accepted}
              onChange={(e) => update("terms_accepted", e.target.checked)}
            />
            I acknowledge draft terms {d.terms_version}. Synthetic local
            acceptance only; the real contributor terms and publication license
            are pending owner approval.
          </label>
          <button type="submit">
            {record.id && record.state !== "draft"
              ? "Save as revised draft"
              : "Save draft"}
          </button>
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            aria-expanded={preview}
            aria-controls="contribution-preview"
          >
            {preview ? "Hide preview" : "Preview text"}
          </button>
          <button
            type="button"
            disabled={!record.id}
            onClick={() => void act("submit")}
          >
            Submit revision for review
          </button>
          <button
            type="button"
            disabled={!record.id || record.state === "withdrawn"}
            onClick={() => void act("withdraw")}
          >
            Withdraw from review
          </button>
        </fieldset>
      </form>
      {preview && (
        <section id="contribution-preview" className="panel">
          <h2>Private text preview</h2>
          <h3>{d.title || "Untitled draft"}</h3>
          <p>{d.summary}</p>
          <div className="contribution-body">{d.body}</div>
          <p>References (text only): {d.references.join("\n")}</p>
        </section>
      )}
      {record.id && <RequestForm id={record.id} enabled={enabled} />}
    </>
  );
}
function RequestForm({ id, enabled }: { id: string; enabled: boolean }) {
  const [message, setMessage] = useState("");
  return (
    <details>
      <summary>
        Report a problem, request a correction or request withdrawal of
        published work
      </summary>
      <p>
        Requests go to an editor. They do not immediately change or delete
        published material.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            const r = await fetch("/api/contributor/documents", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "request",
                id,
                kind: f.get("kind"),
                message: f.get("message"),
              }),
            });
            const data = await r.json();
            setMessage(r.ok ? "Request recorded for an editor." : data.error);
          } catch {
            setMessage("Request failed; your text is retained.");
          }
        }}
      >
        <label>
          Request type
          <select name="kind">
            <option value="correction">Correction</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="report">Report</option>
          </select>
        </label>
        <label>
          Details
          <textarea name="message" required minLength={10} maxLength={2000} />
        </label>
        <button disabled={!enabled}>Record editorial request</button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
