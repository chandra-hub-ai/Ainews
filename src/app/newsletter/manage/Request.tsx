"use client";
import { useState } from "react";
export default function RequestLink() {
  const [message, setMessage] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch("/api/newsletter/manage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: f.get("email") }),
          });
          const d = await r.json();
          setMessage(d.message || d.error);
        } catch {
          setMessage("Temporarily unavailable");
        }
      }}
    >
      <label>
        Your subscription email
        <input name="email" type="email" required maxLength={254} />
      </label>
      <button>Request a new management link</button>
      <p role="status">{message}</p>
    </form>
  );
}
