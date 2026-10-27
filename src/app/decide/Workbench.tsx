"use client";
import { useState, type SetStateAction } from "react";
import { selectDecisionCandidates } from "@/lib/decisions/selection";
import Link from "next/link";
import type { Candidate, DecisionEnvelope } from "@/lib/decisions/engine";
import {
  emptyDecision,
  type DecisionInput,
  emptyCosts,
} from "@/lib/decisions/schema";
import { costUnits, type CostKey } from "@/lib/decisions/costs";
import Brief from "./Brief";
export default function Workbench({
  candidates,
  preview = false,
  initial,
  project,
  canPersist = false,
}: {
  candidates: Candidate[];
  preview?: boolean;
  initial?: DecisionInput;
  project?: { id: string; version: number; previous: string };
  canPersist?: boolean;
}) {
  const [input, setInputState] = useState<DecisionInput>(
      initial
        ? { ...initial, previous_digest: project?.previous || null }
        : {
            ...emptyDecision,
            candidates: candidates
              .filter((c) => c.type === "tool")
              .slice(0, 2)
              .map((c) => c.id),
          },
    ),
    [envelope, setEnvelope] = useState<DecisionEnvelope | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  function setInput(next: SetStateAction<DecisionInput>) {
    setInputState(next);
    setEnvelope(null);
    setMessage(
      "Assumptions changed. Prepare a new brief before saving or exporting.",
    );
  }
  const set = (key: keyof DecisionInput, value: unknown) =>
    setInput((old) =>
      key === "candidates"
        ? selectDecisionCandidates(old, value as string[])
        : { ...old, [key]: value },
    );
  async function call(body: unknown) {
    const r = await fetch("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      j = await r.json();
    if (!r.ok) throw Error(j.error);
    return j;
  }
  function download() {
    if (!envelope) return;
    const href = URL.createObjectURL(
        new Blob([JSON.stringify(envelope, null, 2)], {
          type: "application/json",
        }),
      ),
      a = document.createElement("a");
    a.href = href;
    a.download = "savan-private-decision.json";
    a.click();
    URL.revokeObjectURL(href);
  }
  return (
    <>
      <form
        className="decision-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            setEnvelope(await call({ action: "build", input, preview }));
            setMessage(
              "Brief prepared. No evaluation, purchase, source request or publication occurred.",
            );
          } catch (e) {
            setMessage(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <p>
          <Link
            href={
              preview
                ? "/learn/paths/choose-tools"
                : "/analysis/choose-a-coding-assistant"
            }
          >
            How to evaluate a coding workflow
          </Link>
          {" · "}
          <Link
            href={
              preview ? "/learn/glossary#token" : "/analysis/read-ai-pricing"
            }
          >
            Understand cost and evidence terms
          </Link>
        </p>
        <fieldset disabled={busy}>
          <legend>1. Define the work and constraints</legend>
          <label>
            Representative task
            <textarea
              required
              minLength={20}
              maxLength={1200}
              value={input.task}
              onChange={(e) => set("task", e.target.value)}
            />
          </label>
          <label>
            Team size
            <input
              type="number"
              min={1}
              max={100}
              required
              value={input.team_size}
              onChange={(e) => set("team_size", Number(e.target.value))}
            />
          </label>
          <label>
            Deployment
            <select
              value={input.deployment}
              onChange={(e) => set("deployment", e.target.value)}
            >
              <option value="either">Not constrained yet</option>
              <option value="managed">Managed service required</option>
              <option value="self_hosted">Self-hosted required</option>
            </select>
          </label>
          <label>
            Data handling
            <select
              value={input.data_handling}
              onChange={(e) => set("data_handling", e.target.value)}
            >
              <option value="unknown">Requirements not defined yet</option>
              <option value="standard">
                No additional requirement recorded
              </option>
              <option value="no_training">
                No training on submitted data required
              </option>
              <option value="data_residency">
                Specific data residency required
              </option>
            </select>
          </label>
          <fieldset disabled={busy}>
            <legend>Required integrations</legend>
            {["terminal", "ide", "git", "ci"].map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={input.integrations.includes(k as "git")}
                  onChange={(e) =>
                    set(
                      "integrations",
                      e.target.checked
                        ? [...input.integrations, k]
                        : input.integrations.filter((x) => x !== k),
                    )
                  }
                />
                {k.toUpperCase()}
              </label>
            ))}
          </fieldset>
          <label>
            Monthly budget assumption (blank means unknown)
            <input
              type="number"
              min={0}
              step="any"
              value={input.budget ?? ""}
              onChange={(e) =>
                set(
                  "budget",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
            />
          </label>
          <label>
            Currency
            <select
              value={input.currency}
              onChange={(e) => set("currency", e.target.value)}
            >
              {["USD", "EUR", "GBP"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Latency acceptance target in milliseconds (optional)
            <input
              type="number"
              min={1}
              value={input.latency_target_ms ?? ""}
              onChange={(e) =>
                set(
                  "latency_target_ms",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
            />
          </label>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>2. Shortlist two or three packaged coding workflows</legend>
          <p>
            Underlying models, hosting providers and endpoints are separate
            subjects. No ranking determines this list.
          </p>
          {candidates.map((c) => (
            <label key={c.id}>
              <input
                type="checkbox"
                checked={input.candidates.includes(c.id)}
                disabled={
                  c.type !== "tool" ||
                  (!input.candidates.includes(c.id) &&
                    input.candidates.length >= 3)
                }
                onChange={(e) =>
                  set(
                    "candidates",
                    e.target.checked
                      ? [...input.candidates, c.id]
                      : input.candidates.filter((id) => id !== c.id),
                  )
                }
              />
              {c.name} · {c.type}
              {c.demo ? " · synthetic" : ""}
              {c.type === "model"
                ? " — excluded from packaged coding-workflow selection"
                : ""}
            </label>
          ))}
          <p>{input.candidates.length} of 3 selected</p>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>3. Estimate applicable costs</legend>
          <p>
            Every blank is unknown. Explicitly exclude a category only when it
            does not apply. Quantities are monthly usage assumptions. No
            provider quote or call is made.
          </p>
          {input.candidates.map((id) => {
            const c = candidates.find((c) => c.id === id),
              s =
                input.costs.find((c) => c.candidate === id)?.scenario ||
                emptyCosts(input.currency);
            function updateScenario(next: typeof s) {
              setInput((old) => ({
                ...old,
                costs: [
                  ...old.costs.filter((c) => c.candidate !== id),
                  { candidate: id, scenario: next },
                ],
              }));
            }
            const rendered = s.lines.map((line, index) => {
              function update(next: Partial<typeof line>) {
                const lines = [...s.lines];
                lines[index] = { ...line, ...next };
                updateScenario({ ...s, lines });
              }
              return (
                <fieldset key={line.category}>
                  <legend>
                    {costUnits[line.category].label} · rate per{" "}
                    {costUnits[line.category].unit}
                  </legend>
                  <label>
                    Applies?
                    <select
                      value={line.applicable}
                      onChange={(e) =>
                        update({
                          applicable: e.target.value as
                            "yes" | "no" | "unknown",
                        })
                      }
                    >
                      <option value="unknown">Unknown</option>
                      <option value="yes">Yes</option>
                      <option value="no">Explicitly not applicable</option>
                    </select>
                  </label>
                  {(["quantity", "rate"] as const).map((key) => (
                    <label key={key}>
                      {key === "quantity"
                        ? "Monthly quantity"
                        : "Rate in " + s.currency}
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={line[key] ?? ""}
                        onChange={(e) =>
                          update({
                            [key]:
                              e.target.value === ""
                                ? null
                                : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  ))}
                  <label>
                    Assumed pricing date
                    <input
                      type="date"
                      value={line.priced_on || ""}
                      onChange={(e) =>
                        update({ priced_on: e.target.value || null })
                      }
                    />
                  </label>
                  <label>
                    Assumption, pricing date and exclusions note
                    <input
                      maxLength={600}
                      value={line.note}
                      onChange={(e) => update({ note: e.target.value })}
                    />
                  </label>
                </fieldset>
              );
            });
            return (
              <details key={id}>
                <summary>{c?.name}: cost assumptions</summary>
                {
                  rendered[
                    s.lines.findIndex((l) => l.category === "subscriptions")
                  ]
                }
                <details className="advanced-costs">
                  <summary>
                    Advanced usage, hosting and human-review assumptions
                  </summary>
                  <p>
                    Unresolved categories remain unknown, not zero. Exclude
                    items only when they do not apply.
                  </p>
                  <label>
                    Retry multiplier (blank means unknown)
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step="any"
                      value={s.retry_factor ?? ""}
                      onChange={(e) =>
                        updateScenario({
                          ...s,
                          retry_factor:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  {rendered.filter(
                    (_, i) => s.lines[i].category !== "subscriptions",
                  )}
                </details>
              </details>
            );
          })}
        </fieldset>
        <button disabled={busy || input.candidates.length < 2}>
          Prepare decision brief
        </button>
      </form>
      <p role="status">{message}</p>
      <details>
        <summary>Reopen an exported brief</summary>
        <p>
          Only signed briefs from this installation can be verified. Imported
          content is never executed or fetched.
        </p>
        <label>
          Decision JSON file
          <input
            disabled={busy}
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                if (f.size > 262144) throw Error("Brief too large");
                const verified = await call({
                  action: "reopen",
                  envelope: JSON.parse(await f.text()),
                });
                setEnvelope(verified);
                setInputState(verified.snapshot.input);
                setMessage(
                  "Original signed snapshot reopened; current prices were not substituted.",
                );
              } catch (e) {
                setMessage(String(e));
              }
            }}
          />
        </label>
      </details>
      {envelope && (
        <>
          <div className="actions">
            <button type="button" onClick={download}>
              Export private decision JSON
            </button>
            {canPersist && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const r = await fetch("/api/reader/projects", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "save",
                        envelope,
                        ...(project
                          ? { id: project.id, version: project.version }
                          : {}),
                      }),
                    });
                    const j = await r.json();
                    if (!r.ok)
                      throw Error(j.error || "Private reader access is closed");
                    setMessage(
                      "Saved. Open Saved decisions to review your private project.",
                    );
                  } catch (e) {
                    setMessage(String(e));
                  }
                }}
              >
                Save to private reader project
              </button>
            )}
            <Link href="/decisions">Saved decisions →</Link>
          </div>
          <Brief envelope={envelope} />
        </>
      )}
    </>
  );
}
