"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
export default function ReviewForm({
  id,
  version,
  revision,
  checks,
  profileHash,
}: {
  id: string;
  version: number;
  revision: string;
  checks: { key: string; label: string }[];
  profileHash: string;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        const f = new FormData(
          e.currentTarget,
          (e.nativeEvent as SubmitEvent).submitter,
        );
        setBusy(true);
        try {
          const r = await fetch("/api/admin/contributions", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams(
              [...f.entries()].map(([k, v]) => [k, String(v)]),
            ),
          });
          if (!r.ok) {
            setError(await r.text());
            return;
          }
          router.refresh();
        } catch {
          setError(
            "Review could not be saved. Your feedback is retained; retry.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="profile_hash" value={profileHash} />
      <label>
        Contributor-visible feedback
        <textarea name="feedback" maxLength={3000} />
      </label>
      <label>
        Internal moderation note (never shown to contributors)
        <textarea name="internal" maxLength={3000} />
      </label>
      <fieldset>
        <legend>Editorial review checklist — all required for approval</legend>
        {checks.map((c) => (
          <label key={c.key}>
            <input type="checkbox" name="checklist" value={c.key} />
            {c.label}
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button disabled={busy} name="action" value="review">
          Start review
        </button>
        <button disabled={busy} name="action" value="changes">
          Request changes
        </button>
        <button disabled={busy} name="action" value="reject">
          Reject
        </button>
        <button disabled={busy} name="action" value="approve">
          Approve reviewed revision into editorial draft
        </button>
      </div>
      {error && (
        <p ref={ref} tabIndex={-1} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
