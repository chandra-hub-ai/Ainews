import Link from "next/link";
import { notFound } from "next/navigation";
import {
  dataPreviewAllowed,
  listEntities,
  entityDetails,
} from "@/lib/data/store";
import { comparable } from "@/lib/data/schema";
import DataEvidence from "../DataEvidence";
import ComparisonCards, { EvidenceHelp } from "../components/ComparisonCards";
import { comparisonJourney, type JourneyQuery } from "@/lib/comparison-journey";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "SYNTHETIC LOCAL Data & Comparisons preview",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<
    JourneyQuery & {
      q?: string;
      category?: string;
      entity?: string;
      vendor?: string;
    }
  >;
}) {
  if (!dataPreviewAllowed()) notFound();
  const q = await searchParams;
  const all = await listEntities({ scope: "preview", limit: 50 });
  const list = await listEntities({
    scope: "preview",
    q: q.q,
    type: typeof q.type === "string" && q.type !== "all" ? q.type : undefined,
    vendor: q.vendor,
    category: q.category,
    limit: 50,
  });
  const selected = q.entity ? await entityDetails(q.entity, "preview") : null;
  if (q.entity && !selected) notFound();
  const profiles = all.map((e) => ({
    ...e.profile,
    entity_type: e.identity.type,
    exact_version: e.identity.exact_version,
    demo: e.demo,
  }));
  const s = comparisonJourney(profiles, { ...q, type: q.type || "model" });
  const items = s.selected.map((profile) => ({
    profile,
    entity: all.find((e) => e.slug === profile.slug)!,
  }));
  return (
    <div className="page comparison-page">
      <h1>Data &amp; Comparisons</h1>
      <aside className="notice">
        <strong>SYNTHETIC LOCAL PREVIEW — NOT PUBLIC DATA</strong>
        <p>
          Fictional entities, prices and evaluations. No vendor facts, rankings,
          verified permissions or actual Savan evaluations are implied. No
          source is fetched.
        </p>
      </aside>
      <form method="get" className="directory-filter">
        <label>
          Name, alias, vendor or use case
          <input name="q" type="search" defaultValue={q.q} maxLength={160} />
        </label>
        <label>
          Entity type
          <select
            name="type"
            defaultValue={typeof q.type === "string" ? q.type : ""}
          >
            <option value="">Models and tools</option>
            <option value="model">Models</option>
            <option value="tool">Tools</option>
            <option value="all">Cross-type comparison</option>
          </select>
        </label>
        <label>
          Vendor
          <select name="vendor" defaultValue={q.vendor}>
            <option value="">All vendors</option>
            {[...new Set(all.map((e) => e.profile.vendor))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Category
          <select name="category" defaultValue={q.category}>
            <option value="">All categories</option>
            {[...new Set(all.flatMap((e) => e.identity.categories))].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        </label>
        <button>Apply filters</button>
        <Link href="/data-preview">Reset</Link>
      </form>
      <p role="status">
        {list.length} matching profiles · Limited demonstration coverage
      </p>
      <ul className="directory-results">
        {list.map((e) => (
          <li key={e.slug}>
            <h2>
              <Link href={"/data-preview?entity=" + e.slug}>
                {e.profile.name}
              </Link>
            </h2>
            <p>
              {e.identity.type} · {e.profile.vendor} · Version{" "}
              {e.identity.exact_version ?? "Not established"}
            </p>
            <p>{e.profile.fit}</p>
            <Link href={"/data-preview?entity=" + e.slug}>
              Profile and history →
            </Link>
          </li>
        ))}
      </ul>
      {!list.length && (
        <p>No matching profiles. Reset filters to start again.</p>
      )}
      {!selected && (
        <>
          <h2>Your comparison · {s.selected.length} of 3 selected</h2>
          <form
            method="get"
            className="comparison-picker"
            key={JSON.stringify([s.slugs, s.type])}
          >
            <label>
              Compare entity type
              <select name="type" defaultValue={s.type}>
                <option value="model">Models</option>
                <option value="tool">Tools</option>
                <option value="all">
                  Models and tools — different purposes
                </option>
              </select>
            </label>
            {["left", "right", "third"].map((side, index) => (
              <label key={side}>
                {
                  [
                    "First profile",
                    "Second profile",
                    "Third profile (optional)",
                  ][index]
                }
                <select name={side} defaultValue={s.slugs[index] || ""}>
                  <option value="">Choose a profile</option>
                  {profiles.map((e) => (
                    <option key={e.slug} value={e.slug}>
                      {e.name} — {e.entity_type}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button>Compare selected profiles</button>
            <Link href="/data-preview?left=&right=">Reset comparison</Link>
          </form>
          <p role="status">
            Selected: {s.selected.map((p) => p.name).join(", ") || "None"}.
            Select two or three; choices are preserved in the URL.
          </p>
          {s.errors.map((error) => (
            <p role="status" key={error}>
              {error}
            </p>
          ))}
          {s.crossType && (
            <p className="notice">
              Models and tools serve different purposes and are not
              interchangeable. Compare workflow suitability, not relative
              performance.
            </p>
          )}
          {s.selected.length === 1 && (
            <p>Choose a second compatible profile to compare.</p>
          )}
          <EvidenceHelp />
          {items.length > 0 && (
            <ComparisonCards
              items={items}
              slugs={s.slugs}
              type={s.type}
              path="/data-preview"
            />
          )}
          {items.length >= 2 && (
            <p>
              {(() => {
                const a = items[0].entity.observations.filter(
                    (o) => o.payload.kind === "evaluation",
                  ),
                  b = items[1].entity.observations.filter(
                    (o) => o.payload.kind === "evaluation",
                  );
                return a.some((x) =>
                  b.some((y) => comparable(x.payload, y.payload)),
                )
                  ? "Some protocol fields match; inspect conditions before interpretation. No scores are combined."
                  : "Evaluation results are not directly comparable, or required evidence is missing. No combined score.";
              })()}
            </p>
          )}
          {items.map((e) => (
            <DataEvidence key={e.profile.slug} entity={e.entity} />
          ))}
        </>
      )}
      {selected && (
        <article>
          <h2>Selected profile</h2>
          <ComparisonCards
            items={[
              {
                profile: {
                  ...selected.profile,
                  entity_type: selected.identity.type,
                  demo: true,
                  exact_version: selected.identity.exact_version,
                },
                entity: selected,
              },
            ]}
            single
            path="/data-preview"
          />
          <DataEvidence entity={selected} />
        </article>
      )}
    </div>
  );
}
