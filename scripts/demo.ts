import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
// This CLI only uses the launcher-owned local database. Caller-supplied production credentials are ignored.
const config = JSON.parse(
  await readFile(resolve(".local/config.json"), "utf8"),
);
const port = Number(process.env.LOCAL_DB_PORT || 55439),
  appPort = Number(process.env.LOCAL_APP_PORT || 3000);
Object.assign(process.env, {
  NODE_ENV: "development",
  DATABASE_URL: `postgresql://localdev:${config.password}@127.0.0.1:${port}/discovery_local`,
  APP_URL: `http://127.0.0.1:${appPort}`,
  TOKEN_SECRET: config.token,
  SESSION_SECRET: config.session,
  LOCAL_DEMO_MODE: "true",
  EMAIL_TRANSPORT: "capture",
  EMAIL_ENABLED: "false",
  CAMPAIGNS_ENABLED: "false",
  LLM_ENABLED: "false",
  INGEST_ENABLED: "false",
  RESEND_API_KEY: "",
  LLM_API_KEY: "",
});
const { seedDemo } = await import("../src/lib/demo-seed");
const { db } = await import("../src/lib/db");
try {
  console.log(JSON.stringify(await seedDemo()));
} finally {
  await db().end();
}
