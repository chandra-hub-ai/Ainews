import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, writeFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { request } from "node:http";
import { spawn } from "node:child_process";
import { Pool } from "pg";
import assert from "node:assert/strict";
import { REVIEW_OFF, reviewReady } from "../src/lib/review-policy";
const verify = process.argv.includes("--verify");
await access(".next/BUILD_ID");
async function availablePort() {
  const s = createServer();
  await new Promise<void>((resolve, reject) => {
    s.once("error", reject);
    s.listen(0, "127.0.0.1", resolve);
  });
  const port = (s.address() as { port: number }).port;
  await new Promise<void>((resolve) => s.close(() => resolve()));
  return port;
}
const port = verify
  ? await availablePort()
  : Number(process.env.REVIEW_APP_PORT || 3001);
if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === 3000)
  throw new Error("Choose a separate loopback review port, default 3001");
const directory = await mkdtemp(join(tmpdir(), "savan-protected-review-"));
const dbPort = await availablePort(),
  password = randomBytes(24).toString("hex"),
  readPassword = randomBytes(24).toString("hex");
const base = "http://127.0.0.1:" + port;
const seedUrl = `postgresql://localtest:${password}@127.0.0.1:${dbPort}/discovery_demo_test`;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "test",
  REVIEW_MODE: "false",
  LOCAL_DEMO_MODE: "true",
  APP_URL: base,
  DATABASE_URL: seedUrl,
  TEST_DATABASE_URL: seedUrl,
  EMAIL_TRANSPORT: "capture",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  TOKEN_SECRET: randomBytes(32).toString("hex"),
  JOB_SECRET: randomBytes(32).toString("hex"),
  RESEND_API_KEY: "",
  RESEND_WEBHOOK_SECRET: "",
  LLM_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: ".next",
};
for (const key of REVIEW_OFF) env[key] = "false";
const pg = new EmbeddedPostgres({
  databaseDir: join(directory, "db"),
  port: dbPort,
  user: "localtest",
  password,
  persistent: true,
  authMethod: "scram-sha-256",
  createPostgresUser: false,
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1", "-k", directory],
  onLog: () => {},
  onError: () => {},
});
let server: ReturnType<typeof spawn> | undefined,
  extra: ReturnType<typeof spawn> | undefined,
  owner: Pool | undefined;
