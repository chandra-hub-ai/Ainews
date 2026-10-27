"use client";
import { useState, useEffect } from "react";
import { topics } from "@/lib/catalog";
export default function Manage({
  token,
  confirm = false,
}: {
  token: string;
  confirm?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!confirm);
  const [preferences, setPreferences] = useState<{
    status: string;
    topics: string[];
    marketing: boolean;
    release_alerts: boolean;
    pricing_alerts: boolean;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!confirm && token) {
      setLoading(true);
      setPreferences(null);
      fetch("/api/newsletter/preferences", {
        headers: { Authorization: "Bearer " + token },
      })
        .then((r) => {
          if (!r.ok) throw new Error("Invalid link");
          return r.json();
        })
        .then((data) => {
          if (!cancelled) setPreferences(data);
        })
        .catch(() => {
          if (!cancelled)
            setMessage(
              "Unable to load preferences. Check your link or reload to try again.",
            );
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [token, confirm]);
  async function act(action: string, form?: HTMLFormElement) {
    if (
      busy ||
      (action === "preferences" &&
        (!preferences || preferences.status !== "active"))
    )
      return;
    const f = form ? new FormData(form) : null;
    setBusy(true);
    try {
      const r = await fetch("/api/newsletter", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          action,
          topics: f?.getAll("topics"),
          marketing: f?.get("marketing") === "on",
          release: f?.get("release") === "on",
          pricing: f?.get("pricing") === "on",
        }),
      });
      const d = await r.json();
      setMessage(d.message || d.error);
      if (r.ok && (action === "unsubscribe" || action === "delete")) {
        setPreferences((p) =>
          p
            ? { ...p, status: action === "delete" ? "deleted" : "unsubscribed" }
            : p,
        );
      }
    } catch {
      setMessage("Service unavailable.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        Actions require a valid link from your subscription email. Links expire;
        updates below replace your selected preferences. Your current selections
        load when the link is valid.
      </p>
      {confirm ? (
        <button disabled={busy} onClick={() => act("confirm")}>
          Confirm my subscription
        </button>
      ) : (
        <>
          <p role="status">
            {loading
              ? "Loading current preferences…"
              : preferences
                ? `Subscription status: ${preferences.status}`
                : "Preferences unavailable."}
          </p>
          <form
            key={JSON.stringify(preferences)}
            onSubmit={(e) => {
              e.preventDefault();
              act("preferences", e.currentTarget);
            }}
          >
            <fieldset
              disabled={
                loading ||
                busy ||
                !preferences ||
                preferences.status !== "active"
              }
            >
              <legend>Replace your topic preferences</legend>
              {topics.map((t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    name="topics"
                    value={t}
                    defaultChecked={preferences?.topics.includes(t)}
                  />
                  {t}
                </label>
              ))}
              <label>
                <input
                  type="checkbox"
                  name="release"
                  defaultChecked={preferences?.release_alerts}
                />
                Important release alerts for selected topics
              </label>
              <label>
                <input
                  type="checkbox"
                  name="pricing"
                  defaultChecked={preferences?.pricing_alerts}
                />
                Pricing-change alerts for selected topics
              </label>
              <label>
                <input
                  type="checkbox"
                  name="marketing"
                  defaultChecked={preferences?.marketing}
                />
                Optional Savan LLC product marketing
              </label>
            </fieldset>
            <button
              disabled={
                loading ||
                busy ||
                !preferences ||
                preferences.status !== "active"
              }
            >
              Save preferences
            </button>
          </form>
          <div className="actions">
            <button
              disabled={loading || busy || preferences?.status === "deleted"}
              onClick={() => act("unsubscribe")}
            >
              Unsubscribe from all email
            </button>
            <button
              disabled={loading || busy || preferences?.status === "deleted"}
              onClick={() => {
                if (
                  window.confirm(
                    "Delete your subscription and consent history? A keyed email hash remains to prevent future delivery.",
                  )
                )
                  act("delete");
              }}
            >
              Delete my data
            </button>
          </div>
        </>
      )}
      <p role="status">{message}</p>
    </>
  );
}
