import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import Editor from "./Editor";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Offline editorial imports",
  robots: { index: false, follow: false },
};
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <h1>Editor sign-in required</h1>
        <Link href="/admin">Sign in</Link>
      </div>
    );
  }
  const batches = (
    await db().query(
      "SELECT id,actor,state,created_at,preview FROM offline_imports ORDER BY created_at DESC LIMIT 15",
    )
  ).rows;
  return (
    <div className="page prose">
      <h1>Offline editorial imports</h1>
      <p>
        Dry run, private import, review and release are separate. Publication,
        source fetching and model calls remain disabled.
      </p>
      <p>
        <Link href="/admin/preview/home">Review genuine drafts →</Link>
      </p>
      <Editor />
      <h2>Recent import ledger</h2>
      {batches.map((b) => (
        <details key={b.id}>
          <summary>
            {b.id} · {b.state}
          </summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify(b.preview, null, 2)}
          </pre>
        </details>
      ))}
    </div>
  );
}
