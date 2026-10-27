"use client";
import { useState } from "react";
import { topics } from "@/lib/catalog";
export default function Signup() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const f = new FormData(e.currentTarget);
        let channel = "direct",
          campaign = "";
        try {
          channel = sessionStorage.getItem("discovery-channel") || "direct";
          campaign = sessionStorage.getItem("discovery-campaign") || "";
        } catch {}
        try {
          const r = await fetch("/api/newsletter", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: f.get("email"),
              topics: f.getAll("topics"),
              marketing: f.get("marketing") === "on",
              release: f.get("release") === "on",
              pricing: f.get("pricing") === "on",
              website: f.get("website"),
              channel,
              campaign,
            }),
          });
          const d = await r.json();
          setMessage(d.message || d.error);
        } catch {
          setMessage("Service unavailable. Please try again later.");
        }
        setBusy(false);
      }}
    >
      <label>
        Email address
        <input
          name="email"
          type="email"
          placeholder="you@company.com"
          required
          autoComplete="email"
          maxLength={254}
        />
      </label>
      <label style={{ position: "absolute", left: -10000 }}>
        Leave blank
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <fieldset>
        <legend>What would you like to follow?</legend>
        {topics.map((t, i) => (
          <label key={t}>
            <input
              name="topics"
              type="checkbox"
              value={t}
              defaultChecked={i === 0}
            />
            {t}
          </label>
        ))}
      </fieldset>
      <label>
        <input type="checkbox" name="newsletter" required />I want the selected
        newsletters and agree to the{" "}
        <a href="/policies/privacy">privacy notice</a>.
      </label>
      <label>
        <input type="checkbox" name="release" />
        Also send reviewed important release alerts for my topics.
      </label>
      <label>
        <input type="checkbox" name="pricing" />
        Also send reviewed pricing-change alerts for my topics.
      </label>
      <label>
        <input type="checkbox" name="marketing" />
        Optionally send me relevant Savan LLC product updates. This is separate
        from the newsletter.
      </label>
      <button disabled={busy}>
        {busy ? "Submitting…" : "Send confirmation link"} ↗
      </button>
      <p role="status">{message}</p>
      <small>Double opt-in. Unsubscribe at any time.</small>
    </form>
  );
}
