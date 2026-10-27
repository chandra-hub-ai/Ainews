"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
async function send(body: unknown) {
  const r = await fetch("/api/admin/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export function ImportForm() {
  const [value, setValue] = useState("[]"),
    [result, setResult] = useState<{ id: string; preview: unknown[] } | null>(
      null,
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <section>
      <h2>Manual entry or bounded local JSON import</h2>
      <p>
        Paste an array of 1–20 entries, maximum 256 KiB. No URLs are fetched.
        Preview before applying. Imports remain pending; approval does not
        publish.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            setResult(
              await send({ action: "preview", records: JSON.parse(value) }),
            );
            setMessage(
              "Preview saved. Review additions, changes and rejected records below.",
            );
          } catch (e) {
            setMessage(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="data-json">
          Entry JSON
          <textarea
            id="data-json"
            rows={12}
            value={value}
            maxLength={262144}
            onChange={(e) => {
              setValue(e.target.value);
              setResult(null);
            }}
          />
        </label>
        <button disabled={busy}>Preview import</button>
      </form>
      <p role="status">{message}</p>
      {result && (
        <>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify(result.preview, null, 2)}
          </pre>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const f = new FormData(e.currentTarget);
                setMessage(
                  JSON.stringify(
                    await send({
                      action: "apply",
                      id: result.id,
                      acknowledgeDistinct: f.get("distinct") === "on",
                      acknowledgeLegacy: f.get("legacy") === "on",
                    }),
                  ),
                );
                setResult(null);
                router.refresh();
              } catch (e) {
                setMessage(String(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              <input type="checkbox" name="distinct" />I reviewed ambiguous
              matches and confirm these are separate identities. They still
              require evidence review.
            </label>
            <label>
              <input type="checkbox" name="legacy" />I reviewed each existing
              legacy profile shown above and explicitly approve linking it to
              the supplied identity as pending data. The previous profile is
              retained in audit history.
            </label>
            <button disabled={busy}>
              Apply this preview as pending records
            </button>
          </form>
        </>
      )}
    </section>
  );
}
export function ReviewForm({
  kind,
  id,
  expected,
}: {
  kind: "entity" | "observation" | "subject";
  id: string;
  expected: string;
}) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        try {
          await send({
            action: "review",
            kind,
            id,
            expected,
            review: {
              state: f.get("state"),
              permission: f.get("permission"),
              note: f.get("note"),
            },
          });
          setMessage(
            "Review recorded; publication remains separately controlled.",
          );
          router.refresh();
        } catch (e) {
          setMessage(String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Review decision
        <select name="state">
          <option value="pending">Pending</option>
          <option value="approved">Approved for review</option>
          <option value="conflict">Conflicting evidence</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
      </label>
      <label>
        Public display permission
        <select name="permission">
          <option value="unknown">Unknown</option>
          <option value="allowed">Allowed — rights checked</option>
          <option value="restricted">Restricted</option>
        </select>
      </label>
      <label>
        Review / resolution rationale
        <textarea required name="note" maxLength={2000} />
      </label>
      <button disabled={busy}>Record review decision</button>
      <p role="status">{message}</p>
    </form>
  );
}
