import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";
import { exportBackup, restoreBackup, backupTables } from "../src/lib/backups";
const source = process.env.TEST_DATABASE_URL,
  target = process.env.TEST_RESTORE_URL;
if (
  process.env.NODE_ENV !== "test" ||
  !source ||
  !target ||
  !["localhost", "127.0.0.1"].includes(new URL(source).hostname) ||
  !["localhost", "127.0.0.1"].includes(new URL(target).hostname)
)
  throw new Error("Disposable loopback databases required");
const fixturePool = new Pool({ connectionString: source });
const relationshipId = randomUUID();
const monitorId = "recovery-monitor-" + randomBytes(6).toString("hex");
try {
  await fixturePool.query(
    "INSERT INTO sources(id,url,enabled,permission_note,name,source_type,topics,importance,polling_minutes,permission_reviewer,access_limitations,consecutive_failures,etag) VALUES($1,$2,true,'Fictional recovery evidence, not permission','Recovery fixture','atom',ARRAY['AI Security'],4,120,'fixture','Fake transport only',2,'fixture-tag')",
    [monitorId, "https://example.invalid/" + monitorId],
  );
  await fixturePool.query(
    "INSERT INTO audit(actor,action,entity,details) VALUES('recovery-fixture','configure_source',$1,'{\"enabled\":false}')",
    [monitorId],
  );
  await fixturePool.query(
    "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,source_id) VALUES($1,$2,'Recovery relationship fixture','AI News',$3,'fixture','Fixture excerpt','Fixture summary',$4)",
    [
      relationshipId,
      "recovery-" + relationshipId,
      "https://example.invalid/" + relationshipId,
      monitorId,
    ],
  );
  const admin = (await fixturePool.query("SELECT id FROM admins LIMIT 1"))
    .rows[0];
  if (admin)
    await fixturePool.query(
      "INSERT INTO admin_sessions(digest,admin_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
      [randomBytes(32).toString("hex"), admin.id],
    );
} finally {
  await fixturePool.end();
}
const secret = randomBytes(32).toString("hex");
const bytes = await exportBackup(source, secret);
assert(!bytes.includes(Buffer.from("@example.invalid")));
await assert.rejects(restoreBackup(target, bytes, "wrong-secret".repeat(5)));
const count = await restoreBackup(target, bytes, secret);
const a = new Pool({ connectionString: source }),
  b = new Pool({ connectionString: target });
try {
  const restored = (
    await b.query("SELECT * FROM sources WHERE id=$1", [monitorId])
  ).rows[0];
  assert.equal(restored.enabled, false);
  assert.equal(
    (
      await b.query("SELECT source_id FROM content WHERE id=$1", [
        relationshipId,
      ])
    ).rows[0].source_id,
    monitorId,
    "Source/content relationship restored in dependency order",
  );

  assert.equal(restored.polling_minutes, 120);
  assert.equal(restored.etag, "fixture-tag");
  assert.equal(restored.consecutive_failures, 2);
  assert.deepEqual(restored.topics, ["AI Security"]);
  assert(
    (
      await b.query(
        "SELECT 1 FROM audit WHERE entity=$1 AND action='configure_source'",
        [monitorId],
      )
    ).rowCount,
  );
  for (const table of backupTables) {
    const before = (await a.query(`SELECT count(*)::int n FROM "${table}"`))
      .rows[0].n;
    const after = (await b.query(`SELECT count(*)::int n FROM "${table}"`))
      .rows[0].n;
    assert.equal(
      after,
      ["admin_sessions", "contributor_sessions", "reader_sessions"].includes(
        table,
      )
        ? 0
        : before,
      table,
    );
  }
  assert.equal(
    (
      await b.query(
        "SELECT count(*)::int n FROM contributors WHERE disabled=false",
      )
    ).rows[0].n,
    0,
  );
  assert.equal(
    (await b.query("SELECT count(*)::int n FROM admins WHERE disabled=false"))
      .rows[0].n,
    0,
  );
  assert.equal(
    (
      await b.query(
        "SELECT count(*)::int n FROM outbox WHERE state IN ('pending','failed')",
      )
    ).rows[0].n,
    0,
  );
  await assert.rejects(restoreBackup(target, bytes, secret));
  console.log(
    `Encrypted backup/restore passed: ${count} records, ${backupTables.length} tables, wrong-key rejection and populated-target refusal.`,
  );
} finally {
  await a.end();
  await b.end();
}
