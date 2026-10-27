import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import { products, topics } from "@/lib/catalog";
import { audience } from "@/lib/analytics";
import { financialRatios } from "@/lib/finance";
import { priceState } from "@/lib/pricing";
import SignOut from "../SignOut";
import { captureLinks } from "@/lib/capture-links";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Operations",
  robots: { index: false, follow: false },
};
const action = "/api/admin/operations";
function Field({
  name,
  type = "text",
  required = true,
  value,
}: {
  name: string;
  type?: string;
  required?: boolean;
  value?: string;
}) {
  return (
    <label>
      {name.replaceAll("_", " ")}
      <input name={name} type={type} required={required} defaultValue={value} />
    </label>
  );
}
export default async function Page() {
  let user;
  try {
    user = await admin();
  } catch {
    return (
      <div className="page">
        <Link href="/admin">Sign in to the editorial desk</Link>
      </div>
    );
  }
  const [
    productRows,
    priceRows,
    affiliates,
    campaigns,
    content,
    previews,
    failed,
    auditRows,
    campaignMetrics,
    stats,
  ] = await Promise.all([
    db().query("SELECT * FROM products ORDER BY slug"),
    db().query(
      "SELECT * FROM pricing_snapshots ORDER BY created_at DESC LIMIT 30",
    ),
    db().query("SELECT * FROM affiliates ORDER BY vendor"),
    db().query("SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 30"),
    db().query(
      "SELECT * FROM reader_content WHERE status='published' ORDER BY published_at DESC",
    ),
    db().query(
      "SELECT * FROM email_previews ORDER BY created_at DESC LIMIT 30",
    ),
    db().query(
      "SELECT id,kind,state,attempts FROM outbox WHERE state IN ('failed','needs_review') ORDER BY created_at DESC LIMIT 30",
    ),
    db().query(
      "SELECT actor,action,entity,created_at FROM audit ORDER BY id DESC LIMIT 30",
    ),
    db().query(
      "SELECT m.campaign_id,c.name,m.event,sum(m.count)::int count FROM campaign_metrics m JOIN campaigns c ON c.id=m.campaign_id WHERE c.is_demo=false GROUP BY m.campaign_id,c.name,m.event ORDER BY c.name",
    ),
    audience(),
  ]);
  const sessionCount = stats.metrics
    .filter((r) => r.event === "session")
    .reduce((n, r) => n + r.count, 0);
  const confirmed = stats.growth.reduce((n, r) => n + r.confirmed, 0);
  return (
    <div className="page">
      <div className="eyebrow">RESTRICTED / {user.username}</div>
      <h1>Operations & intelligence.</h1>
      <SignOut />
      <p>
        <Link href="/admin/demo">
          Fictional subscribers & demo workflow guide ↗
        </Link>
      </p>
      <Link className="button" href="/admin">
        Back to editorial queue
      </Link>
      <div className="notice">
        Counts include seeded demo subscriber states when demo data is loaded;
        these are not real audience observations. Local test/capture data is not
        commercial evidence. Financial entries are manually entered and separate
        estimates from observations. No real email sending is enabled by this
        page.
      </div>
      <h2>Audience & acquisition</h2>
      <p>
        Last 30 days: {sessionCount} distinct daily browser-tab sessions. This
        is not a count of unique people. Confirmed signups retained in the last
        30 creation-day cohorts: {confirmed}.
      </p>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Channel</th>
              <th>Requests retained</th>
              <th>Confirmed retained</th>
              <th>Confirmation rate</th>
            </tr>
          </thead>
          <tbody>
            {stats.acquisition.map((r) => (
              <tr key={r.acquisition}>
                <td>{r.acquisition}</td>
                <td>{r.requested}</td>
                <td>{r.confirmed}</td>
                <td>
                  {r.requested
                    ? ((100 * r.confirmed) / r.requested).toFixed(1) + "%"
                    : "Unavailable"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Retention by confirmation cohort</h3>
      {stats.cohorts.length ? (
        stats.cohorts.map((r) => (
          <p key={String(r.cohort)}>
            {new Date(r.cohort).toISOString().slice(0, 7)}: {r.retained} active
            of {r.confirmed} retained confirmed records (
            {((100 * r.retained) / r.confirmed).toFixed(1)}%). Deleted records
            are excluded.
          </p>
        ))
      ) : (
        <p>No confirmation cohorts yet.</p>
      )}
      <h2>Financial ledger</h2>
      {stats.finance.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Currency</th>
                <th>Kind</th>
                <th>Basis</th>
                <th>Current-month total</th>
              </tr>
            </thead>
            <tbody>
              {stats.finance.map((r, i) => (
                <tr key={i}>
                  <td>{r.currency}</td>
                  <td>{r.kind}</td>
                  <td>
                    {r.observed ? "Observed, manually entered" : "Estimate"}
                  </td>
                  <td>{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>
          No financial entries. Revenue, costs and conversions are unavailable.
        </p>
      )}
      <p>
        Derived amounts require matching calendar periods, currencies and
        complete cost coverage. Raw ledger totals are displayed without
        inferring revenue per visitor, CAC or margin from incomplete records.
      </p>
      <details className="panel">
        <summary>Record financial evidence</summary>
        <form action={action} method="post">
          <input type="hidden" name="action" value="finance" />
          <Field name="day" type="date" />
          <label>
            Kind
            <select name="kind">
              {[
                "revenue",
                "cost",
                "acquisition_cost",
                "affiliate_conversion",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <Field name="source" />
          <Field name="amount" />
          <Field name="currency" value="USD" />
          <Field name="reference" />
          <label>
            Settlement basis
            <select name="settlement">
              <option value="unclassified">Unclassified</option>
              <option value="cash">Confirmed cash</option>
              <option value="credit">Noncash credit</option>
              <option value="estimate">Estimate</option>
            </select>
          </label>
          <label>
            <input name="observed" type="checkbox" />
            Observed amount with supporting reference (unchecked = estimate)
          </label>
          <button>Record entry</button>
        </form>
      </details>
      <h2>Product catalog</h2>
      <p>
        Reviewed database records override the initial source catalog.
        Unverified or archived records are hidden publicly.
      </p>
      <details className="panel">
        <summary>Create or update a product</summary>
        <form action={action} method="post">
          <input type="hidden" name="action" value="product" />
          <label>
            Product record
            <textarea
              name="record"
              style={{ minHeight: 300 }}
              defaultValue={JSON.stringify(products[0], null, 2)}
              required
            />
          </label>
          <label>
            <input type="checkbox" name="verified" />I verified all claims
            against official sources on the checked date
          </label>
          <button>Save product</button>
        </form>
      </details>
      {productRows.rows.map((p) => (
        <details className="panel" key={p.slug}>
          <summary>
            {p.slug} · revision {p.version} ·{" "}
            {p.archived ? "archived" : p.verified_at ? "reviewed" : "draft"}
          </summary>
          <form action={action} method="post">
            <input type="hidden" name="action" value="product" />
            <textarea
              name="record"
              defaultValue={JSON.stringify(p.record, null, 2)}
            />
            <label>
              <input name="verified" type="checkbox" />
              Reverified official sources
            </label>
            <button>Save revision</button>
          </form>
          <form action={action} method="post">
            <input name="action" type="hidden" value="archive_product" />
            <input name="slug" type="hidden" value={p.slug} />
            <button>Archive product</button>
          </form>
        </details>
      ))}
      <h2>Pricing history & conflicts</h2>
      <details className="panel">
        <summary>Add an evidence-backed price snapshot</summary>
        <form action={action} method="post">
          <input name="action" value="price" type="hidden" />
          {[
            "product_slug",
            "plan",
            "amount",
            "currency",
            "unit",
            "source_url",
            "note",
          ].map((n) => (
            <Field
              key={n}
              name={n}
              type={n === "source_url" ? "url" : "text"}
            />
          ))}
          <Field name="observed_at" type="date" />
          <label>
            <input type="checkbox" name="verified" />
            Manually verified this price, billing unit and currency
          </label>
          <button>Record snapshot</button>
        </form>
      </details>
      {priceRows.rows.map((p) => (
        <div className="panel" key={p.id}>
          <h3>
            {p.is_demo ? "DEMO · " : ""}
            {p.product_slug} / {p.plan}: {p.amount} {p.currency} per {p.unit}
          </h3>
          <p>
            {priceState(p)} · observed{" "}
            {new Date(p.observed_at).toISOString().slice(0, 10)} ·{" "}
            <a href={p.source_url}>Source ↗</a>
          </p>
          <p>{p.note}</p>
          {p.conflict && (
            <form action={action} method="post">
              <input name="action" value="resolve_price" type="hidden" />
              <input name="id" value={p.id} type="hidden" />
              <label>
                <input type="checkbox" name="reviewed" required />I resolved the
                conflicting source and billing context; this snapshot is the
                reviewed record
              </label>
              <button>Resolve and verify this snapshot</button>
            </form>
          )}
        </div>
      ))}
      <h2>Affiliate management</h2>
      <p>
        Active links require actual program approval and a current verification
        date. No commission-based editorial ordering is used.
      </p>
      {[null, ...affiliates.rows].map((a, i) => (
        <details className="panel" key={a?.id || "new"}>
          <summary>
            {a
              ? `${a.vendor} / ${a.product} · ${a.active ? "active" : "inactive"}`
              : "Create affiliate record"}
          </summary>
          <form action={action} method="post">
            <input name="action" value="affiliate" type="hidden" />
            {a && <input name="id" value={a.id} type="hidden" />}
            {[
              "vendor",
              "product",
              "destination_url",
              "affiliate_url",
              "disclosure",
            ].map((n) => (
              <Field
                key={n}
                name={n}
                value={a?.[n]}
                required={n !== "affiliate_url"}
                type={n.includes("url") ? "url" : "text"}
              />
            ))}
            <label>
              Program status
              <select
                name="program_status"
                defaultValue={a?.program_status || "pending"}
              >
                {["pending", "approved", "rejected", "suspended"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              <input
                name="approved"
                type="checkbox"
                defaultChecked={a?.approved}
              />
              Program approval independently confirmed
            </label>
            <label>
              <input name="verified" type="checkbox" />
              Destination and disclosure verified now
            </label>
            <label>
              <input name="active" type="checkbox" defaultChecked={a?.active} />
              Activate approved link
            </label>
            <button>Save affiliate record</button>
          </form>
        </details>
      ))}
      <h2>Campaign attribution</h2>
      {campaignMetrics.rows.length ? (
        campaignMetrics.rows.map((m, i) => (
          <p key={i}>
            {m.name} · {m.event}: {m.count} observed retained events
          </p>
        ))
      ) : (
        <p>
          No attributed campaign events yet. Links identify the campaign, never
          an individual recipient.
        </p>
      )}
      <h2>Newsletter campaigns</h2>
      <details className="panel">
        <summary>Compose a reviewed-content campaign</summary>
        <form action={action} method="post">
          <input name="action" value="campaign" type="hidden" />
          <Field name="name" />
          <Field name="subject" />
          <label>
            Kind
            <select name="kind">
              <option value="newsletter">Topic newsletter</option>
              <option value="product">Optional product marketing</option>
              <option value="release">Opt-in release alerts</option>
              <option value="pricing">Opt-in pricing alerts</option>
            </select>
          </label>
          <fieldset>
            <legend>Audience topics</legend>
            {topics.map((t) => (
              <label key={t}>
                <input type="checkbox" name="topics" value={t} />
                {t}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Published source-backed articles</legend>
            {content.rows.map((c) => (
              <label key={c.id}>
                <input type="checkbox" name="content_ids" value={c.id} />
                {c.title}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Pricing alert snapshots (pricing campaigns only)</legend>
            {priceRows.rows.map((p) => (
              <label key={p.id}>
                <input type="checkbox" name="price_ids" value={p.id} />
                {p.product_slug} / {p.plan} · {p.amount} {p.currency} ·{" "}
                {priceState(p)}
              </label>
            ))}
          </fieldset>
          <Field
            name="scheduled_at"
            type="text"
            value={new Date().toISOString()}
          />
          <button>Create campaign draft</button>
        </form>
      </details>
      {campaigns.rows.map((c) => (
        <div className="panel" key={c.id}>
          <h3>
            {c.name} / {c.status}
          </h3>
          <Link href={"/admin/campaigns/" + c.id}>
            Review exact campaign material ↗
          </Link>
          <p>
            {c.subject} · {c.kind} · {c.topics.join(", ")} · scheduled{" "}
            {new Date(c.scheduled_at).toISOString()}
          </p>
          <form action={action} method="post">
            <input name="action" value="campaign_action" type="hidden" />
            <input name="id" value={c.id} type="hidden" />
            <label>
              <input name="reviewed" type="checkbox" />I reviewed the subject,
              articles, intended audience and disclosures
            </label>
            <div className="actions">
              {["queue", "cancel"].map((op) => (
                <button key={op} name="operation" value={op}>
                  {op}
                </button>
              ))}
            </div>
          </form>
        </div>
      ))}
      <h2>Delivery health & local capture</h2>
      <p>
        Capture transport is accepted only outside production on a loopback
        origin. Real delivery separately requires provider credentials, approved
        policies and sending flags.
      </p>
      <form action={action} method="post">
        <button name="action" value="capture">
          Process local capture outbox
        </button>
      </form>
      {failed.rows.map((f) => (
        <p key={f.id}>
          {f.id} · {f.kind} · {f.state} · {f.attempts} attempts
        </p>
      ))}
      {previews.rows.map((p) => (
        <details className="panel" key={p.id}>
          <summary>Captured: {p.envelope.subject}</summary>
          <p>Local capture only — {p.envelope.to}</p>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {p.envelope.text}
          </pre>
          {captureLinks(
            p.envelope.text,
            process.env.APP_URL || "http://localhost:3000",
          ).map((link) => (
            <p key={link.href}>
              <a href={link.href} referrerPolicy="no-referrer">
                {link.label}
              </a>
            </p>
          ))}
          <p>
            Management links are bearer credentials; do not share screenshots or
            logs.
          </p>
        </details>
      ))}
      <h2>Sources & draft intake</h2>
      <Link href="/admin/sources">
        Configure disabled sources, inspect coverage and monitoring health ↗
      </Link>
      <form action={action} method="post">
        <button name="action" value="ingest" disabled>
          Source collection disabled — use offline worker
        </button>
      </form>
      <details className="panel">
        <summary>Create a manual source-backed draft</summary>
        <form action={action} method="post">
          <input name="action" value="create_content" type="hidden" />
          <Field name="title" />
          <Field name="source_url" type="url" />
          <label>
            Category
            <select name="category">
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Source excerpt (untrusted data)
            <textarea
              name="source_excerpt"
              minLength={30}
              maxLength={8000}
              required
            />
          </label>
          <button>Create unpublished draft</button>
        </form>
      </details>
      <h2>Recent audit trail</h2>
      {auditRows.rows.map((a, i) => (
        <p key={i}>
          {new Date(a.created_at).toISOString()} · {a.actor} · {a.action} ·{" "}
          {a.entity}
        </p>
      ))}
      <form action={action} method="post">
        <button name="action" value="revoke_sessions">
          Revoke all my sessions and sign out
        </button>
      </form>
    </div>
  );
}
