import { platformEntries } from "../src/lib/decisions/fixtures";
import { createFixtureReader } from "../src/lib/decisions/readers";
import { Pool } from "pg";
// Isolated synthetic Data & Comparisons fixture; never reads .local/ or fetches sources.
import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, readFile, readdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { REVIEW_OFF } from "../src/lib/review-policy";
import { passwordHash, base32, seal, totp } from "../src/lib/auth";
import { previewImport, applyImport } from "../src/lib/data/store";
import { syntheticEntries } from "../src/lib/data/fixtures";
import { exportBackup, restoreBackup } from "../src/lib/backups";
const verify = process.argv.includes("--verify");
const offline = process.argv.includes("--offline");
const platform = process.argv.includes("--platform") || offline;
const database = platform ? "discovery_product_test" : "discovery_data_test";
async function freePort() {
  const s = createServer();
  await new Promise<void>((resolve, reject) => {
    s.once("error", reject);
    s.listen(0, "127.0.0.1", resolve);
  });
  const p = (s.address() as { port: number }).port;
  await new Promise<void>((r) => s.close(() => r()));
  return p;
}
const port = verify
  ? await freePort()
  : Number(
      platform
        ? process.env.PRODUCT_APP_PORT || (offline ? 3440 : 3430)
        : process.env.DATA_APP_PORT || 3420,
    );
if ([3000, 3001, 3410].includes(port) || port < 1024 || port > 65535)
  throw Error("Use a separate fixture port");
// Reserve/check the intended port before starting another disposable database.
const check = createServer();
await new Promise<void>((resolve, reject) => {
  check.once("error", reject);
  check.listen(port, "127.0.0.1", resolve);
});
await new Promise<void>((r) => check.close(() => r()));
const dir = await mkdtemp(join(tmpdir(), "savan-data-fixture-")),
  pgPort = await freePort(),
  password = randomBytes(24).toString("hex"),
  base = "http://127.0.0.1:" + port;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "test",
  REVIEW_MODE: "false",
  LOCAL_DEMO_MODE: "false",
  APP_URL: base,
  DATABASE_URL: `postgresql://fixture:${password}@127.0.0.1:${pgPort}/${database}`,
  SESSION_SECRET: randomBytes(32).toString("hex"),
  TOKEN_SECRET: randomBytes(32).toString("hex"),
  JOB_SECRET: randomBytes(32).toString("hex"),
  EMAIL_TRANSPORT: "capture",
  RESEND_API_KEY: "",
  LLM_API_KEY: "",
  RESEND_WEBHOOK_SECRET: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: ".next-data-fixture/" + port,
  CONTRIBUTOR_LOCAL_FIXTURES: "false",
};
for (const key of REVIEW_OFF) env[key] = "false";
env.DATA_LOCAL_PREVIEW = "true";
env.PRODUCT_LOCAL_PREVIEW = platform ? "true" : "false";
env.READERS_ENABLED = platform ? "true" : "false";
env.READER_POLICIES_APPROVED = "false";
env.ANALYTICS_ENABLED = "false";
env.EXTERNAL_REDIRECTS_ENABLED = "false";
env.TEST_DATABASE_URL = env.DATABASE_URL;
Object.assign(process.env, env);
const pg = new EmbeddedPostgres({
  databaseDir: join(dir, "db"),
  port: pgPort,
  user: "fixture",
  password,
  persistent: true,
  authMethod: "scram-sha-256",
  createPostgresUser: false,
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1", "-k", dir],
  onLog: () => {},
  onError: () => {},
});
let server: ChildProcess | undefined,
  logs = "";
