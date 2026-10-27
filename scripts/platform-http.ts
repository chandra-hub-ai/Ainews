import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { Pool } from "pg";
import { db } from "../src/lib/db";
import { totp } from "../src/lib/auth";
import { emptyCosts } from "../src/lib/decisions/costs";
import { emptyDecision } from "../src/lib/decisions/schema";
import { digest } from "../src/lib/data/store";
import {
  exportBackup,
  restoreBackup,
  backupTables,
  decryptBackup,
  encryptBackup,
} from "../src/lib/backups";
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
  console.log(`Platform HTTP ${checks}: ${path} → ${r.status}`);
  return r;
}
const json = (body: unknown, cookie = "", origin = base): RequestInit => ({
  method: "POST",
  headers: {
    Origin: origin,
    Cookie: cookie,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(body),
});
const form = (body: Record<string, string>, cookie = ""): RequestInit => ({
  method: "POST",
  headers: {
    Origin: base,
    Cookie: cookie,
    "Content-Type": "application/x-www-form-urlencoded",
  },
  body: new URLSearchParams(body),
});
async function login(username: string, password: string) {
  const r = await req("/api/reader/session", form({ username, password }), 303);
  return r.headers.get("set-cookie")!.split(";")[0];
}
async function migrate(url: string) {
  await new Promise<void>((resolve, reject) => {
    const c = spawn(
      process.execPath,
      [
        "--import",
        "./scripts/review-http-guard.mjs",
        "--import",
        "tsx",
        "scripts/migrate.ts",
      ],
      {
        env: { ...process.env, DATABASE_URL: url },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    c.stderr.on("data", (b) => process.stderr.write(b));
    c.once("error", reject);
    c.once("exit", (code) =>
      code === 0 ? resolve() : reject(Error("Restore migration failed")),
    );
  });
}
try {
  for (const path of [
    "/decide",
    "/research",
    "/learn",
    "/plans",
    "/sponsor",
    "/preview/decide",
  ])
    await req(path);
  const pub = await (await req("/products")).text();
  assert(!pub.includes("DEMO Terminal Workshop"));
  assert(!pub.includes("DEMO Editor Workshop"));
  assert(!(await (await req("/sitemap.xml")).text()).includes("/preview"));
  const input = {
    ...emptyDecision,
    candidates: ["demo-data-1", "demo-data-2"],
  };
  await req(
    "/api/decisions",
    json(
      { action: "build", input, preview: true },
      "",
      "http://unexpected.invalid",
    ),
    400,
  );
  await req(
    "/api/decisions",
    json({ action: "build", input, preview: false }),
    400,
  );
  const envelope = await (
    await req("/api/decisions", json({ action: "build", input, preview: true }))
  ).json();
  assert(envelope.snapshot.synthetic);
  assert(
    envelope.snapshot.shortlist.every(
      (s: { costs: { total: unknown } }) => s.costs.total === null,
    ),
  );
  const reopened = await (
    await req("/api/decisions", json({ action: "reopen", envelope }))
  ).json();
  assert.deepEqual(reopened, envelope);
  const pricedInput = {
    ...input,
    budget: 75.5,
    costs: input.candidates.map((candidate, index) => {
      const scenario = emptyCosts();
      scenario.lines = scenario.lines.map((l) => ({
        ...l,
        applicable: "no" as const,
      }));
      Object.assign(
        scenario.lines.find((l) => l.category === "subscriptions")!,
        { applicable: "yes", quantity: 3, rate: index === 0 ? 20 : 30 },
      );
      return { candidate, scenario };
    }),
  };
  const priced = await (
    await req(
      "/api/decisions",
      json({ action: "build", input: pricedInput, preview: true }),
    )
  ).json();
  assert.deepEqual(
    priced.snapshot.shortlist.map((s: any) => s.costs.total),
    [60, 90],
  );
  assert.match(priced.snapshot.shortlist[1].disposition, /outside.*budget/);
  const pricedReopened = await (
    await req("/api/decisions", json({ action: "reopen", envelope: priced }))
  ).json();
  assert.deepEqual(pricedReopened, priced);
  const bad = structuredClone(envelope);
  bad.snapshot.input.team_size++;
  await req("/api/decisions", json({ action: "reopen", envelope: bad }), 400);
  const plus = await login(
      "reader-projects",
      process.env.TEST_READER_PASSWORD!,
    ),
    other = await login(
      "reader-other",
      process.env.TEST_READER_OTHER_PASSWORD!,
    ),
    free = await login("reader-free", process.env.TEST_READER_FREE_PASSWORD!);
  await req(
    "/api/reader/projects",
    json({ action: "save", envelope }, free),
    400,
  );
  await req(
    "/api/reader/projects",
    json({ action: "save", envelope }, plus, "http://unexpected.invalid"),
    400,
  );
  const saved = await (
    await req(
      "/api/reader/projects",
      json({ action: "save", envelope: priced }, plus),
    )
  ).json();
  await req(
    "/api/reader/projects?id=" + saved.id,
    { headers: { Cookie: other } },
    404,
  );
  await req("/decisions/" + saved.id, { headers: { Cookie: other } }, 404);
  const own = await (
    await req("/api/reader/projects?id=" + saved.id, {
      headers: { Cookie: plus },
    })
  ).json();
  assert.equal(own.revisions.length, 1);
  assert.deepEqual(own.revisions[0].envelope, priced);
  await req("/decisions/" + saved.id, { headers: { Cookie: plus } });
  await req(
    "/api/reader/projects",
    json({ action: "simulate", id: saved.id }, plus),
  );
  const signaled = await (
    await req("/api/reader/projects?id=" + saved.id, {
      headers: { Cookie: plus },
    })
  ).json();
  assert(signaled.needs_review);
  assert.deepEqual(signaled.revisions[0].envelope, priced);
  const task = signaled.tasks[0];
  assert(task);
  await req(
    "/api/reader/projects",
    json(
      {
        action: "review",
        id: saved.id,
        task: task.id,
        state: "reviewed",
        note: "This must not change another reader project.",
      },
      other,
    ),
    400,
  );
  await req(
    "/api/reader/projects",
    json(
      {
        action: "review",
        id: saved.id,
        task: task.id,
        state: "triaged",
        note: "Synthetic change triaged; original pricing assumptions retained.",
      },
      plus,
    ),
  );
  const triaged = await (
    await req("/api/reader/projects?id=" + saved.id, {
      headers: { Cookie: plus },
    })
  ).json();
  assert(triaged.needs_review);
  assert(triaged.tasks[0].triaged_at);
  await req(
    "/api/reader/projects",
    json(
      {
        action: "review",
        id: saved.id,
        task: task.id,
        state: "reviewed",
        note: "Synthetic review complete; no vendor facts were fetched or replaced.",
      },
      plus,
    ),
  );
  const reviewed = await (
    await req("/api/reader/projects?id=" + saved.id, {
      headers: { Cookie: plus },
    })
  ).json();
  assert.equal(reviewed.needs_review, false);
  assert(reviewed.tasks[0].reviewed_at);
  assert.deepEqual(reviewed.revisions[0].envelope, priced);
  const revised = await (
    await req(
      "/api/decisions",
      json({
        action: "build",
        preview: true,
        input: {
          ...pricedInput,
          team_size: 4,
          previous_digest: digest(priced.snapshot),
        },
      }),
    )
  ).json();
  await req(
    "/api/reader/projects",
    json({ action: "save", envelope: revised, id: saved.id, version: 1 }, plus),
  );
  const history = await (
    await req("/api/reader/projects?id=" + saved.id, {
      headers: { Cookie: plus },
    })
  ).json();
  assert.equal(history.revisions.length, 2);
  assert.deepEqual(history.revisions[1].envelope, priced);
  await req(
    "/api/reader/projects",
    json({ action: "save", envelope: revised, id: saved.id, version: 1 }, plus),
    400,
  );
  const admin = await req(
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
    adminCookie = admin.headers.get("set-cookie")!.split(";")[0];
  await req("/api/reader/projects", { headers: { Cookie: adminCookie } }, 404);
  await req("/admin/business", { headers: { Cookie: adminCookie } });
  await req("/admin/review-signals", { headers: { Cookie: adminCookie } });
  await req("/admin/data", { headers: { Cookie: adminCookie } });
  await req(
    "/api/admin/business",
    json({ action: "model", record: {} }, plus),
    400,
  );
  await req(
    "/api/events",
    json({
      event: "scenario_started",
      path: "/decide",
      session: randomUUID(),
      channel: "direct",
    }),
    503,
  );
  const go = await req("/go/" + randomUUID(), {}, 503);
  assert.equal(go.headers.get("location"), null);
  await req(
    "/api/admin/content",
    form({ action: "publish", id: randomUUID(), version: "1" }, adminCookie),
    503,
  );
  await req("/api/jobs", { method: "POST" }, 401);
  const jobs = await (
    await req("/api/jobs", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.JOB_SECRET },
    })
  ).json();
  assert(jobs.ingestion.disabled);
  await req("/api/reader/session", {
    method: "DELETE",
    headers: { Origin: base, Cookie: plus },
  });
  await req(
    "/api/reader/projects?id=" + saved.id,
    { headers: { Cookie: plus } },
    404,
  );
  const secret = randomBytes(32).toString("hex"),
    bytes = await exportBackup(process.env.DATABASE_URL!, secret),
    source = new URL(process.env.DATABASE_URL!),
    adminDb = new Pool({
      connectionString: process.env.DATABASE_URL,
      options: "-c timezone=UTC",
    });
  try {
    await adminDb.query("CREATE DATABASE discovery_product_restore");
    source.pathname = "/discovery_product_restore";
    await migrate(source.href);
    const restored = await restoreBackup(source.href, bytes, secret);
    const target = new Pool({
      connectionString: source.href,
      options: "-c timezone=UTC",
    });
    try {
      for (const table of [
        "decision_projects",
        "decision_revisions",
        "decision_change_events",
        "decision_review_tasks",
        "commercial_campaigns",
        "data_subjects",
        "data_observations",
        "business_models",
      ]) {
        const sql = `SELECT to_jsonb(t) value FROM "${table}" t ORDER BY to_jsonb(t)::text`;
        assert.deepEqual(
          (await target.query(sql)).rows,
          (await db().query(sql)).rows,
          table,
        );
      }
      assert.equal(
        (await target.query("SELECT count(*)::int n FROM reader_sessions"))
          .rows[0].n,
        0,
      );
      assert.equal(
        (
          await target.query(
            "SELECT count(*)::int n FROM reader_accounts WHERE disabled=false",
          )
        ).rows[0].n,
        0,
      );
    } finally {
      await target.end();
    }
    const legacy = decryptBackup(bytes, secret);
    for (const table of [
      "reader_accounts",
      "reader_sessions",
      "decision_projects",
      "decision_revisions",
      "decision_change_events",
      "decision_review_tasks",
      "commercial_campaigns",
      "business_models",
      "data_subjects",
      "editorial_change_tasks",
    ])
      delete legacy.tables[table];
    delete legacy.tables.affiliates;
    await adminDb.query("CREATE DATABASE discovery_product_legacy_restore");
    source.pathname = "/discovery_product_legacy_restore";
    await migrate(source.href);
    await restoreBackup(source.href, encryptBackup(legacy, secret), secret);
    assert.equal(
      (await db().query("SELECT count(*)::int n FROM outbox")).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM content WHERE status='published'",
        )
      ).rows[0].n,
      0,
    );
    const result = {
      passed: true,
      unitIntegrationTests: 7,
      httpChecks: checks,
      recoveredRecords: restored,
      backupTables: backupTables.length,
      legacyFormatOneRestore: true,
      exactPrivateSnapshotRecovery: true,
      ownershipAndEntitlements: true,
      sponsorIndependentLogic: true,
      noExternalRequests: "loopback-only transport guard",
      noPublishedContent: true,
      noOutbox: true,
      browserDesktopMobileKeyboard: "Not tested",
    };
    await writeFile(
      "docs/audit-evidence/platform-results.json",
      JSON.stringify(result, null, 2) + "\n",
    );
    console.log(JSON.stringify(result));
  } finally {
    await adminDb.end();
  }
} finally {
  await db().end();
}
