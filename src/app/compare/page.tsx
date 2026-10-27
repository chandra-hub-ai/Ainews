import Link from "next/link";
import { Breadcrumbs } from "../Reader";
import { catalog } from "@/lib/products";
import { entityDetails } from "@/lib/data/store";
import {
  comparisonJourney,
  comparisonHref,
  type JourneyQuery,
} from "@/lib/comparison-journey";
import ComparisonCards, { EvidenceHelp } from "../components/ComparisonCards";
import DataEvidence from "../DataEvidence";
import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata(
  "Compare models and tools",
  "Compare two or three profiles using dated evidence, workflow fit, limitations and pricing conditions. No overall rankings.",
  "/compare",
);
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<JourneyQuery>;
}) {
  const all = (await catalog()).filter((p) => !p.demo),
    query = await searchParams;
  const s = comparisonJourney(all, query);
  const items = await Promise.all(
    s.selected.map(async (profile) => ({
      profile,
      entity: profile.entity_type ? await entityDetails(profile.slug) : null,
    })),
  );
  return (
    <div className="page comparison-page">
      <Breadcrumbs items={[{ label: "Compare" }]} />
      <div className="eyebrow">SAVAN / DATA &amp; COMPARISONS</div>
      <h1>Choose what to evaluate next.</h1>
      <p className="lede">
        Compare two or three models or tools by workflow, limitations and
        evidence. Coverage is limited; there is no universal winner.
      </p>
      <form
        className="directory-filter"
        method="get"
        action="/compare"
        key={s.type + ":" + s.provider}
      >
        <label>
          Entity type
          <select name="type" defaultValue={s.type}>
            <option value="tool">Tools</option>
            <option value="model">Models</option>
            <option value="all">Models and tools — different purposes</option>
          </select>
        </label>
        <label>
          Provider
          <select name="provider" defaultValue={s.provider}>
            <option value="">All providers</option>
            {s.providers.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <button>Apply filters</button>
        <Link href="/compare?left=&right=">Reset all selections</Link>
      </form>
      <section aria-labelledby="comparison-selection">
        <h2 id="comparison-selection">
          Your comparison · {s.selected.length} of 3 selected
        </h2>
        <form
          className="comparison-picker"
          method="get"
          action="/compare"
          key={JSON.stringify([s.slugs, s.type, s.provider])}
        >
          <input type="hidden" name="type" value={s.type} />
          <input type="hidden" name="provider" value={s.provider} />
          {["left", "right", "third"].map((side, i) => (
            <label key={side} htmlFor={"compare-" + side}>
              {
                ["First profile", "Second profile", "Third profile (optional)"][
                  i
                ]
              }
              <select
                id={"compare-" + side}
                name={side}
                defaultValue={s.slugs[i] || ""}
              >
                <option value="">Choose a profile</option>
                {s.slugs[i] &&
                  !s.available.some((p) => p.slug === s.slugs[i]) && (
                    <option value={s.slugs[i]}>
                      Unavailable selection — choose another
                    </option>
                  )}
                {s.available.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} — {p.vendor}
                    {p.demo ? " — fictional demo" : ""}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button>Compare selected profiles</button>
        </form>
        <p role="status">
          {s.selected.length
            ? `Selected: ${s.selected.map((p) => p.name).join(", ")}.`
            : "No profiles selected."}{" "}
          Selections stay in this URL for refresh, sharing and browser Back.
        </p>
        {s.errors.map((error) => (
          <p className="notice" role="status" key={error}>
            {error}
          </p>
        ))}
        {s.selected.length === 0 && (
          <p>
            Choose two or three available profiles.{" "}
            <Link href="/products">Browse models and tools →</Link>
          </p>
        )}
        {s.selected.length === 1 && (
          <p>
            Choose a second profile to compare. You can review your current
            selection below.
          </p>
        )}
      </section>
      {s.crossType && (
        <p className="notice">
          This comparison includes a model and a tool. A tool can use multiple
          models; compare purpose and workflow boundaries rather than treating
          them as interchangeable alternatives.
        </p>
      )}
      {s.selected.some((p) => p.demo) && (
        <p className="notice">
          <strong>FICTIONAL DEMO COMPARISON.</strong> These labeled records are
          synthetic; no actual vendor, offer or performance result is implied.
        </p>
      )}
      <EvidenceHelp />
      {items.length > 0 && (
        <ComparisonCards
          items={items}
          slugs={s.slugs}
          type={s.type}
          provider={s.provider}
        />
      )}
      <details className="comparison-help">
        <summary>Unreported measurements and evaluation context</summary>
        <p>
          Context-window limits, task success rates, latency, throughput and
          variability are not supplied as a consistent, reviewed dataset across
          these selections. They are not assumed to be zero or directly
          comparable. Inspect each record’s dated evidence before choosing a
          pilot. No unrelated measurements are normalized into percentages.
        </p>
      </details>
      {items.map(
        (item) =>
          item.entity && (
            <DataEvidence key={item.profile.slug} entity={item.entity} />
          ),
      )}
      <p>
        <Link href="/products">Explore alternatives →</Link>
        {" · "}
        <Link href="/analysis/choose-a-coding-assistant">
          Plan your own evaluation →
        </Link>
        {" · "}
        <Link href={comparisonHref([])}>Clear comparison →</Link>
      </p>
    </div>
  );
}
