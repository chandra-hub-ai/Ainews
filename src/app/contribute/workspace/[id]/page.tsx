import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { contributor } from "@/lib/contributions/auth";
import { ownSubmission } from "@/lib/contributions/workflow";
import {
  contributorAccessEnabled,
  contributorSubmissionsEnabled,
} from "@/lib/contributions/policy";
import { emptyDocument, contentKinds } from "@/lib/contributions/schema";
import { topics } from "@/lib/catalog";
import Editor from "./Editor";
export const metadata = { title: "Private contribution editor" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!contributorAccessEnabled()) notFound();
  let user;
  try {
    user = await contributor();
  } catch {
    notFound();
  }
  const { id } = await params;
  let row: any = {
    id: null,
    version: null,
    state: "draft",
    document: { ...emptyDocument, attribution_name: user.display_name },
    feedback: [],
    revisions: [],
    requests: [],
  };
  if (id !== "new") {
    try {
      row = await ownSubmission(
        (await cookies()).get("contributor")?.value || "",
        id,
      );
    } catch {
      notFound();
    }
  }
  return (
    <div className="page prose">
      <p>
        <Link href="/contribute/workspace">← Your contributions</Link>
      </p>
      <h1>Private text editor</h1>
      <p>
        Plain text only. Formatting and code are displayed literally. No remote
        resources are loaded. Save before leaving; this editor does not use
        browser storage or autosave.
      </p>
      <Editor
        initial={{
          id: row.id,
          version: row.version,
          state: row.state,
          document: row.document,
        }}
        topics={topics}
        kinds={[...contentKinds]}
        enabled={contributorSubmissionsEnabled()}
      />
      <h2>Contributor-visible feedback</h2>
      {row.feedback.length ? (
        row.feedback.map((f: any, i: number) => (
          <div key={i} className="panel">
            <strong>{f.decision.replaceAll("_", " ")}</strong>
            <p>
              {f.public_feedback || "No contributor-visible feedback recorded."}
            </p>
          </div>
        ))
      ) : (
        <p>No decisions yet.</p>
      )}
      <h2>Your editorial requests</h2>
      {(row.requests || []).map((r: any, i: number) => (
        <div className="panel" key={i}>
          <p>
            {r.kind} · {r.state}
          </p>
          <p>{r.message}</p>
          <p>Editor response: {r.response || "Pending review"}</p>
        </div>
      ))}
      <h2>Submitted revision history</h2>
      <ul>
        {row.revisions.map((r: any) => (
          <li key={r.version}>
            Immutable submitted version {r.version} ·{" "}
            {new Date(r.created_at).toISOString()}
          </li>
        ))}
      </ul>
    </div>
  );
}
