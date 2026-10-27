// Explicit local curation import; no fetch, AI, publication or delivery service.
import { readFile } from "node:fs/promises";
import { randomUUID, createHash } from "node:crypto";
import { Pool } from "pg";
import assert from "node:assert/strict";
import { productSchema } from "../src/lib/products";
import { priceSchema } from "../src/lib/pricing";
import { REVIEW_OFF } from "../src/lib/review-policy";

if (process.env.NODE_ENV === "production" || process.env.REVIEW_MODE === "true")
  throw new Error("Owner local workspace only");
for (const key of REVIEW_OFF) process.env[key] = "false";
process.env.REVIEW_MODE = "false";
process.env.EMAIL_TRANSPORT = "capture";
for (const key of ["LLM_API_KEY", "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"])
  process.env[key] = "";
const apply = process.argv.includes("--apply");
if (process.argv.slice(2).some((a) => !["--apply", "--dry-run"].includes(a)))
  throw new Error("Use --dry-run (default) or --apply");
const config = JSON.parse(await readFile(".local/config.json", "utf8"));
const port = Number(process.env.LOCAL_DB_PORT || 55439);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Invalid local PostgreSQL port");
const pool = new Pool({
  host: "127.0.0.1",
  port,
  user: "localdev",
  password: config.password,
  database: "discovery_local",
  connectionTimeoutMillis: 5000,
  options: "-c timezone=UTC -c statement_timeout=15000",
});
const bundle = JSON.parse(
  await readFile("content/official/2026-10-19-starter.json", "utf8"),
);
const actor = "local-official-curation";
const sources = new Map<string, any>(bundle.sources.map((s: any) => [s.id, s]));
const officialHosts = new Set([
  "www.anthropic.com",
  "platform.claude.com",
  "openai.com",
  "developers.openai.com",
  "cursor.com",
  "aider.chat",
]);
for (const source of sources.values()) {
  const url = new URL(source.url);
  assert(
    url.protocol === "https:" &&
      officialHosts.has(url.hostname) &&
      !url.username &&
      !url.password,
  );
  assert.equal(source.checked, bundle.checked);
}
assert.equal(bundle.status, "draft");
assert(new Date(bundle.checked).getTime() <= Date.now());
for (const p of bundle.profiles) {
  productSchema.parse(p);
  assert(
    !p.demo &&
      bundle.profile_sources[p.slug]?.every((id: string) => sources.has(id)),
  );
}
for (const p of bundle.prices) {
  priceSchema.parse({
    ...p,
    source_url: sources.get(p.source)?.url,
    verified: false,
  });
  assert(
    bundle.profiles.some((profile: any) => profile.slug === p.product_slug),
  );
}
for (const r of bundle.releases) {
  assert(sources.has(r.source));
  assert.equal(sources.get(r.source).published, r.announced_at);
  assert(r.claims.every((c: any) => r.source_excerpt.includes(c.quote)));
}
const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [bundle.id]);
  const tables = (
    await client.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
    )
  ).rows.map((r) => r.tablename);
  async function snapshot() {
    const state = new Map<string, string[]>();
    for (const table of tables) {
      assert(/^[a-z_]+$/.test(table));
      state.set(
        table,
        (
          await client.query(
            `SELECT md5(row_to_json(t)::text) AS digest FROM "${table}" t ORDER BY digest`,
          )
        ).rows.map((r) => r.digest),
      );
    }
    return state;
  }
  const before = await snapshot();
  const inserted = { profiles: 0, releases: 0, prices: 0 };
  async function audit(entity: string, kind: string, refs: string[]) {
    await client.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,'official_draft_import',$2,$3)",
      [
        actor,
        entity,
        JSON.stringify({
          bundle: bundle.id,
          kind,
          checked: bundle.checked,
          sources: refs.map((id) => sources.get(id).url),
          publication: false,
        }),
      ],
    );
  }
  for (const profile of bundle.profiles) {
    const prior = (
      await client.query("SELECT * FROM products WHERE slug=$1 FOR UPDATE", [
        profile.slug,
      ])
    ).rows[0];
    if (prior) {
      assert.deepEqual(
        prior.record,
        profile,
        "Existing profile differs; no overwrite: " + profile.slug,
      );
      assert(
        !prior.is_demo && !prior.verified_at && !prior.archived,
        "Existing profile must remain draft",
      );
      continue;
    }
    await client.query(
      "INSERT INTO products(slug,record,verified_at,is_demo) VALUES($1,$2,null,false)",
      [profile.slug, JSON.stringify(profile)],
    );
    await audit(profile.slug, "profile", bundle.profile_sources[profile.slug]);
    inserted.profiles++;
  }
  for (const r of bundle.releases) {
    const url = sources.get(r.source).url;
    const prior = (
      await client.query(
        "SELECT * FROM content WHERE slug=$1 OR source_url=$2 FOR UPDATE",
        [r.slug, url],
      )
    ).rows;
    if (prior.length) {
      assert.equal(prior.length, 1);
      const row = prior[0];
      for (const field of [
        "slug",
        "title",
        "vendor",
        "category",
        "source_excerpt",
        "summary",
        "implications",
        "alternatives",
        "key_changes",
      ])
        assert.equal(
          row[field],
          r[field],
          "Existing release differs; refusing overwrite",
        );
      assert.equal(row.source_url, url);
      assert.equal(row.announced_at.toISOString().slice(0, 10), r.announced_at);
      assert(
        row.status === "draft" &&
          !row.is_demo &&
          !row.verified_at &&
          !row.published_at,
      );
      continue;
    }
    const id = randomUUID();
    await client.query(
      "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,implications,alternatives,key_changes,announced_at,status,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',false)",
      [
        id,
        r.slug,
        r.title,
        r.vendor,
        r.category,
        url,
        createHash("sha256").update(r.source_excerpt).digest("hex"),
        r.source_excerpt,
        r.summary,
        r.implications,
        r.alternatives,
        r.key_changes,
        r.announced_at,
      ],
    );
    await client.query(
      "INSERT INTO content_evidence(content_id,claims,flags) VALUES($1,$2,$3)",
      [
        id,
        JSON.stringify(r.claims),
        [
          "Manually curated; owner editorial approval pending",
          "Historical announcement; recheck current availability",
          "Source hash covers short excerpt only",
        ],
      ],
    );
    await audit(id, "release", [r.source]);
    inserted.releases++;
  }
  for (const p of bundle.prices) {
    const url = sources.get(p.source).url;
    const prior = (
      await client.query(
        "SELECT * FROM pricing_snapshots WHERE product_slug=$1 AND plan=$2 AND observed_at::date=$3::date FOR UPDATE",
        [p.product_slug, p.plan, p.observed_at],
      )
    ).rows;
    if (prior.length) {
      assert.equal(prior.length, 1, "Ambiguous prior price; refusing import");
      const row = prior[0];
      assert.equal(Number(row.amount), p.amount);
      for (const field of ["currency", "unit", "note"])
        assert.equal(row[field], p[field]);
      assert.equal(row.source_url, url);
      assert(
        !row.is_demo && !row.verified_at && !row.conflict,
        "Existing price must remain pending review",
      );
      continue;
    }
    const id = randomUUID();
    await client.query(
      "INSERT INTO pricing_snapshots(id,product_slug,plan,amount,currency,unit,source_url,observed_at,verified_at,note,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,null,$9,false)",
      [
        id,
        p.product_slug,
        p.plan,
        p.amount,
        p.currency,
        p.unit,
        url,
        p.observed_at,
        p.note,
      ],
    );
    await audit(id, "price", [p.source]);
    inserted.prices++;
  }
  const after = await snapshot();
  const appendOnly = new Set([
    "products",
    "content",
    "content_evidence",
    "pricing_snapshots",
    "audit",
  ]);
  for (const [table, digests] of before) {
    const current = after.get(table)!;
    if (!appendOnly.has(table))
      assert.deepEqual(current, digests, table + " must be unchanged");
    else {
      const counts = new Map<string, number>();
      for (const digest of current)
        counts.set(digest, (counts.get(digest) || 0) + 1);
      for (const digest of digests) {
        assert(
          (counts.get(digest) || 0) > 0,
          table + " existing rows must be unchanged",
        );
        counts.set(digest, counts.get(digest)! - 1);
      }
    }
  }
  await client.query(apply ? "COMMIT" : "ROLLBACK");
  console.log(
    JSON.stringify({
      mode: apply ? "applied" : "dry-run-rolled-back",
      bundle: bundle.id,
      inserted,
      existingRowsUnchanged: true,
      privateTablesUnchanged: true,
      allNewItemsDraft: true,
      servicesEnabled: false,
    }),
  );
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  client.release();
  await pool.end();
}
