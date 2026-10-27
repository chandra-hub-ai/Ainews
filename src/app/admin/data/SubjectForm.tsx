"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function SubjectForm({
  initial,
  version = null,
}: {
  initial: unknown;
  version?: number | null;
}) {
  const [value, setValue] = useState(JSON.stringify(initial, null, 2)),
    [message, setMessage] = useState(""),
    router = useRouter();
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const r = await fetch("/api/admin/data", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "subject",
                record: JSON.parse(value),
                version,
              }),
            }),
            j = await r.json();
          if (!r.ok) throw Error(j.error);
          setMessage(
            "Context saved pending independent evidence/permission review. No endpoint was called.",
          );
          router.refresh();
        } catch (e) {
          setMessage(String(e));
        }
      }}
    >
      <label>
        Provider, endpoint or plan context JSON
        <textarea
          rows={10}
          maxLength={20000}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <button>Save separate pending context</button>
      <p role="status">{message}</p>
    </form>
  );
}
