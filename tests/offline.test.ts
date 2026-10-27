import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, readdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import {
  bundleSchema,
  stableId,
  documentDigest,
} from "../src/lib/offline/schema";
import { prepareDrafts, runWorker } from "../content-worker/worker";
import { starterBundle } from "../src/lib/offline/starter";
import {
  previewBundle,
  applyBundle,
  rollbackBundle,
  reviewRevision,
  releaseRevision,
  readDocuments,
} from "../src/lib/offline/store";
import { searchContent, rebuildSearch } from "../src/lib/offline/search";
import { editorial } from "../src/lib/editorial";
import { releases } from "../src/lib/content";
import { catalog, saveProduct } from "../src/lib/products";
import { platformEntries } from "../src/lib/decisions/fixtures";
import { entityDetails } from "../src/lib/data/store";
const enabled =
  process.env.TEST_DATABASE_URL &&
  new URL(process.env.TEST_DATABASE_URL).pathname === "/discovery_product_test";
after(async () => {
  if (enabled) await db().end();
});
test("shared schema and deterministic worker retain provenance and flag unsupported claims without verification", async () => {
  const raw = JSON.parse(
    await readFile("content-worker/fixtures/permitted-synthetic.json", "utf8"),
  );
  const b = prepareDrafts(raw);
  assert.deepEqual(prepareDrafts(raw), b);
  assert(b.documents[0].synthetic);
  assert.equal(b.documents[0].claims[0].verified_on, null);
  assert.equal(b.documents[0].sources[0].observed_on, null);
  assert(b.documents[0].gaps.length);
  raw.candidates[0].claims[0].quote = "not in retained evidence";
  assert(
    prepareDrafts(raw).documents[0].gaps.some((g) => g.includes("not present")),
  );
  raw.sources[0].permission = "restricted";
  assert.throws(() => prepareDrafts(raw));
  assert(
    !bundleSchema.safeParse({ ...b, password: "must-not-be-content" }).success,
  );
});
test("worker runs independently with networking and server startup forbidden, records failures and bounded retries", async () => {
  const dir = await mkdtemp(join(tmpdir(), "savan-worker-qa-"));
  const child = spawn(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "--eval",
      `import net from 'node:net';net.Server.prototype.listen=function(){throw Error('No web server may start')};globalThis.fetch=()=>{throw Error('No network permitted')};const {runWorker}=await import('./content-worker/worker.ts');await runWorker('content-worker/fixtures/permitted-synthetic.json','prepare',{directory:${JSON.stringify(dir)}});const {starterBundle}=await import('./src/lib/offline/starter.ts');const{writeFile}=await import('node:fs/promises');const source=${JSON.stringify(join(dir, "genuine.json"))};await writeFile(source,JSON.stringify(await starterBundle()));await runWorker(source,'prepare',{directory:${JSON.stringify(dir)}});`,
    ],
    {
      env: { ...process.env, DATABASE_URL: "", APP_URL: "" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let errors = "";
  child.stderr.on("data", (b) => (errors += b));
  await new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0 ? resolve() : reject(Error(errors)),
    );
  });
  const again = await runWorker(
    "content-worker/fixtures/permitted-synthetic.json",
    "prepare",
    { directory: dir },
  );
  assert(again.reused);
  assert.equal(again.attempts, 1);
  assert(
    bundleSchema.safeParse(JSON.parse(await readFile(again.output, "utf8")))
      .success,
  );
  const invalid = join(dir, "bad.json");
  await writeFile(invalid, "{bad");
  for (let i = 0; i < 3; i++)
    await assert.rejects(
      runWorker(invalid, "prepare", { directory: dir, retry: i > 0 }),
    );
  await assert.rejects(
    runWorker(invalid, "prepare", { directory: dir, retry: true }),
    /three-attempt/,
  );
  const records = await readdir(join(dir, "runs"));
  assert.equal(records.length, 3);
  await writeFile(
    invalid,
    await readFile("content-worker/fixtures/permitted-synthetic.json"),
  );
  assert.equal(
    (await runWorker(invalid, "prepare", { directory: dir })).outcome,
    "complete",
  );
});
test("retained official starter and learning adapters cover every supported type without new source checks", async () => {
  const b = await starterBundle();
  assert(b.documents.every((d) => !d.synthetic));
  for (const k of [
    "update",
    "analysis",
    "tool",
    "model",
    "pricing",
    "glossary",
    "guide",
    "path",
  ])
    assert(
      b.documents.some((d) => d.kind === k),
      k,
    );
  assert(b.documents.every((d) => d.gaps.length > 0));
  assert(
    b.documents.flatMap((d) => d.claims).every((c) => c.verified_on === null),
  );
  assert(b.documents.some((d) => d.aliases.includes("MCP")));
});
test(
  "imports dry-run, apply atomically, reject conflicts and preserve released revisions across rollback",
  { skip: !enabled },
  async () => {
    const bundle = await starterBundle();
    const p = await previewBundle(bundle, "qa-editor");
    assert(p.report.every((r) => r.state === "addition"));
    await applyBundle(p.id, "qa-editor");
    assert((await applyBundle(p.id, "qa-editor")).unchanged);
    const unchanged = await previewBundle(bundle, "qa-editor");
    assert(unchanged.report.every((r) => r.state === "unchanged"));
    const original = bundle.documents[0];
    await db().query(
      "UPDATE offline_documents SET released_id=$2 WHERE id=$1",
      [original.id, original.revision_id],
    );
    const modified = structuredClone(original);
    modified.revision_id = randomUUID();
    modified.previous_revision = original.revision_id;
    modified.title += " replacement private draft";
    delete modified.content_hash;
    const next = { ...bundle, id: randomUUID(), documents: [modified] };
    const bad = await previewBundle(
      { ...next, documents: [{ ...modified, previous_revision: null }] },
      "qa-editor",
    );
    assert(bad.report.some((r) => r.state === "conflict"));
    await assert.rejects(applyBundle(bad.id, "qa-editor"));
    const p2 = await previewBundle(next, "qa-editor");
    await applyBundle(p2.id, "qa-editor");
    assert.equal(
      (
        await db().query(
          "SELECT released_id FROM offline_documents WHERE id=$1",
          [original.id],
        )
      ).rows[0].released_id,
      original.revision_id,
    );
    await rollbackBundle(p2.id, "qa-editor");
    assert.equal(
      (
        await db().query(
          "SELECT candidate_id FROM offline_documents WHERE id=$1",
          [original.id],
        )
      ).rows[0].candidate_id,
      original.revision_id,
    );
    await assert.rejects(
      db().query("UPDATE offline_revisions SET document='{}' WHERE id=$1", [
        original.revision_id,
      ]),
      /immutable/,
    );
    await reviewRevision(
      original.revision_id,
      "qa-editor",
      "allowed",
      "Local review does not verify source claims or release anything.",
    );
    const reviewBefore = (
      await db().query("SELECT review FROM offline_revisions WHERE id=$1", [
        original.revision_id,
      ])
    ).rows[0].review;
    await db().query(
      "CREATE FUNCTION local_review_audit_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='offline_review' AND NEW.actor='qa-failure' THEN RAISE EXCEPTION 'LOCAL TEST audit unavailable'; END IF; RETURN NEW; END $$; CREATE TRIGGER local_review_audit_failure BEFORE INSERT ON audit FOR EACH ROW EXECUTE FUNCTION local_review_audit_failure()",
    );
    try {
      await assert.rejects(
        reviewRevision(
          original.revision_id,
          "qa-failure",
          "restricted",
          "LOCAL TEST audit failure must roll back the entire review.",
        ),
        /audit unavailable/,
      );
      assert.deepEqual(
        (
          await db().query("SELECT review FROM offline_revisions WHERE id=$1", [
            original.revision_id,
          ])
        ).rows[0].review,
        reviewBefore,
      );
    } finally {
      await db().query(
        "DROP TRIGGER local_review_audit_failure ON audit; DROP FUNCTION local_review_audit_failure()",
      );
    }
    await assert.rejects(
      releaseRevision(original.revision_id, "qa-editor"),
      /Publication is disabled/,
    );
    await db().query(
      "UPDATE offline_documents SET released_id=null WHERE id=$1",
      [original.id],
    );
    await assert.rejects(readDocuments({ preview: true }));
  },
);
test(
  "legacy released articles and products survive candidate edits without public metadata changes",
  { skip: !enabled },
  async () => {
    const id = randomUUID();
    await db().query(
      "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,implications,alternatives,key_changes,announced_at,status,published_at,verified_at) VALUES($1,$2,'LOCAL TEST released article','Fixture','AI Coding Tools',$3,'local-test','Local retained fixture excerpt','Original public summary','Implications','Alternatives','Changes',current_date,'published',now(),now())",
      [id, "local-release-" + id, "https://example.invalid/" + id],
    );
    await editorial(id, "save", "qa-editor", {
      title: "PRIVATE replacement title",
      vendor: "Fixture",
      summary: "Private replacement summary",
      implications: "New implications",
      alternatives: "New alternatives",
      key_changes: "New changes",
      announced_at: new Date().toISOString().slice(0, 10),
    });
    assert.equal(
      (await releases()).find((r) => r.id === id).title,
      "LOCAL TEST released article",
    );
    assert.equal(
      (await db().query("SELECT status FROM content WHERE id=$1", [id])).rows[0]
        .status,
      "draft",
    );
    const p = {
      ...platformEntries()[0].profile,
      slug: "local-release-product",
      demo: false,
      name: "LOCAL TEST released product",
    };
    await db().query(
      "INSERT INTO products(slug,record,verified_at) VALUES($1,$2,now())",
      [p.slug, JSON.stringify(p)],
    );
    await saveProduct(
      { ...p, name: "PRIVATE product replacement" },
      "qa-editor",
      false,
    );
    assert.equal(
      (await catalog()).find((x) => x.slug === p.slug)?.name,
      p.name,
    );
    assert.equal((await searchContent({ q: "PRIVATE replacement" })).total, 0);
  },
);
test(
  "database search sees older records, exact aliases, filters, pagination and rejects stale-index leakage",
  { skip: !enabled },
  async () => {
    const template = (await starterBundle()).documents.find(
      (d) => d.kind === "glossary",
    )!;
    for (let i = 0; i < 75; i++) {
      const d = {
        ...structuredClone(template),
        id: stableId("search-qa:" + i),
        revision_id: stableId("search-rev:" + i),
        slug: "search-qa-" + i,
        title:
          i === 74
            ? "Last corpus item"
            : "Search QA " + String(i).padStart(3, "0"),
        summary: "LOCAL TEST full corpus search example",
        body: "LOCAL TEST corpus pagination evidence",
        aliases: i === 74 ? ["EXACTACRONYM"] : [],
        gaps: [],
      };
      delete d.content_hash;
      await db().query(
        "INSERT INTO offline_documents(id,kind,slug,synthetic,candidate_id,released_id) VALUES($1,'glossary',$2,false,$3,$3)",
        [d.id, d.slug, d.revision_id],
      );
      await db().query(
        "INSERT INTO offline_revisions(id,document_id,document,digest,actor,review) VALUES($1,$2,$3,$4,'qa-sql-fixture',$5)",
        [
          d.revision_id,
          d.id,
          JSON.stringify(d),
          documentDigest(d),
          JSON.stringify({ state: "approved", permission: "allowed" }),
        ],
      );
    }
    const exact = await searchContent({ q: "EXACTACRONYM" });
    assert.equal(exact.rows[0].title, "Last corpus item");
    const p1 = await searchContent({
        q: "LOCAL TEST corpus",
        kind: "glossary",
        topic: "AI Coding Tools",
        page: 1,
      }),
      p2 = await searchContent({
        q: "LOCAL TEST corpus",
        kind: "glossary",
        page: 2,
      });
    assert.equal(p1.total, 75);
    assert.equal(p1.rows.length, 20);
    assert(!p2.rows.some((r) => p1.rows.some((x) => x.key === r.key)));
    await rebuildSearch();
    await rebuildSearch();
    await db().query(
      "UPDATE offline_documents SET withdrawn=true WHERE id=$1",
      [stableId("search-qa:74")],
    );
    assert.equal((await searchContent({ q: "EXACTACRONYM" })).total, 0);
    assert(
      (
        await db().query(
          "SELECT 1 FROM search_documents WHERE title='Last corpus item'",
        )
      ).rowCount,
    );
    await rebuildSearch();
    assert.equal(
      (
        await db().query(
          "SELECT 1 FROM search_documents WHERE title='Last corpus item'",
        )
      ).rowCount,
      0,
    );
  },
);
test(
  "managed detail lookup and catalog discover records beyond fifty without per-record evidence queries",
  { skip: !enabled },
  async () => {
    const entry = platformEntries()[0];
    for (let i = 0; i < 65; i++) {
      const slug = "qa-managed-" + i,
        identity = { ...entry.identity, id: stableId("managed:" + i) },
        record = {
          ...entry.profile,
          slug,
          demo: false,
          name: "LOCAL TEST managed " + i,
        };
      await db().query(
        "INSERT INTO products(slug,record,data_identity,data_review,verified_at) VALUES($1,$2,$3,$4,now())",
        [
          slug,
          JSON.stringify(record),
          JSON.stringify(identity),
          JSON.stringify({
            state: "approved",
            permission: "allowed",
            actor: "sql-fixture",
            reviewed_on: new Date().toISOString(),
            released_on: new Date(Date.now() - 1000).toISOString(),
          }),
        ],
      );
      const payload = {
        ...entry.observations.find((o) => o.kind === "profile")!,
      };
      await db().query(
        "INSERT INTO data_observations(id,entity_slug,external_key,payload,digest,review,created_at) VALUES($1,$2,'profile',$3,$4,$5,now()-interval '1 day')",
        [
          randomUUID(),
          slug,
          JSON.stringify(payload),
          documentDigest(payload),
          JSON.stringify({
            state: "approved",
            permission: "allowed",
            actor: "qa-editor",
            reviewed_on: new Date().toISOString(),
          }),
        ],
      );
    }
    assert((await catalog()).some((p) => p.slug === "qa-managed-64"));
    assert.equal((await entityDetails("qa-managed-64"))?.slug, "qa-managed-64");
    assert.equal(
      (await searchContent({ q: "LOCAL TEST managed 64" })).rows[0].href,
      "/products/qa-managed-64",
    );
  },
);
