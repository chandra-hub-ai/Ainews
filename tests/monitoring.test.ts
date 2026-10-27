import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { saveSource, sourceHealth, permissionReady } from "../src/lib/sources";
import { ingest, checkDueSources } from "../src/lib/ingestion";
import { editorialPriority, prioritize } from "../src/lib/priority";
import { indexingEnabled, jsonLd, releaseStructuredData } from "../src/lib/seo";
import { publicSitemapEntries } from "../src/lib/discovery";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
const now = new Date("2026-10-19T12:00:00Z");
test("monitor health and permission states distinguish freshness and failures", () => {
  const s = {
    enabled: true,
    permission_note:
      "Fictional permission evidence used only in disposable tests",
    permission_reviewer: "fixture",
    access_limitations: "Local fake transport only",
    permission_reviewed_at: "2026-10-18",
    last_attempt_at: null,
    last_success_at: null,
    consecutive_failures: 0,
    next_check_at: null,
  };
  assert(permissionReady(s, now));
  assert.equal(sourceHealth(s, now), "never-checked");
  assert.equal(sourceHealth({ ...s, enabled: false }, now), "disabled");
  assert.equal(
    sourceHealth({ ...s, permission_reviewed_at: "2026-10-20" }, now),
    "permission-review-required",
  );
  assert.equal(
    sourceHealth({ ...s, permission_reviewed_at: "2020-01-01" }, now),
    "permission-review-required",
  );
  assert.equal(
    sourceHealth(
      {
        ...s,
        last_attempt_at: now,
        last_success_at: now,
        next_check_at: "2026-10-19T13:00:00Z",
      },
      now,
    ),
    "healthy",
  );
  assert.equal(
    sourceHealth(
      { ...s, last_attempt_at: now, last_success_at: now, next_check_at: now },
      now,
    ),
    "overdue",
  );
  assert.equal(sourceHealth({ ...s, consecutive_failures: 1 }, now), "failing");
});
test("editorial priority explains bounded signals, safe dates, flags and ties", () => {
  const row = {
    id: "a",
    category: "AI Security",
    title: "Security feature pricing release",
    created_at: now,
    announced_at: now,
    importance: 5,
  };
  const p = editorialPriority(row, now);
  assert.equal(p.parts.find((x) => x.label === "Material changes")?.points, 20);
  assert.equal(
    editorialPriority({ ...row, title: row.title.repeat(100) }, now).score,
    p.score,
  );
  assert(
    editorialPriority({ ...row, flags: ["Unverified claim"] }, now).score <
      p.score,
  );
  assert(
    editorialPriority(
      { ...row, announced_at: "invalid", created_at: "tomorrow" },
      now,
    ).parts.some((x) => x.label === "Freshness" && x.points === 0),
  );
  assert.equal(
    editorialPriority({ ...row, announced_at: "2030-01-01" }, now).parts[0]
      .reason,
    "Announcement missing, invalid or future; discovery time used if valid",
  );
  assert.equal(
    editorialPriority({ ...row, is_demo: true, engagement: 999999 }, now).score,
    p.score,
  );
  assert.deepEqual(
    prioritize([{ ...row, id: "b" }, row], now).map((x) => x.id),
    ["a", "b"],
  );
});
test("SEO defaults off and structured data never invents demo or date claims", () => {
  assert(!indexingEnabled({ NODE_ENV: "production" }));
  assert(
    !indexingEnabled({
      NODE_ENV: "development",
      PUBLIC_INDEXING_ENABLED: "true",
    }),
  );
  assert(
    !indexingEnabled({
      NODE_ENV: "production",
      PUBLIC_INDEXING_ENABLED: "true",
      LOCAL_DEMO_MODE: "true",
    }),
  );
  assert.equal(jsonLd({ text: "</script>\u2028" }).includes("<"), false);
  const row = {
    status: "published",
    title: "Real stored title",
    published_at: "2026-01-01",
    verified_at: "2026-01-01",
    updated_at: "2026-02-01",
    is_demo: false,
    slug: "fixture",
  };
  assert.equal(
    releaseStructuredData({ ...row, is_demo: true }, "http://localhost"),
    null,
  );
  assert.equal(
    releaseStructuredData({ ...row, status: "draft" }, "http://localhost"),
    null,
  );
  assert.equal(
    releaseStructuredData({ ...row, published_at: null }, "http://localhost"),
    null,
  );
  assert.equal(
    releaseStructuredData(
      { ...row, updated_at: "2020-01-01" },
      "http://localhost",
    )?.dateModified,
    "2026-01-01T00:00:00.000Z",
  );
  assert.equal(
    releaseStructuredData(row, "http://localhost")?.dateModified,
    "2026-02-01T00:00:00.000Z",
  );
});
test(
  "monitor runner uses only fake transport: gates, 304, dedup, backoff and locks",
  { skip: !enabled },
  async () => {
    const id = "monitor-" + randomUUID();
    const url = "https://github.blog/feed/";
    const fixtureLock = await db().connect();
    await fixtureLock.query("SELECT pg_advisory_lock(584142)");
    const existing = (
      await db().query("SELECT * FROM sources WHERE url=$1", [url])
    ).rows[0];
    if (existing)
      await db().query("UPDATE sources SET url=$2 WHERE id=$1", [
        existing.id,
        "https://example.invalid/previous-" + id,
      ]);
    try {
      await saveSource(
        {
          id,
          name: "Fictional monitor fixture",
          url,
          source_type: "rss",
          topics: ["AI News"],
          importance: 3,
          polling_minutes: 15,
          permission_note:
            "Fictional permission fixture; not actual permission",
          permission_reviewed_at: new Date().toISOString().slice(0, 10),
          permission_reviewer: "test fixture",
          access_limitations: "Injected fake transport only",
        },
        "test",
      );
      let calls = 0;
      const fake: typeof fetch = async (_url, init) => {
        calls++;
        assert.equal(init?.redirect, "error");
        return new Response(
          `<rss><channel><item><title>Fixture capabilities</title><link>https://github.blog/${id}</link><description>Source material available only through an injected test transport.</description></item></channel></rss>`,
          { headers: { etag: "fixture-etag" } },
        );
      };
      assert.notEqual(process.env.INGEST_ENABLED, "true");
      assert.deepEqual(
        await ingest(async () => {
          throw Error("Unexpected external transport");
        }),
        { disabled: true },
      );
      assert.equal(calls, 0);

      await checkDueSources(fake);
      assert.equal(calls, 0, "Saved source disabled");
      await db().query(
        "UPDATE sources SET enabled=true,permission_reviewer='' WHERE id=$1",
        [id],
      );
      await checkDueSources(fake);
      assert.equal(calls, 0, "Permission gate");
      await db().query(
        "UPDATE sources SET permission_reviewer='fixture',url='https://example.invalid/feed',next_check_at=null WHERE id=$1",
        [id],
      );
      await checkDueSources(fake);
      assert.equal(calls, 0, "Exact allowlist gate");
      await db().query(
        "UPDATE sources SET url=$2,next_check_at=null WHERE id=$1",
        [id, url],
      );
      const lock = await db().connect();
      await lock.query("SELECT pg_advisory_lock(hashtext($1))", [
        "monitor:" + id,
      ]);
      try {
        await checkDueSources(fake);
        assert.equal(calls, 0, "Concurrent lock prevents check");
      } finally {
        await lock.query("SELECT pg_advisory_unlock(hashtext($1))", [
          "monitor:" + id,
        ]);
        lock.release();
      }
      await checkDueSources(fake);
      assert.equal(calls, 1);
      await checkDueSources(fake);
      assert.equal(calls, 1, "Polling interval");
      await db().query("UPDATE sources SET next_check_at=null WHERE id=$1", [
        id,
      ]);
      await checkDueSources(async (_u, init) => {
        calls++;
        assert.equal(
          (init?.headers as Record<string, string>)["If-None-Match"],
          "fixture-etag",
        );
        return new Response(null, { status: 304 });
      });
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM content WHERE source_id=$1",
            [id],
          )
        ).rows[0].n,
        1,
      );
      await db().query("UPDATE sources SET next_check_at=null WHERE id=$1", [
        id,
      ]);
      await checkDueSources(fake);
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM content WHERE source_id=$1",
            [id],
          )
        ).rows[0].n,
        1,
        "Duplicate unchanged",
      );
      await db().query("UPDATE sources SET next_check_at=null WHERE id=$1", [
        id,
      ]);
      await checkDueSources(
        async () =>
          new Response(null, {
            status: 302,
            headers: { location: "https://evil.invalid" },
          }),
      );
      const failed = (
        await db().query("SELECT * FROM sources WHERE id=$1", [id])
      ).rows[0];
      assert.equal(failed.consecutive_failures, 1);
      assert(failed.next_check_at > failed.last_attempt_at);
      assert(
        (
          await db().query(
            "SELECT 1 FROM audit WHERE entity=$1 AND action='configure_source'",
            [id],
          )
        ).rowCount,
      );
    } finally {
      await db().query(
        "DELETE FROM content_evidence WHERE content_id IN (SELECT id FROM content WHERE source_id=$1)",
        [id],
      );
      await db().query(
        "DELETE FROM revisions WHERE content_id IN (SELECT id FROM content WHERE source_id=$1)",
        [id],
      );
      await db().query("DELETE FROM content WHERE source_id=$1", [id]);
      await db().query("DELETE FROM ingestion_runs WHERE source_id=$1", [id]);
      await db().query("DELETE FROM sources WHERE id=$1", [id]);
      if (existing)
        await db().query("UPDATE sources SET url=$2 WHERE id=$1", [
          existing.id,
          url,
        ]);
      await fixtureLock.query("SELECT pg_advisory_unlock(584142)");
      fixtureLock.release();
    }
  },
);
test(
  "sitemap covers more than thirty genuine publications with stored dates",
  { skip: !enabled },
  async () => {
    const prefix = "seo-" + randomUUID();
    try {
      for (let i = 0; i < 35; i++)
        await db().query(
          "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,status,published_at,verified_at,is_demo,updated_at) VALUES($1,$2,'SEO test','AI News',$3,'x','text','summary',$4,$6,'2026-01-01',$5,$7)",
          [
            randomUUID(),
            prefix + "-" + i,
            "https://example.invalid/" + prefix + i,
            i === 31 ? "draft" : i === 34 ? "rejected" : "published",
            i === 32,
            i === 33 ? "2030-01-01" : "2026-01-01",
            i === 0 ? "2030-01-01" : i === 1 ? "2025-01-01" : null,
          ],
        );
      const rows = (await publicSitemapEntries()).filter((r) =>
        r.url.includes(prefix),
      );
      assert.equal(rows.length, 31);
      assert(
        rows.every(
          (r) =>
            new Date(r.lastModified!).toISOString() ===
            "2026-01-01T00:00:00.000Z",
        ),
      );
    } finally {
      await db().query("DELETE FROM content WHERE slug LIKE $1", [
        prefix + "%",
      ]);
    }
  },
);
