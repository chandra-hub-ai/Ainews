"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function Controls({ id }: { id: string }) {
  const [message, setMessage] = useState(""),
    router = useRouter();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch("/api/admin/business", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "signal",
                id,
                state: f.get("state"),
                note: f.get("note"),
              }),
            }),
            j = await r.json();
          if (!r.ok) throw Error(j.error);
          setMessage("Editorial task updated; no fact approved or published.");
          router.refresh();
        } catch (e) {
          setMessage(String(e));
        }
      }}
    >
      <label>
        Review state
        <select name="state">
          <option value="triaged">Triaged</option>
          <option value="reviewed">Editorial task reviewed</option>
        </select>
      </label>
      <label>
        Editorial rationale
        <textarea name="note" required minLength={10} maxLength={1500} />
      </label>
      <button>Record editorial task review</button>
      <p role="status">{message}</p>
    </form>
  );
}
