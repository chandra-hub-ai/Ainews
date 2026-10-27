"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function Editor({
  action,
  initial,
  version = null,
}: {
  action: "model" | "commercial" | "evidence_link";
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
          const r = await fetch("/api/admin/business", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action,
                record: JSON.parse(value),
                version,
              }),
            }),
            j = await r.json();
          if (!r.ok) throw Error(j.error);
          setMessage(
            "Local review record saved. No checkout, publication or delivery occurred.",
          );
          router.refresh();
        } catch (e) {
          setMessage(String(e));
        }
      }}
    >
      <label>
        Owner-review JSON
        <textarea
          rows={12}
          maxLength={30000}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <button>Save local review record</button>
      <p role="status">{message}</p>
    </form>
  );
}
