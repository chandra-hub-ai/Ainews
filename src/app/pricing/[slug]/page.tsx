import { formatAmount } from "@/lib/format";
import DataEvidence from "@/app/DataEvidence";
import { entityDetails } from "@/lib/data/store";
import Link from "next/link";
import { Breadcrumbs, dateLabel, TableRegion } from "../../Reader";
import { notFound } from "next/navigation";
import { catalog } from "@/lib/products";
import { configured } from "@/lib/db";
import { prices, priceState } from "@/lib/pricing";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = (await catalog()).find((p) => p.slug === slug);
  return pageMetadata(
    p ? p.name + " pricing history" : "Unavailable pricing",
    "Reviewed price observations, billing units and freshness. No invented prices.",
    "/pricing/" + slug,
  );
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = (await catalog()).find((p) => p.slug === slug);
  if (!p) notFound();
  const entity = p.entity_type ? await entityDetails(slug) : null;
  const rows = configured() && !entity ? await prices(slug) : [];
  return (
    <div className="page">
      <Breadcrumbs
        items={[{ label: "Pricing", href: "/pricing" }, { label: p.name }]}
      />
      <h1>{p.name}: pricing history</h1>
      {p.demo && (
        <div className="notice">
          <strong>FICTIONAL DEMO PRICING</strong>
          <p>
            All amounts and observations below are synthetic. They do not
            describe an actual product, plan or offer.
          </p>
        </div>
      )}
      <p className="lede">
        Snapshots retain the exact plan, currency and billing unit. Different
        units are not interchangeable. Confirm current vendor terms before
        purchasing.
      </p>
      {entity && <DataEvidence entity={entity} />}
      {rows.length ? (
        <TableRegion id="pricing-history" label="Pricing history">
          <table>
            <caption>
              Dated price observations — not live quotes; recently recorded
              first
            </caption>
            <thead>
              <tr>
                <th scope="col">Plan</th>
                <th scope="col">Amount / unit</th>
                <th scope="col">Observed / reviewed</th>
                <th scope="col">Review state</th>
                <th scope="col">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.is_demo && <span className="demo-badge">DEMO</span>}{" "}
                    {r.plan}
                  </td>
                  <td>
                    {formatAmount(r.amount)} {r.currency} / {r.unit}
                  </td>
                  <td>
                    <time dateTime={dateLabel(r.observed_at)}>
                      {dateLabel(r.observed_at)}
                    </time>
                    <p>Review: {dateLabel(r.verified_at)}</p>
                  </td>
                  <td>{priceState(r)}</td>
                  <td>
                    <a
                      href={
                        r.is_demo ? "/demo/sources/" + p.slug : r.source_url
                      }
                    >
                      {r.is_demo
                        ? "Fictional demo reference ↗"
                        : "Official reference ↗"}
                    </a>
                    <p>{r.note}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableRegion>
      ) : (
        <div className="empty">
          No numeric pricing snapshot has completed review. No price is inferred
          or fabricated.
        </div>
      )}
      <h2>What these observations mean</h2>
      <p>
        Verified observations were reviewed and are within the seven-day
        freshness window. They are not guaranteed current offers. Unverified
        observations have not completed review; conflicts require source
        reconciliation. All rows retain their historical observation dates.
      </p>
      <p>
        A snapshot becomes stale after seven days. Conflicting observations stay
        flagged until an editor resolves the source and billing context.
      </p>
      <a className="button" href={p.demo ? "/demo/sources/" + p.slug : p.url}>
        {p.demo
          ? "Inspect fictional source and pricing ↗"
          : "Check vendor pricing and terms ↗"}
      </a>
      <p>
        <Link href={"/products/" + p.slug}>
          Back to {p.name}'s tool profile →
        </Link>
        {" · "}
        <Link href="/pricing">All pricing observations →</Link>
      </p>
    </div>
  );
}
