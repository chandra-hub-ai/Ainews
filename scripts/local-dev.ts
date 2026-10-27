import EmbeddedPostgres from "embedded-postgres";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { resolve, join } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { Pool } from "pg";
import { passwordHash, base32, seal } from "../src/lib/auth";
if (process.env.NODE_ENV === "production")
  throw new Error("Local development only");
const dir = resolve(".local");
await mkdir(dir, { recursive: true, mode: 0o700 });
const configPath = join(dir, "config.json");
let config: {
  password: string;
  session: string;
  token: string;
  job: string;
  username: string;
  adminPassword: string;
  totp: string;
};
try {
  config = JSON.parse(await readFile(configPath, "utf8"));
} catch {
  config = {
    password: randomBytes(24).toString("hex"),
    session: randomBytes(32).toString("hex"),
    token: randomBytes(32).toString("hex"),
    job: randomBytes(32).toString("hex"),
    username: "local-editor",
    adminPassword: randomBytes(24).toString("hex"),
    totp: base32(randomBytes(20)),
  };
  await writeFile(configPath, JSON.stringify(config, null, 2), {
    mode: 0o600,
    flag: "wx",
  });
}
const port = Number(process.env.LOCAL_DB_PORT || 55439),
  appPort = Number(process.env.LOCAL_APP_PORT || 3000);
const pg = new EmbeddedPostgres({
  databaseDir: join(dir, "db"),
  port,
  user: "localdev",
  password: config.password,
  persistent: true,
  authMethod: "scram-sha-256",
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1", "-k", dir],
  createPostgresUser: false,
  onLog: () => {},
  onError: () => {},
});
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "development",
  DATABASE_URL: `postgresql://localdev:${config.password}@127.0.0.1:${port}/discovery_local`,
  APP_URL: `http://127.0.0.1:${appPort}`,
  SESSION_SECRET: config.session,
  TOKEN_SECRET: config.token,
  JOB_SECRET: config.job,
  EMAIL_TRANSPORT: "capture",
  LOCAL_DEMO_MODE: "true",
  PUBLIC_INDEXING_ENABLED: "false",
  SIGNUP_ENABLED: "false",
  PRODUCT_LOCAL_PREVIEW: "false",
  READERS_ENABLED: "false",
  READER_POLICIES_APPROVED: "false",
  ANALYTICS_ENABLED: "false",
  EXTERNAL_REDIRECTS_ENABLED: "false",
  DATA_LOCAL_PREVIEW: "false",
  CONTRIBUTOR_ACCESS_ENABLED: "false",
  CONTRIBUTOR_SUBMISSIONS_ENABLED: "false",
  CONTRIBUTOR_TERMS_APPROVED: "false",
  CONTRIBUTOR_LOCAL_FIXTURES: "false",
  PUBLICATION_ENABLED: "false",
  EMAIL_ENABLED: "false",
  RESEND_API_KEY: "",
  RESEND_WEBHOOK_SECRET: "",
  CAMPAIGNS_ENABLED: "false",
  POLICIES_APPROVED: "false",
  LLM_ENABLED: "false",
  LLM_API_KEY: "",
  INGEST_ENABLED: "false",
  NEXT_DIST_DIR: ".next-local",
  NEXT_TELEMETRY_DISABLED: "1",
};
process.env.SESSION_SECRET = config.session;
async function run(args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("Local command failed")),
    );
  });
}
let server: ReturnType<typeof spawn> | undefined;
const stop = () => server?.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
try {
  try {
    await access(join(dir, "db", "PG_VERSION"));
  } catch {
    await pg.initialise();
  }
  await pg.start();
  const bootstrap = pg.getPgClient("postgres", "127.0.0.1");
  await bootstrap.connect();
  try {
    if (
      !(
        await bootstrap.query(
          "SELECT 1 FROM pg_database WHERE datname='discovery_local'",
        )
      ).rowCount
    )
      await pg.createDatabase("discovery_local");
  } finally {
    await bootstrap.end();
  }
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  await run(["--import", "tsx", "scripts/seed.ts"]);
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  await pool.query(
    "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4) ON CONFLICT(username) DO NOTHING",
    [
      randomUUID(),
      config.username,
      passwordHash(config.adminPassword),
      seal(config.totp),
    ],
  );
  await pool.end();
  console.log(`Local-only preview: ${env.APP_URL}
Named admin enrollment is in .local/config.json (private). Import its totp seed into an authenticator. All external delivery, AI and ingestion are forced OFF.`);
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(appPort),
    ],
    { env, stdio: "inherit" },
  );
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.once("exit", () => resolve());
  });
} finally {
  stop();
  await pg.stop().catch(() => {});
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}