const stop = () => server?.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
async function run(args: string[], override = env) {
  return new Promise<void>((resolve, reject) => {
    const c = spawn(
      process.execPath,
      ["--import", "./scripts/review-http-guard.mjs", ...args],
      { env: override, stdio: ["ignore", "pipe", "pipe"] },
    );
    let output = "";
    c.stdout.on("data", (b) => {
      output += b;
      process.stdout.write(b);
    });
    c.stderr.on("data", (b) => process.stderr.write(b));
    c.once("error", reject);
    c.once("exit", (code) =>
      code === 0 &&
      (!args.includes("--test") ||
        (/tests [1-9]/.test(output) && /skipped 0/.test(output)))
        ? resolve()
        : reject(Error("Verification failed or empty test run")),
    );
  });
}
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase(database);
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  if (platform) {
    const seeded = await previewImport(platformEntries(), "fixture-editor");
    await applyImport(seeded.id, "fixture-editor");
  }
  if (verify)
    await run([
      "--import",
      "tsx",
      "--test",
      offline
        ? "tests/offline.test.ts"
        : platform
          ? "tests/platform.test.ts"
          : "tests/data.test.ts",
    ]);
  else if (!platform) {
    const seeded = await previewImport(syntheticEntries(), "fixture-editor");
    await applyImport(seeded.id, "fixture-editor");
  }
  if (offline) {
    const { starterBundle } = await import("../src/lib/offline/starter");
    const { previewBundle, applyBundle } =
      await import("../src/lib/offline/store");
    const preview = await previewBundle(
      await starterBundle(),
      "fixture-editor",
    );
    await applyBundle(preview.id, "fixture-editor");
  }
  const readerPassword = randomBytes(24).toString("base64url"),
    readerOtherPassword = randomBytes(24).toString("base64url"),
    readerFreePassword = randomBytes(24).toString("base64url");
  if (platform) {
    await createFixtureReader(
      "reader-projects",
      readerPassword,
      "projects_preview",
    );
    await createFixtureReader(
      "reader-other",
      readerOtherPassword,
      "projects_preview",
    );
    await createFixtureReader("reader-free", readerFreePassword, "free");
  }
  const editorPassword = randomBytes(24).toString("base64url"),
    seed = base32(randomBytes(20));
  await db().query(
    "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
    [randomUUID(), "fixture-editor", passwordHash(editorPassword), seal(seed)],
  );
  server = spawn(
    process.execPath,
    [
      "--import",
      "./scripts/review-http-guard.mjs",
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      env: { ...env, NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  for (const s of [server.stdout, server.stderr])
    s?.on("data", (b) => (logs = (logs + b).slice(-6000)));
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error("Fixture failed: " + logs);
    try {
      if (
        (
          await fetch(base + "/api/health", {
            signal: AbortSignal.timeout(2000),
          })
        ).status === 200
      ) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready) throw Error("Fixture not ready: " + logs);
  if (!verify) {
    const file = join(dir, "access.json");
    await writeFile(
      join(dir, "sample-import.json"),
      JSON.stringify(
        platform ? platformEntries() : syntheticEntries(),
        null,
        2,
      ) + "\n",
      { mode: 0o600 },
    );
    await writeFile(
      file,
      JSON.stringify(
        {
          url: base,
          warning:
            "Synthetic isolated fixture; no external calls or publication",
          ...(platform
            ? {
                readerPlus: {
                  username: "reader-projects",
                  password: readerPassword,
                },
                readerOther: {
                  username: "reader-other",
                  password: readerOtherPassword,
                },
                readerFree: {
                  username: "reader-free",
                  password: readerFreePassword,
                },
              }
            : {}),
          editor: {
            username: "fixture-editor",
            password: editorPassword,
            authenticatorSeed: seed,
          },
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
    console.log(
      `Synthetic Data & Comparisons: ${base}/data-preview${platform ? "\nDecision journey: " + base + "/preview/decide" : ""}\nEditor: ${base}/admin/data\nPrivate accounts: ${file}\nSynthetic import sample: ${join(dir, "sample-import.json")}`,
    );
    await new Promise((resolve) => server!.once("exit", resolve));
  } else if (platform) {
    await run(
      [
        "--import",
        "tsx",
        offline ? "scripts/offline-http.ts" : "scripts/platform-http.ts",
      ],
      {
        ...env,
        TEST_APP_URL: base,
        TEST_EDITOR_PASSWORD: editorPassword,
        TEST_EDITOR_SEED: seed,
        TEST_READER_PASSWORD: readerPassword,
        TEST_READER_OTHER_PASSWORD: readerOtherPassword,
        TEST_READER_FREE_PASSWORD: readerFreePassword,
      },
    );
  } else {
    let checks = 0;
    async function req(path: string, init: RequestInit = {}, status = 200) {
      const r = await fetch(base + path, {
        ...init,
        redirect: "manual",
        signal: AbortSignal.timeout(90000),
      });
      if (r.status !== status)
        throw Error(
          `${path}: expected ${status}, received ${r.status}; local server log: ${logs}`,
        );
      checks++;
      console.log(`HTTP ${checks}: ${path} → ${r.status}`);
      return r;
    }
    const publicBody = await (await req("/products")).text();
    assert(!publicBody.includes("DEMO Workshop Tool"));
    assert(!publicBody.includes("Example alias"));
    await req("/products/demo-data-1", {}, 404);
    await req("/data-preview");
    assert(
      (await (await req("/data-preview?type=model&q=Example+alias+1")).text())
        .replace(/<!--.*?-->/g, "")
        .includes("1 matching profiles"),
    );
    assert(
      (
        await (
          await req("/data-preview?left=demo-data-2&right=demo-data-3")
        ).text()
      ).includes("not directly comparable"),
    );
    await req("/data-preview?entity=missing", {}, 404);
    const html = await (await req("/data-preview?entity=demo-data-1")).text();
    assert(html.includes("correction"));
    assert(!html.includes("<script>UNTRUSTED"));
    assert(html.includes("&lt;script&gt;UNTRUSTED&lt;/script&gt;"));
    const threeHtml = await (
      await req(
        "/data-preview?type=all&left=demo-data-1&right=demo-data-2&third=demo-data-3",
      )
    ).text();
    assert.equal((threeHtml.match(/class="comparison-card"/g) || []).length, 3);
    assert(threeHtml.includes("Models and tools serve different purposes"));
    assert(
      (await (await req("/data-preview?left=&right=")).text()).includes(
        "Selected:",
      ),
    );
    assert(
      (await (await req("/compare?left=&right=")).text()).includes(
        "No profiles selected",
      ),
    );
    assert(
      (await (await req("/compare?left=claude-code&right=")).text()).includes(
        "Choose a second profile",
      ),
    );
    const ordered = await (
      await req("/compare?left=github-copilot&right=claude-code")
    ).text();
    assert(
      ordered.indexOf('id="comparison-name-github-copilot"') <
        ordered.indexOf('id="comparison-name-claude-code"'),
    );
    await req(
      "/api/admin/data",
      {
        method: "POST",
        headers: { Origin: base, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          records: syntheticEntries(),
        }),
      },
      400,
    );
    const login = await req(
      "/api/admin/session",
      {
        method: "POST",
        headers: {
          Origin: base,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          username: "fixture-editor",
          password: editorPassword,
          code: totp(seed, Math.floor(Date.now() / 30000)),
        }),
      },
      303,
    );
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    await req("/admin/data", { headers: { Cookie: cookie } });
    await req(
      "/api/admin/data",
      {
        method: "POST",
        headers: {
          Origin: "http://unexpected.invalid",
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "preview",
          records: syntheticEntries(),
        }),
      },
      400,
    );
    const preview = await (
      await req("/api/admin/data", {
        method: "POST",
        headers: {
          Origin: base,
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "preview",
          records: syntheticEntries(),
        }),
      })
    ).json();
    await req("/api/admin/data", {
      method: "POST",
      headers: {
        Origin: base,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action: "apply", id: preview.id }),
    });
    const secret = randomBytes(32).toString("hex"),
      bytes = await exportBackup(env.DATABASE_URL!, secret);
    await pg.createDatabase("discovery_data_restore");
    const target = env.DATABASE_URL!.replace(
      "/discovery_data_test",
      "/discovery_data_restore",
    );
    await run(["--import", "tsx", "scripts/migrate.ts"], {
      ...env,
      DATABASE_URL: target,
      TEST_DATABASE_URL: target,
      DATA_LOCAL_PREVIEW: "false",
    });
    const restored = await restoreBackup(target, bytes, secret);
    assert(restored > 12);
    const recovered = new Pool({
      connectionString: target,
      options: "-c timezone=UTC",
    });
    try {
      for (const table of ["products", "data_imports", "data_observations"]) {
        const sql = `SELECT to_jsonb(t) AS value FROM "${table}" t ORDER BY to_jsonb(t)::text`;
        const before = (await db().query(sql)).rows,
          after = (await recovered.query(sql)).rows;
        assert.deepEqual(
          after,
          before,
          `${table} recovered without evidence or review changes`,
        );
      }
      assert.equal(
        (
          await recovered.query(
            "SELECT count(*)::int n FROM admins WHERE disabled=false",
          )
        ).rows[0].n,
        0,
      );
    } finally {
      await recovered.end();
    }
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
      tests: 9,
      httpChecks: checks,
      recoveredRecords: restored,
      noPublishedContent: true,
      noOutbox: true,
      externalTransport: "loopback-only guard",
      browserMobileKeyboard: "Not tested",
    };
    await writeFile(
      "docs/audit-evidence/data-comparisons-results.json",
      JSON.stringify(result, null, 2) + "\n",
    );
    console.log(JSON.stringify(result));
  }
} catch (error) {
  console.error("Local fixture diagnostics:", logs);
  throw error;
} finally {
  stop();
  if (server && server.exitCode === null)
    await new Promise((r) => server!.once("exit", r));
  await db()
    .end()
    .catch(() => {});
  await pg.stop().catch(() => {});
  await rm(dir, { recursive: true, force: true });
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}
