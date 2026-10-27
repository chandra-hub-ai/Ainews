import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import {
  businessOutcomes,
  businessProjection,
  placementInventory,
} from "@/lib/commercial/business";
import { productPreviewAllowed } from "@/lib/decisions/engine";
import Editor from "./Editor";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Business owner review",
  robots: { index: false, follow: false },
};
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <Link href="/admin">Editor sign-in required</Link>
      </div>
    );
  }
  const model = (
    await db().query("SELECT * FROM business_models WHERE id='owner-scenario'")
  ).rows[0];
  const campaigns = (
    await db().query(
      "SELECT * FROM commercial_campaigns ORDER BY created_at DESC LIMIT 30",
    )
  ).rows;
  const empty = {
    audience: null,
    activation_pct: null,
    retention_pct: null,
    paid_conversion_pct: null,
    project_price: null,
    sponsor_capacity: null,
    sponsor_price: null,
    editorial_hours: null,
    hourly_cost: null,
    operating_cost: null,
    currency: "USD",
    rationale:
      "Unvalidated owner assumptions; no guaranteed revenue or demand.",
    state: "hypothesis",
  };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="page prose">
      <h1>Business assumptions and local commercial review</h1>
      <p>
        Checkout, outreach, public placements and real delivery are disabled. A
        distribution package never purchases favorable editorial review or
        ranking.
      </p>
      <h2>Observed outcomes</h2>
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {JSON.stringify(await businessOutcomes(), null, 2)}
      </pre>
      <h2>Owner-editable scenario</h2>
      <p>
        Every number is a hypothesis. Unknown inputs stay unknown. No final
        price or offer is established.
      </p>
      <Editor action="model" initial={model?.record || empty} />
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {JSON.stringify(businessProjection(model?.record || empty), null, 2)}
      </pre>
      <h2>Proposed placement inventory</h2>
      <ul>
        {placementInventory.map((p) => (
          <li key={p.id}>
            {p.name} · Proposed capacity {p.capacity}
            <p>{p.scope}</p>
          </li>
        ))}
      </ul>
      <h2>Prepare a local campaign record</h2>
      <p>
        Separate inquiry, booking, payment references and delivery. Content
        edits require renewed version review. Capacity checks are local planning
        checks, not a claim of actual reach.
      </p>
      <Editor
        action="commercial"
        initial={{
          name: "Local campaign planning draft",
          placement: "research-support",
          scope:
            "Draft distribution scope awaiting owner approval; no reach guaranteed.",
          starts_on: today,
          ends_on: today,
          content:
            "Draft disclosed distribution content. This does not purchase a favorable review.",
          content_version: 1,
          approval: "draft",
          inquiry: "none",
          booking: "none",
          booking_reference: "",
          payment_reference: null,
          refund_reference: null,
          delivery: "not_started",
          delivery_reference: "",
          disclosure:
            "Proposed sponsorship disclosure; requires owner review before any display.",
          impressions: null,
          clicks: null,
          metrics_basis: "not_observed",
          expires_on: today,
          is_demo: productPreviewAllowed(),
        }}
      />
      {campaigns.map((c) => (
        <details key={c.id}>
          <summary>
            {c.record.name} · Version {c.version}
            {c.is_demo ? " · SYNTHETIC DEMO" : ""}
          </summary>
          <p>
            Inquiry {c.record.inquiry}; booking {c.record.booking}; payment{" "}
            {c.record.payment_reference
              ? "Documented ledger reference — reconciliation required"
              : "Not recorded"}
            ; delivery {c.record.delivery}; expires {c.record.expires_on}.
          </p>
          <p>
            CTR:{" "}
            {c.record.impressions > 0 && c.record.clicks !== null
              ? ((c.record.clicks / c.record.impressions) * 100).toFixed(2) +
                "% of documented impressions"
              : "Insufficient documented delivery data"}
            .
          </p>
          <Editor
            action="commercial"
            initial={{ ...c.record, id: c.id }}
            version={c.version}
          />
        </details>
      ))}
    </div>
  );
}
