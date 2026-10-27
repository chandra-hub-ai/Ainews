"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function Controls({
  id,
  simulate = false,
  tasks = [],
}: {
  id?: string;
  simulate?: boolean;
  tasks?: { id: string; state: string }[];
}) {
  const [message, setMessage] = useState(""),
    router = useRouter();
  async function action(body: unknown) {
    try {
      const r = await fetch("/api/reader/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
        j = await r.json();
      if (!r.ok) throw Error(j.error);
      setMessage("Local project updated. Its saved snapshots are unchanged.");
      router.refresh();
    } catch (e) {
      setMessage(String(e));
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          await fetch("/api/reader/session", { method: "DELETE" });
          router.push("/decisions");
          router.refresh();
        }}
      >
        Sign out of reader workspace
      </button>
      {simulate && id && (
        <button
          type="button"
          onClick={() => action({ action: "simulate", id })}
        >
          Simulate a relevant change locally
        </button>
      )}
      {tasks
        .filter((t) => t.state !== "reviewed")
        .map((t) => (
          <form
            key={t.id}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action({
                action: "review",
                id,
                task: t.id,
                state: f.get("state"),
                note: f.get("note"),
              });
            }}
          >
            <label>
              Review task {t.id}
              <select name="state">
                <option value="triaged">Triage for owner review</option>
                <option value="reviewed">Record owner review completed</option>
              </select>
            </label>
            <label>
              Owner review note
              <textarea required minLength={10} maxLength={1500} name="note" />
            </label>
            <button>Record review</button>
          </form>
        ))}
      <p role="status">{message}</p>
    </>
  );
}
