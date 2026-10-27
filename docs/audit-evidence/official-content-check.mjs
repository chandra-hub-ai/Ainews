// Read-only owner-workspace checks; run with scripts/review-http-guard.mjs.
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { Pool } from "pg";
const bundle = JSON.parse(
  await readFile("content/official/2026-10-19-starter.json", "utf8"),
);
const config = JSON.parse(await readFile(".local/config.json", "utf8"));
const pool = new Pool({
  host: "127.0.0.1",
  port: Number(process.env.LOCAL_DB_PORT || 55439),
  database: "discovery_local",
  user: "localdev",
  password: config.password,
  connectionTimeoutMillis: 5000,
  options: "-c timezone=UTC -c statement_timeout=15000",
});
const c = await pool.connect();
let routes = 0;
try {
  await c.query("BEGIN READ ONLY");
  const profiles = (
    await c.query(
      "SELECT slug,record,verified_at,is_demo,archived FROM products WHERE slug=ANY($1)",
      [bundle.profiles.map((p) => p.slug)],
    )
  ).rows;
  assert.equal(profiles.length, 4);
  for (const p of profiles) {
    assert(!p.verified_at && !p.is_demo && !p.archived);
    assert.deepEqual(
      p.record,
      bundle.profiles.find((r) => r.slug === p.slug),
    );
  }
  const releases = (
    await c.query(
      "SELECT slug,status,is_demo,published_at,verified_at,announced_at,source_url FROM content WHERE slug=ANY($1)",
      [bundle.releases.map((r) => r.slug)],
    )
  ).rows;
  assert.equal(releases.length, 2);
  for (const r of releases) {
    assert(
      r.status === "draft" && !r.is_demo && !r.verified_at && !r.published_at,
    );
    assert.equal(
      r.announced_at.toISOString().slice(0, 10),
      bundle.releases.find((d) => d.slug === r.slug).announced_at,
    );
  }
  const prices = (
    await c.query(
      "SELECT * FROM pricing_snapshots WHERE product_slug=ANY($1) AND observed_at::date=$2::date",
      [["gpt-5-4", "claude-sonnet-4-6"], bundle.checked],
    )
  ).rows;
  assert.equal(prices.length, 4);
  for (const r of prices) {
    assert(!r.verified_at && !r.is_demo && !r.conflict);
    const p = bundle.prices.find(
      (p) => p.product_slug === r.product_slug && p.plan === r.plan,
    );
    assert(p);
    assert.equal(Number(r.amount), p.amount);
    assert.equal(r.currency, p.currency);
    assert.equal(r.unit, p.unit);
    assert.equal(
      r.source_url,
      bundle.sources.find((s) => s.id === p.source).url,
    );
  }
  await c.query("ROLLBACK");
  const base = "http://127.0.0.1:3000";
  async function get(path, status) {
    const res = await fetch(base + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(res.status, status, path);
    routes++;
    return res.text();
  }
  for (const p of bundle.profiles) await get("/products/" + p.slug, 404);
  for (const r of bundle.releases) await get("/releases/" + r.slug, 404);
  for (const slug of ["gpt-5-4", "claude-sonnet-4-6"])
    await get("/pricing/" + slug, 404);
  const products = await get("/products", 200),
    compare = await get("/compare", 200),
    reading = await get("/releases", 200),
    pricing = await get("/pricing", 200);
  for (const p of bundle.profiles) {
    assert(!products.includes('href="/products/' + p.slug + '"'));
    assert(!compare.includes('value="' + p.slug + '"'));
    assert(!pricing.includes('href="/pricing/' + p.slug + '"'));
  }
  for (const r of bundle.releases)
    assert(!reading.includes('href="/releases/' + r.slug + '"'));
  const newsletter = await get("/newsletter", 200);
  assert(!newsletter.includes('type="email"'));
  const report = {
    passed: true,
    bundle: bundle.id,
    profiles: profiles.length,
    releaseDrafts: releases.length,
    unverifiedPrices: prices.length,
    readOnlyHttpChecks: routes,
    allNewRecordsUnpublished: true,
    publicListingsExcludeDrafts: true,
    noEmailForm: true,
    evidence:
      "Database read-only transaction and local HTTP assertions; browser interactions not tested.",
  };
  await writeFile(
    "docs/audit-evidence/official-content-results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  c.release();
  await pool.end();
}
