"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function Review({
  id,
  initial,
}: {
  id: string;
  initial: {
    permission?: string;
    note?: string;
    actor?: string;
    reviewed_at?: string;
  };
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const values = new FormData(e.currentTarget);
        try {
          const response = await fetch("/api/admin/offline", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "review",
              id,
              permission: values.get("permission"),
              note: values.get("note"),
            }),
          });
          const result = await response.json();
          if (!response.ok) throw Error(result.error);
          router.refresh();
          setMessage(
            "Review recorded. Claims remain unverified; the draft has not been released.",
          );
        } catch (error) {
          setMessage(String(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Editorial review</h3>
      {initial.reviewed_at && (
        <section aria-label="Saved editorial review">
          <p>
            Saved review by {initial.actor} · {initial.reviewed_at}
          </p>
          <p>
            Display permission:{" "}
            {initial.permission === "unknown"
              ? "Unresolved"
              : initial.permission}
          </p>
          <p>{initial.note}</p>
        </section>
      )}
      <p>
        This records your review and usage decision. It does not verify claims
        or publish.
      </p>
      <label>
        Display permission
        <select
          name="permission"
          defaultValue={initial.permission || "unknown"}
          disabled={busy}
        >
          <option value="unknown">Unresolved</option>
          <option value="allowed">Allowed — evidence reviewed</option>
          <option value="restricted">Restricted</option>
        </select>
      </label>
      <label>
        Review rationale
        <textarea
          name="note"
          defaultValue={initial.note || ""}
          required
          minLength={20}
          maxLength={1500}
          disabled={busy}
        />
      </label>
      <button disabled={busy}>Record private review</button>
      <p role="status">{message}</p>
    </form>
  );
}
