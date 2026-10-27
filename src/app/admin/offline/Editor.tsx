"use client";
import { useState } from "react";
export default function Editor() {
  const [value, setValue] = useState(""),
    [report, setReport] = useState<any>(null),
    [message, setMessage] = useState("");
  async function act(action: string) {
    try {
      const r = await fetch("/api/admin/offline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(action === "preview"
            ? { bundle: JSON.parse(value) }
            : { id: report?.id }),
        }),
      });
      const j = await r.json();
      if (!r.ok) throw Error(j.error);
      if (action === "preview") setReport(j);
      setMessage(
        action === "preview"
          ? "Dry run only. Inspect conflicts, gaps and visibility before applying."
          : action === "apply"
            ? "Imported into private draft storage; nothing released."
            : "Candidate pointers restored; audit history retained.",
      );
    } catch (e) {
      setMessage(String(e));
    }
  }
  return (
    <section>
      <label>
        Versioned offline content bundle
        <textarea
          rows={10}
          value={value}
          maxLength={4000000}
          onChange={(e) => {
            setValue(e.target.value);
            setReport(null);
          }}
        />
      </label>
      <button onClick={() => act("preview")}>Dry run and inspect diff</button>
      {report && (
        <>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify(report, null, 2)}
          </pre>
          <button onClick={() => act("apply")}>Apply private drafts</button>
          <button onClick={() => act("rollback")}>Roll back this import</button>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
