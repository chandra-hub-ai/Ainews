import Link from "next/link";
import { admin } from "@/lib/security";
import { demoInstalled } from "@/lib/demo";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Local demo workflow guide",
  robots: { index: false, follow: false },
};
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <Link href="/admin">Sign in to review demo workflows</Link>
      </div>
    );
  }
  if (!(await demoInstalled()))
    return (
      <div className="page">
        <h1>No local demo dataset is loaded.</h1>
      </div>
    );
  const [subscribers, campaigns] = await Promise.all([
    db().query("SELECT * FROM subscribers WHERE is_demo=true ORDER BY email"),
    db().query("SELECT * FROM campaigns WHERE is_demo=true ORDER BY name"),
  ]);
  return (
    <div className="page">
      <div className="eyebrow">LOCAL FIXTURES / NO EXTERNAL SERVICES</div>
      <h1>Explore the demo.</h1>
      <div className="notice">
        Every entry listed here is fictional. Demo consent is a seeded workflow
        state, not consent from a real person. No acquisition, revenue,
        affiliate partnership or delivery metrics were fabricated.
      </div>
      <div className="demo-actions">
        <Link className="button" href="/releases">
          Demo releases ↗
        </Link>
        <Link className="button" href="/pricing/demo-coding-agent">
          Pricing history ↗
        </Link>
        <Link className="button" href="/admin">
          Editorial queue ↗
        </Link>
        <Link className="button" href="/admin/operations">
          Campaigns & capture ↗
        </Link>
      </div>
      <h2>Suggested review</h2>
      <ol>
        <li>
          Read the three published demo releases and their local fictional
          source pages.
        </li>
        <li>
          In the editorial desk, publish the verified demo, edit it, and inspect
          rollback. Try publishing the incomplete draft to see validation
          refusal.
        </li>
        <li>
          Compare current and stale Demo Team prices. Inspect the two
          conflicting Demo Enterprise observations before resolving one.
        </li>
        <li>
          Open a campaign review, approve its exact material, queue it, then use
          Process local capture outbox. Capture never calls an email provider.
        </li>
        <li>
          Review subscriber states and distinct marketing/release/pricing
          choices below. In Operations, expand captured lifecycle messages to
          open working confirmation or preference links for these fictional
          addresses.
        </li>
      </ol>
      <h2>Fictional subscriber records</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Demo address</th>
              <th>State</th>
              <th>Topics</th>
              <th>Product marketing</th>
              <th>Release alerts</th>
              <th>Pricing alerts</th>
            </tr>
          </thead>
          <tbody>
            {subscribers.rows.map((s) => (
              <tr key={s.id}>
                <td>
                  <span className="demo-badge">DEMO</span> {s.email}
                </td>
                <td>{s.status}</td>
                <td>{s.topics.join(", ")}</td>
                <td>{s.marketing ? "Opted in (fixture)" : "No"}</td>
                <td>{s.release_alerts ? "Yes (fixture)" : "No"}</td>
                <td>{s.pricing_alerts ? "Yes (fixture)" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Fictional campaigns</h2>
      {campaigns.rows.map((c) => (
        <div className="panel" key={c.id}>
          <h3>{c.name}</h3>
          <p>
            {c.kind} · {c.status} · no live delivery
          </p>
          <Link href={"/admin/campaigns/" + c.id}>
            Inspect campaign material ↗
          </Link>
        </div>
      ))}
      <p>
        The seed is idempotent: rerunning pnpm demo preserves your edits,
        consent changes, captures and workflow transitions. Existing non-demo
        records are untouched. The launcher and preview must remain local.
      </p>
    </div>
  );
}
