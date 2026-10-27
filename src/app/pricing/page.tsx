import { formatAmount } from "@/lib/format";
import Link from "next/link";
import { catalog } from "@/lib/products";
import { configured } from "@/lib/db";
import { prices, priceState } from "@/lib/pricing";
import { Breadcrumbs, dateLabel } from "../Reader";
import { pageMetadata } from "@/lib/seo";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata(
  "AI pricing observations",
  "Dated pricing observations and historical changes, with billing units, source evidence and review states.",
  "/pricing",
);
export default async function Page() {
  const products = await catalog();
  const observations = await Promise.all(
    products.map(async (p) => ({
      product: p,
      rows: configured() ? await prices(p.slug) : [],
    })),
  );
  return (
    <div className="page">
      <Breadcrumbs items={[{ label: "Pricing" }]} />
      <h1>Pricing evidence, with dates</h1>
      <p className="lede">
        Check what was observed, when it was observed and what the billing unit
        means. This is a limited record of observations, not a live or
        comprehensive price list.
      </p>
      <div className="notice">
        <strong>How to read the states</strong>
        <p>
          Verified means the observation was reviewed and is no more than seven
          days old; it is not a current-price guarantee. Stale means older than
          seven days. Unverified means review is missing. Conflict means
          observations disagree. Check the source before purchasing.
        </p>
      </div>
      <div className="reader-grid two">
        {observations.map(({ product: p, rows }) => (
          <article className="reader-card" key={p.slug}>
            {p.demo && (
              <span className="demo-badge">Fictional demo pricing</span>
            )}
            <h2>
              <Link href={"/pricing/" + p.slug}>{p.name}</Link>
            </h2>
            {p.demo && (
              <p>Synthetic amounts for local review; no actual offer.</p>
            )}
            {rows.length ? (
              <>
                <p>
                  Recently recorded observations (including historical or
                  unresolved evidence):
                </p>
                <ul className="price-observations">
                  {rows.slice(0, 3).map((r) => (
                    <li key={r.id}>
                      <strong>
                        {r.plan}: {formatAmount(r.amount)} {r.currency} /{" "}
                        {r.unit}
                      </strong>
                      <span>
                        Observed {dateLabel(r.observed_at)} · {priceState(r)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>No numeric price observation is available. {p.pricing}.</p>
            )}
            <div className="card-links">
              <Link href={"/pricing/" + p.slug}>History & sources →</Link>
              <Link href={"/products/" + p.slug}>Tool profile →</Link>
            </div>
          </article>
        ))}
      </div>
      {!products.length && (
        <p>
          No tool pricing records are available.{" "}
          <Link href="/topics">Explore topics →</Link>
        </p>
      )}
      <p>
        <Link href="/analysis/read-ai-pricing">
          How to evaluate total cost →
        </Link>
      </p>
    </div>
  );
}
