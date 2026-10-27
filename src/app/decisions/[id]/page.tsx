import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ownProject } from "@/lib/decisions/projects";
import {
  decisionCandidates,
  productPreviewAllowed,
} from "@/lib/decisions/engine";
import { digest } from "@/lib/data/store";
import Brief from "@/app/decide/Brief";
import Workbench from "@/app/decide/Workbench";
import Controls from "../Controls";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Private decision project",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    raw = (await cookies()).get("reader")?.value || "";
  let p;
  try {
    p = await ownProject(raw, id);
  } catch {
    notFound();
  }
  const latest = p.revisions[0],
    preview = Boolean(latest.envelope.snapshot.synthetic);
  return (
    <div className="page prose">
      <Link href="/decisions">Your projects →</Link>
      <h1>Private decision project</h1>
      <p>
        Version {p.version} ·{" "}
        {p.needs_review
          ? "Needs review — a new observation may affect this decision"
          : "No queued review signal"}
        . Original assumptions and evidence are preserved.
      </p>
      <Controls id={id} simulate={productPreviewAllowed()} tasks={p.tasks} />
      <h2>Change review and timing</h2>
      {p.tasks.length ? (
        <ul>
          {p.tasks.map(
            (t: {
              id: string;
              state: string;
              kind: string;
              note: string;
              created_at: Date;
              triaged_at: Date | null;
              reviewed_at: Date | null;
            }) => (
              <li key={t.id}>
                {t.kind || "Owner review"} · {t.state}
                <p>{t.note}</p>
                <p>
                  Observation-to-triage:{" "}
                  {t.triaged_at
                    ? Math.max(
                        0,
                        t.triaged_at.getTime() - t.created_at.getTime(),
                      ) + " ms"
                    : "Not triaged"}
                  ; triage-to-review:{" "}
                  {t.reviewed_at && t.triaged_at
                    ? Math.max(
                        0,
                        t.reviewed_at.getTime() - t.triaged_at.getTime(),
                      ) + " ms"
                    : "Not completed"}
                  .
                </p>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p>
          No matching changes observed. This is not a claim that sources have
          been checked.
        </p>
      )}
      <Brief envelope={latest.envelope} />
      <details>
        <summary>Explicitly revise or recalculate this decision</summary>
        <p>
          This creates a new snapshot. No previous cost or evidence record is
          overwritten.
        </p>
        <Workbench
          candidates={await decisionCandidates(preview)}
          preview={preview}
          initial={latest.envelope.snapshot.input}
          project={{
            id,
            version: p.version,
            previous: digest(latest.envelope.snapshot),
          }}
          canPersist
        />
      </details>
      <h2>Saved revision history</h2>
      {p.revisions
        .slice(1)
        .map(
          (r: {
            id: string;
            version: number;
            envelope: import("@/lib/decisions/engine").DecisionEnvelope;
          }) => (
            <details key={r.id}>
              <summary>
                Version {r.version}: {r.envelope.snapshot.created_at}
              </summary>
              <Brief envelope={r.envelope} />
            </details>
          ),
        )}
    </div>
  );
}
