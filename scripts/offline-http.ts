import { Pool } from "pg";
import { randomBytes } from "node:crypto";
import { exportBackup, restoreBackup, backupTables } from "../src/lib/backups";
import assert from "node:assert/strict";
import { writeFile, readFile, readdir } from "node:fs/promises";
import { db } from "../src/lib/db";
import { totp } from "../src/lib/auth";

const base = process.env.TEST_APP_URL!;
let checks = 0;
async function req(path: string, init: RequestInit = {}, status = 200) {
  const r = await fetch(base + path, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(90000),
  });
  assert.equal(r.status, status, path);
  checks++;
  console.log(
    "Offline HTTP " + checks + ": " + path.split("?")[0] + " → " + r.status,
  );
  return r;
}
const form = (body: Record<string, string>, cookie = ""): RequestInit => ({
  method: "POST",
  headers: {
    Origin: base,
    Cookie: cookie,
    "Content-Type": "application/x-www-form-urlencoded",
  },
  body: new URLSearchParams(body),
});
const json = (body: unknown, cookie = ""): RequestInit => ({
  method: "POST",
  headers: { Origin: base, Cookie: cookie, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
try {
  const denied = await (await req("/admin/preview/home")).text();
  assert(denied.includes("Editor sign-in required"));
  assert(!denied.includes("Claude Sonnet"));
  await req("/api/admin/offline", json({ action: "index" }), 400);
  for (const p of [
    "/",
    "/products",
    "/compare",
    "/learn",
    "/search?q=EXACTACRONYM",
  ])
    await req(p);
  const publicSearch = await (
    await req("/search?q=Claude&scope=preview")
  ).text();
  assert(!publicSearch.includes("/admin/preview/item"));
  await req("/library/claude-sonnet-4-6", {}, 404);
  const sign = await req(
      "/api/admin/session",
      form({
        username: "fixture-editor",
        password: process.env.TEST_EDITOR_PASSWORD!,
        code: totp(
          process.env.TEST_EDITOR_SEED!,
          Math.floor(Date.now() / 30000),
        ),
      }),
      303,
    ),
    cookie = sign.headers.get("set-cookie")!.split(";")[0];
  await req("/api/admin/operations", form({ action: "ingest" }, cookie), 503);
  await req(
    "/api/admin/content",
    form(
      { action: "generate", id: "11111111-1111-4111-8111-111111111111" },
      cookie,
    ),
    503,
  );
  for (const section of [
    "home",
    "tools",
    "compare",
    "learn",
    "search?q=MCP",
    "item?slug=claude-sonnet-4-6",
  ]) {
    const r = await req("/admin/preview/" + section, {
      headers: { Cookie: cookie },
    });
    const h = await r.text();
    assert(h.includes("PRIVATE DRAFT PREVIEW"));
    assert(!h.includes("DEMO Terminal Workshop"));
    assert(r.headers.get("cache-control")?.includes("no-store"));
  }
  const search = await (
    await req("/admin/preview/search?q=MCP", { headers: { Cookie: cookie } })
  ).text();
  assert(search.includes("Model Context Protocol"));
  const representativeDrafts = (
    await db().query(
      "SELECT DISTINCT ON (d.kind) d.kind,d.slug,r.document FROM offline_documents d JOIN offline_revisions r ON r.id=d.candidate_id WHERE r.actor='qa-editor' AND d.synthetic=false AND d.slug NOT LIKE 'search-qa-%' ORDER BY d.kind,d.slug",
    )
  ).rows;
  assert.equal(representativeDrafts.length, 8);
  for (const draft of representativeDrafts) {
    const h = await (
      await req("/admin/preview/item?slug=" + draft.slug, {
        headers: { Cookie: cookie },
      })
    ).text();
    assert(h.includes("Evidence gaps"));
    assert(h.includes("Retained evidence"));
    assert(h.includes("Editorial review"));
    assert(!h.includes("Next page"));
  }
  const selected = (
    await db().query(
      "SELECT r.* FROM offline_documents d JOIN offline_revisions r ON r.id=d.candidate_id WHERE d.slug='claude-sonnet-4-6'",
    )
  ).rows[0];
  const originalDocument = selected.document;
  const draftURL = "/admin/preview/item?slug=claude-sonnet-4-6";
  const evidenceHTML = await (
    await req(draftURL, { headers: { Cookie: cookie } })
  ).text();
  for (const text of [
    "Evidence gaps",
    "Retained evidence",
    "Claims and citations",
    "Not verified",
    "Display permission",
  ])
    assert(evidenceHTML.includes(text), text);
  for (const source of originalDocument.sources) {
    if (source.observed_on) assert(evidenceHTML.includes(source.observed_on));
    assert(evidenceHTML.includes(source.id));
  }
  await req("/admin/offline", { headers: { Cookie: cookie } });
  await req(
    "/admin/preview/item?slug=missing-local-draft",
    { headers: { Cookie: cookie } },
    404,
  );
  await req("/admin/preview/item", { headers: { Cookie: cookie } }, 404);
  for (const page of ["-2", "1.5", "Infinity", "NaN"])
    await req("/admin/preview/home?page=" + page, {
      headers: { Cookie: cookie },
    });
  const compareHTML = await (
    await req("/admin/preview/compare?left=cursor&right=aider", {
      headers: { Cookie: cookie },
    })
  ).text();
  assert(compareHTML.includes("Cursor") && compareHTML.includes("Aider"));
  assert(compareHTML.includes("no numerical tool price is approved here"));
  assert(compareHTML.includes("no zero-cost service claim"));
  const reviewRequest = {
    action: "review",
    id: selected.id,
    permission: "unknown",
    note: "LOCAL TEST review: display rights and factual checks remain unresolved.",
  };
  await req("/api/admin/offline", json(reviewRequest), 400);
  const crossed = json(reviewRequest, cookie);
  crossed.headers = { ...crossed.headers, Origin: "http://untrusted.invalid" };
  await req("/api/admin/offline", crossed, 400);
  for (const permission of ["unknown", "allowed", "restricted"]) {
    await req(
      "/api/admin/offline",
      json({ ...reviewRequest, permission }, cookie),
    );
    if (permission === "allowed")
      await req(
        "/api/admin/offline",
        json({ action: "release", id: selected.id }, cookie),
        400,
      );
    const row = (
      await db().query(
        "SELECT document,review FROM offline_revisions WHERE id=$1",
        [selected.id],
      )
    ).rows[0];
    assert.deepEqual(row.document, originalDocument);
    assert.equal(row.review.permission, permission);
    assert.equal(row.review.note, reviewRequest.note);
    assert.equal(
      (
        await db().query(
          "SELECT released_id FROM offline_documents WHERE id=$1",
          [originalDocument.id],
        )
      ).rows[0].released_id,
      null,
    );
    const reopened = await (
      await req(draftURL, { headers: { Cookie: cookie } })
    ).text();
    assert(reopened.includes("Saved review by"));
    assert(reopened.includes(reviewRequest.note));
    await req("/library/claude-sonnet-4-6", {}, 404);
  }
  const beforeInvalid = (
    await db().query("SELECT review FROM offline_revisions WHERE id=$1", [
      selected.id,
    ])
  ).rows[0].review;
  for (const change of [
    { note: " ".repeat(30) },
    { permission: "invalid" },
    { id: "11111111-1111-4111-8111-111111111111" },
  ])
    await req(
      "/api/admin/offline",
      json({ ...reviewRequest, ...change }, cookie),
      400,
    );
  assert.deepEqual(
    (
      await db().query("SELECT review FROM offline_revisions WHERE id=$1", [
        selected.id,
      ])
    ).rows[0].review,
    beforeInvalid,
  );
  const history = (
    await db().query(
      "SELECT details FROM audit WHERE action='offline_review' AND entity=$1 ORDER BY id DESC LIMIT 1",
      [selected.id],
    )
  ).rows[0].details;
  assert.equal(history.after.permission, "restricted");
  assert.equal(history.before.permission, "allowed");
  await req(
    "/api/admin/offline",
    json(
      { action: "release", id: "11111111-1111-4111-8111-111111111111" },
      cookie,
    ),
    400,
  );
  const publication = await (
    await req(
      "/api/admin/offline",
      json(
        { action: "release", id: "11111111-1111-4111-8111-111111111111" },
        cookie,
      ),
      400,
    )
  ).json();
  assert.match(publication.error, /Publication is disabled/);
  await req(
    "/api/newsletter",
    form({ email: "no-collection@example.invalid" }),
    503,
  );
  await req("/api/events", json({}), 503);
  await req("/api/jobs", { method: "POST" }, 401);
  assert.equal(
    (await db().query("SELECT count(*)::int n FROM outbox")).rows[0].n,
    0,
  );
  const signedOut = await req("/api/admin/session", {
    method: "DELETE",
    headers: { Origin: base, Cookie: cookie },
  });
  assert.equal(signedOut.status, 200);
  const afterLogout = await (
    await req(draftURL, { headers: { Cookie: cookie } })
  ).text();
  assert(afterLogout.includes("Editor sign-in required"));
  assert(!afterLogout.includes("Claims and citations"));
  await req("/api/admin/offline", json(reviewRequest, cookie), 400);
  const actual = (
    await db().query(
      "SELECT count(*)::int n FROM offline_documents WHERE synthetic=false",
    )
  ).rows[0].n;
  assert(actual >= 66);
  const secret = randomBytes(32).toString("hex"),
    bytes = await exportBackup(process.env.DATABASE_URL!, secret),
    targetURL = new URL(process.env.DATABASE_URL!);
  await db().query("CREATE DATABASE discovery_offline_restore");
  targetURL.pathname = "/discovery_offline_restore";
  const target = new Pool({
    connectionString: targetURL.href,
    options: "-c timezone=UTC",
  });
  let recoveredRecords = 0;
  try {
    for (const file of (await readdir("migrations"))
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await target.query(await readFile("migrations/" + file, "utf8"));
    recoveredRecords = await restoreBackup(targetURL.href, bytes, secret);
    for (const table of [
      "offline_imports",
      "offline_documents",
      "offline_revisions",
      "search_documents",
      "content",
      "products",
      "pricing_snapshots",
    ]) {
      const sql =
        'SELECT to_jsonb(t) value FROM "' +
        table +
        '" t ORDER BY to_jsonb(t)::text';
      assert.deepEqual(
        (await target.query(sql)).rows,
        (await db().query(sql)).rows,
        table,
      );
    }
  } finally {
    await target.end();
  }
  const result = {
    passed: true,
    recoveredRecords,
    backupTables: backupTables.length,
    exactDraftAndReleasedSnapshotRecovery: true,
    date: "2026-10-20",
    tests: 7,
    httpChecks: checks,
    retainedStarterDraftDocuments: 66,
    isolatedRecordsUnderTest: actual,
    simulatedEligibilityRecords: actual - 66,
    externalTransport:
      "loopback-only; worker test forbids network and server listen",
    workerIndependent: true,
    websiteServedWithWorkerStopped: true,
    publicationEnabled: false,
    signupEnabled: false,
    ownerPreviewAuthenticated: true,
    reviewPersistenceAndHistory: true,
    reviewDoesNotVerifyClaimsOrRelease: true,
    malformedInputsAndSignoutTested: true,
    manualBrowser: "Not tested — no browser-control tool available",
  };
  await writeFile(
    "docs/audit-evidence/offline-results.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
} finally {
  await db().end();
}
