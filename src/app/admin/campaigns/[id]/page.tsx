import Link from "next/link";
import { notFound } from "next/navigation";
import { admin } from "@/lib/security";
import { campaignReview } from "@/lib/campaigns";
import { priceState } from "@/lib/pricing";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Review campaign",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <Link href="/admin">Sign in to review this campaign</Link>
      </div>
    );
  }
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) notFound();
  let review;
  try {
    review = await campaignReview(id);
  } catch {
    return (
      <div className="page">
        <h1>Campaign material requires review.</h1>
        <p>
          One or more selected records are missing, unpublished, stale or
          conflicted. Review them at the editorial desk before approving a
          campaign.
        </p>
        <Link href="/admin/operations">Return to operations</Link>
      </div>
    );
  }
  const c = review.campaign;
  const articles = { rows: c.kind === "pricing" ? [] : review.records };
  const prices = { rows: c.kind === "pricing" ? review.records : [] };
  return (
    <div className="page prose">
      <div className="eyebrow">CAMPAIGN REVIEW / {c.status}</div>
      <h1>{c.name}</h1>
      <div className="notice">
        Review the subject, exact current source material, audience and
        disclosures before approval. Delivery rechecks article versions and
        price freshness; changes hold the campaign for review. No recipient
        tokens are displayed in this preview.
      </div>
      <h2>Subject: {c.subject}</h2>
      <p>
        Audience: {c.kind} · topics {c.topics.join(", ")} · scheduled{" "}
        {new Date(c.scheduled_at).toISOString()}
      </p>
      {articles.rows.map((a) => (
        <article className="panel" key={a.id}>
          <small>
            {a.status} · revision {a.version} · checked{" "}
            {a.verified_at
              ? new Date(a.verified_at).toISOString()
              : "not verified"}
          </small>
          <h2>{a.title}</h2>
          <p>{a.summary}</p>
          <p>
            <Link href={"/releases/" + a.slug}>Reader page ↗</Link> ·{" "}
            <a href={a.is_demo ? "/demo/sources/" + a.slug : a.source_url}>
              {a.is_demo ? "Fictional demo source ↗" : "Official source ↗"}
            </a>
          </p>
        </article>
      ))}
      {prices.rows.map((p) => (
        <article className="panel" key={p.id}>
          <small>
            {priceState(p)} · observed{" "}
            {new Date(p.observed_at).toISOString().slice(0, 10)}
          </small>
          <h2>
            {p.product_slug} / {p.plan}
          </h2>
          <p>
            {p.amount} {p.currency} per {p.unit}. {p.note}
          </p>
          <a
            href={p.is_demo ? "/demo/sources/" + p.product_slug : p.source_url}
          >
            {p.is_demo
              ? "Fictional demo price source ↗"
              : "Official price source ↗"}
          </a>
        </article>
      ))}
      <p>
        Footer: Savan LLC; approved business mailing address;
        preference/unsubscribe link and one-click unsubscribe headers. Actual
        identity and sending setup are checked before live delivery.
      </p>
      <form action="/api/admin/operations" method="post">
        <input name="action" value="campaign_action" type="hidden" />
        <input name="id" value={c.id} type="hidden" />
        <input name="review_hash" value={review.reviewHash} type="hidden" />
        <label>
          <input name="reviewed" type="checkbox" required />I reviewed the
          subject, source material, audience and disclosures
        </label>
        <button name="operation" value="approve">
          Approve draft for queuing
        </button>
      </form>
      <p>
        <Link href="/admin/operations">Return to operations ↗</Link>
      </p>
    </div>
  );
}