function stop() {
  server?.kill("SIGTERM");
  extra?.kill("SIGTERM");
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
async function run(args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "./scripts/review-http-guard.mjs", ...args],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    child.stdout.on("data", (chunk) => process.stdout.write(chunk));
    child.stderr.on("data", (chunk) => process.stderr.write(chunk));
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("Review fixture setup failed")),
    );
  });
}
function start(runtime: NodeJS.ProcessEnv, appPort: number) {
  return spawn(
    process.execPath,
    [
      "--import",
      "./scripts/review-http-guard.mjs",
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(appPort),
    ],
    { env: runtime, stdio: ["ignore", "ignore", "ignore"] },
  );
}
async function waitFor(
  child: ReturnType<typeof spawn>,
  url: string,
  expected: number,
) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null)
      throw new Error("Review server stopped before readiness");
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      await r.arrayBuffer();
      if (r.status === expected) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Review server readiness failed");
}
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("discovery_demo_test");
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run([
    "--import",
    "tsx",
    "--input-type=module",
    "--eval",
    'const {seedDemo}=await import("./src/lib/demo-seed.ts"); const {db}=await import("./src/lib/db.ts"); console.log(JSON.stringify(await seedDemo())); await db().end();',
  ]);
  const bootstrap = pg.getPgClient("postgres", "127.0.0.1");
  await bootstrap.connect();
  try {
    await bootstrap.query(
      "ALTER DATABASE discovery_demo_test RENAME TO discovery_review",
    );
    await bootstrap.query(
      `CREATE ROLE review_reader LOGIN PASSWORD '${readPassword}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT`,
    );
    await bootstrap.query(
      "ALTER ROLE review_reader SET default_transaction_read_only=on",
    );
  } finally {
    await bootstrap.end();
  }
  owner = new Pool({
    connectionString: seedUrl.replace(
      "/discovery_demo_test",
      "/discovery_review",
    ),
  });
  await owner.query(
    "GRANT CONNECT ON DATABASE discovery_review TO review_reader",
  );
  await owner.query("GRANT USAGE ON SCHEMA public TO review_reader");
  await owner.query(
    "GRANT SELECT ON content,products,pricing_snapshots,demo_datasets TO review_reader",
  );
  if (verify) {
    await owner.query(
      "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,status,published_at,verified_at,is_demo) VALUES($1,'private-review-canary','PRIVATE_REVIEW_CANARY','AI News','https://example.invalid/canary','x','canary','PRIVATE_REVIEW_CANARY','published',now(),now(),false)",
      [randomUUID()],
    );
    const product = {
      slug: "private-review-canary",
      name: "PRIVATE_PRODUCT_CANARY",
      vendor: "PRIVATE_VENDOR_CANARY",
      symbol: "X",
      category: "AI Coding Tools",
      url: "https://example.invalid/canary",
      pricing: "PRIVATE_PRODUCT_CANARY",
      capabilities: "PRIVATE_PRODUCT_CANARY",
      limitations: "PRIVATE_PRODUCT_CANARY",
      fit: "PRIVATE_PRODUCT_CANARY",
      checked: new Date().toISOString().slice(0, 10),
    };
    await owner.query(
      "INSERT INTO products(slug,record,verified_at,is_demo) VALUES($1,$2,now(),false)",
      [product.slug, JSON.stringify(product)],
    );
    await owner.query(
      "INSERT INTO pricing_snapshots(id,product_slug,plan,amount,currency,unit,source_url,observed_at,verified_at,note,is_demo) VALUES($1,'private-review-canary','PRIVATE_PRICE_CANARY',99123.45,'USD','seat','https://example.invalid/canary',current_date,now(),'PRIVATE_PRICE_CANARY',false)",
      [randomUUID()],
    );
  }
  const runtime: NodeJS.ProcessEnv = {
    ...env,
    NODE_ENV: "production",
    LOCAL_DEMO_MODE: "false",
    REVIEW_MODE: "true",
    REVIEW_DATABASE_ISOLATED: "true",
    REVIEW_READ_ONLY_DB: "true",
    REVIEW_USERNAME: "friends",
    REVIEW_PASSWORD: randomBytes(32).toString("hex"),
    DATABASE_URL: `postgresql://review_reader:${readPassword}@127.0.0.1:${dbPort}/discovery_review`,
    LEARN_PREVIEW_ENABLED: "true",
  };
  delete runtime.TEST_DATABASE_URL;
  if (!reviewReady(runtime))
    throw new Error("Review environment did not pass safety validation");
  const authorization =
    "Basic " +
    Buffer.from(
      runtime.REVIEW_USERNAME + ":" + runtime.REVIEW_PASSWORD,
    ).toString("base64");
  const auth = { Authorization: authorization };
  server = start(runtime, port);
  await waitFor(server, base, 401);
  if (!verify) {
    const accessFile = join(directory, "access.json");
    await writeFile(
      accessFile,
      JSON.stringify(
        {
          url: base,
          username: runtime.REVIEW_USERNAME,
          password: runtime.REVIEW_PASSWORD,
          mode: "Private read-only review; local only; expires on shutdown",
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
    console.log(
      `Protected local review: ${base}\nAccess details (private): ${accessFile}\nTemporary isolated fixtures; no admin/API access. All external services and signup/publication are OFF. Ctrl-C stops and removes this review instance.`,
    );
    await new Promise<void>((resolve) => server!.once("exit", () => resolve()));
  } else {
    let assertions = 0;
    async function check(
      path: string,
      status: number,
      headers: Record<string, string> = {},
      method = "GET",
    ) {
      const response = await fetch(base + path, {
        method,
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(30000),
      });
      const body = await response.text();
      assert.equal(response.status, status, path);
      assert(
        response.headers.get("x-robots-tag")?.includes("noindex"),
        path + " noindex",
      );
      if (!path.startsWith("/_next/static/"))
        assert(
          response.headers.get("cache-control")?.includes("no-store"),
          path + " private cache policy",
        );
      assert(
        !/PRIVATE_(?:REVIEW|PRODUCT|VENDOR|PRICE)_CANARY/.test(body),
        path + " no non-demo data leak",
      );
      assertions++;
      return { response, body };
    }
    const tables = (
      await owner.query(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename",
      )
    ).rows.map((r) => r.tablename as string);
    async function snapshot() {
      const result: Record<string, string> = {};
      for (const table of tables) {
        if (!/^[a-z_]+$/.test(table)) throw new Error("Unexpected table");
        result[table] = (
          await owner!.query(
            `SELECT md5(coalesce(string_agg(row_to_json(t)::text,'' ORDER BY row_to_json(t)::text),'')) AS digest FROM "${table}" t`,
          )
        ).rows[0].digest;
      }
      return result;
    }
    const before = await snapshot();
    for (const path of [
      "/",
      "/learn",
      "/learn/glossary",
      "/products",
      "/releases",
      "/admin",
      "/api/health",
    ])
      await check(path, 401);
    await check("/", 401, {
      Authorization: "Basic " + Buffer.from("friends:wrong").toString("base64"),
    });
    await check("/learn?_rsc=private", 401, {
      RSC: "1",
      "Next-Router-Prefetch": "1",
      "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy",
    });
    const home = (await check("/", 200, auth)).body;
    assert(home.includes("PRIVATE REVIEW"));
    assert(home.includes("Demo releases"));
    for (const path of [
      "/products",
      "/compare",
      "/pricing",
      "/releases",
      "/topics",
      "/learn",
      "/learn/glossary",
      "/learn/paths",
      "/learn/paths/build-agent",
      "/learn/guides/connect-a-tool?path=build-agent",
      "/learn/evaluate",
      "/search?q=MCP&scope=preview",
    ]) {
      const { body } = await check(path, 200, auth);
      if (path.startsWith("/learn"))
        assert(body.includes("LOCAL LEARNING PREVIEW"));
    }
    const demoSlug = (
      await owner.query(
        "SELECT slug FROM content WHERE is_demo=true AND status='published' ORDER BY slug LIMIT 1",
      )
    ).rows[0].slug;
    assert(
      (await check("/releases/" + demoSlug, 200, auth)).body.includes(
        "FICTIONAL DEMO RELEASE",
      ),
    );
    await check("/demo/sources/" + demoSlug, 200, auth);
    await check("/releases/private-review-canary", 404, auth);
    await check("/products/private-review-canary", 404, auth);
    await check("/pricing/claude-code", 200, auth);
    await check("/search?q=CANARY", 200, auth);
    const alias = await check("/learn/glossary/MCP", 307, auth);
    assert(
      alias.response.headers
        .get("location")
        ?.includes("/learn/glossary#model-context-protocol"),
    );
    const asset = home.match(
      /(?:src|href)="(\/_next\/static\/[^"?]+(?:\?[^" ]*)?)"/,
    )?.[1];
    assert(asset);
    await check(asset, 401);
    await check(asset, 200, auth);
    for (const path of [
      "/admin",
      "/admin/operations",
      "/admin/sources",
      "/api/health",
      "/api/jobs",
      "/newsletter",
      "/newsletter/manage?token=canary",
      "/go/canary",
      "/.local/config.json",
      "/.env",
    ]) {
      await check(path, 404, auth);
    }
    for (const path of [
      "/api/newsletter",
      "/api/admin/content",
      "/api/email",
      "/learn",
    ]) {
      await check(path, 403, { ...auth, Origin: base }, "POST");
    }
    await check("/learn", 403, { ...auth, "Next-Action": "canary" });
    assert(
      (await check("/robots.txt", 200, auth)).body.includes("Disallow: /"),
    );
    assert(!(await check("/sitemap.xml", 200, auth)).body.includes("<loc>"));
    await check("/learn", 200, auth, "HEAD");
    // Native HTTP preserves the explicit Host header; fetch can rewrite it.
    const hostStatus = await new Promise<number>((resolve, reject) => {
      const req = request(
        base + "/",
        { headers: { ...auth, Host: "unexpected.invalid" } },
        (res) => {
          res.resume();
          resolve(res.statusCode!);
        },
      );
      req.once("error", reject);
      req.end();
    });
    assert.equal(hostStatus, 421, "Unexpected Host rejected");
    assertions++;
    await check("/", 421, {
      ...auth,
      "X-Forwarded-Host": "unexpected.invalid",
    });
    const reader = new Pool({ connectionString: runtime.DATABASE_URL });
    try {
      await assert.rejects(
        reader.query("SELECT * FROM subscribers"),
        /permission denied/,
      );
      await assert.rejects(
        reader.query("UPDATE content SET title=title"),
        /read-only|permission denied/,
      );
      await reader.query("SET default_transaction_read_only=off");
      await assert.rejects(
        reader.query("UPDATE content SET title=title"),
        /permission denied/,
      );
    } finally {
      await reader.end();
    }
    assert.deepEqual(
      await snapshot(),
      before,
      "All review fixture tables remain unchanged",
    );
    const badPort = await availablePort();
    extra = start(
      {
        ...runtime,
        APP_URL: "http://127.0.0.1:" + badPort,
        REVIEW_PASSWORD: "",
      },
      badPort,
    );
    await waitFor(extra, "http://127.0.0.1:" + badPort, 503);
    const denied = await fetch("http://127.0.0.1:" + badPort + "/learn", {
      headers: auth,
    });
    assert.equal(denied.status, 503);
    assert(!(await denied.text()).includes("LOCAL LEARNING PREVIEW"));
    console.log(
      JSON.stringify({
        passed: true,
        httpChecks: assertions,
        mode: "production server on loopback only",
        learnAndDemo: true,
        authAndAssetBoundary: true,
        readOnlyRole: true,
        nonDemoCanariesExcluded: true,
        allTablesUnchanged: true,
        missingSecretFailsClosed: true,
      }),
    );
  }
} finally {
  stop();
  for (const child of [server, extra])
    if (child && child.exitCode === null)
      await new Promise<void>((resolve) => child.once("exit", () => resolve()));
  await owner?.end();
  await pg.stop().catch(() => {});
  await rm(directory, { recursive: true, force: true });
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}
