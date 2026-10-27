import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
const directory = await mkdtemp(join(tmpdir(), "savan-discovery-test-"));
const socket = createServer();
await new Promise<void>((resolve, reject) => {
  socket.once("error", (error) =>
    reject(new Error("Local QA cannot bind loopback: " + error.message)),
  );
  socket.listen(0, "127.0.0.1", resolve);
});
const port = (socket.address() as { port: number }).port;
await new Promise<void>((resolve) => socket.close(() => resolve()));
const password = randomBytes(24).toString("hex");
const pg = new EmbeddedPostgres({
  databaseDir: join(directory, "db"),
  port,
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
const url = `postgresql://localtest:${password}@127.0.0.1:${port}/discovery_test`;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL: url,
  TEST_DATABASE_URL: url,
  APP_URL: "http://localhost:3000",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  TOKEN_SECRET: randomBytes(32).toString("hex"),
  JOB_SECRET: randomBytes(32).toString("hex"),
  SIGNUP_ENABLED: "true",
  PUBLICATION_ENABLED:
    process.env.QA_FIXTURE_PUBLICATION === "true" ? "false" : "true",
  EMAIL_ENABLED: "false",
  EMAIL_TRANSPORT: "capture",
  CAMPAIGNS_ENABLED: "false",
  LLM_ENABLED: "false",
  INGEST_ENABLED: "false",
  NODE_ENV: "test",
  QA_FIXTURE_PUBLICATION: process.env.QA_FIXTURE_PUBLICATION || "false",
  PUBLIC_INDEXING_ENABLED: "false",
  RESEND_API_KEY: "",
  LLM_API_KEY: "",
  POLICIES_APPROVED: "false",
};
async function run(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    let output = "";
    const child = spawn(
      process.execPath,
      process.env.QA_FIXTURE_PUBLICATION === "true"
        ? ["--import", "./scripts/local-http-guard.mjs", ...args]
        : args,
      {
        env,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    child.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      output = (output + chunk.toString()).slice(-12000);
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      output = (output + chunk.toString()).slice(-12000);
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 &&
      (!args.includes("--test") ||
        (/(?:tests [1-9]|[1-9] tests)/.test(output) &&
          /skipped 0/.test(output))) &&
      (!args.includes("scripts/http-smoke.ts") ||
        output.includes("HTTP smoke passed"))
        ? resolve()
        : reject(
            new Error(
              `Local check failed or produced no required test evidence (${code})`,
            ),
          ),
    );
  });
}
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("discovery_test");
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  console.log(
    "Migrations applied twice successfully to disposable local PostgreSQL.",
  );
  await run([
    "--import",
    "tsx",
    "--test",
    "tests/core.test.ts",
    "tests/learning.test.ts",
    "tests/reader-search.test.ts",
    "tests/review.test.ts",
    "tests/contributions.test.ts",
    "tests/release-controls.test.ts",
    "tests/database.test.ts",
    ...(process.env.QA_FIXTURE_PUBLICATION === "true"
      ? []
      : ["tests/operations.test.ts"]),
    "tests/security.test.ts",
    "tests/feeds.test.ts",
    "tests/monitoring.test.ts",
    ...(process.env.QA_FIXTURE_PUBLICATION === "true"
      ? ["tests/verification.test.ts"]
      : []),
  ]);
  await run(["--import", "tsx", "scripts/http-smoke.ts"]);
  const originalDatabase = env.DATABASE_URL!,
    originalTestDatabase = env.TEST_DATABASE_URL!;
  await pg.createDatabase("discovery_demo_test");
  env.DATABASE_URL = originalDatabase.replace(
    "/discovery_test",
    "/discovery_demo_test",
  );
  env.TEST_DATABASE_URL = env.DATABASE_URL;
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  if (process.env.QA_FIXTURE_PUBLICATION === "true") {
    await run([
      "--import",
      "tsx",
      "--input-type=module",
      "--eval",
      'process.env.LOCAL_DEMO_MODE="true"; const {seedDemo}=await import("./src/lib/demo-seed.ts"); const {db}=await import("./src/lib/db.ts"); console.log(JSON.stringify(await seedDemo())); await db().end();',
    ]);
  } else await run(["--import", "tsx", "--test", "tests/demo.test.ts"]);
  env.LOCAL_DEMO_MODE = "true";
  await run(["--import", "tsx", "scripts/http-smoke.ts"]);
  await run(["--import", "tsx", "scripts/reader-availability-test.ts"]);
  env.LOCAL_DEMO_MODE = "false";
  env.DATABASE_URL = originalDatabase;
  env.TEST_DATABASE_URL = originalTestDatabase;
  await pg.createDatabase("discovery_restore");
  const sourceUrl = env.DATABASE_URL!;
  const restoredUrl = sourceUrl.replace(
    "/discovery_test",
    "/discovery_restore",
  );
  env.TEST_RESTORE_URL = restoredUrl;
  env.DATABASE_URL = restoredUrl;
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  env.DATABASE_URL = sourceUrl;
  env.TEST_RESTORE_URL = restoredUrl;
  await run(["--import", "tsx", "scripts/recovery-test.ts"]);
} finally {
  await pg.stop().catch(() => {});
  await rm(directory, { recursive: true, force: true });
}
