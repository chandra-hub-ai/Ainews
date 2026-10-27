import { spawn } from "node:child_process";
import { createServer } from "node:net";
import assert from "node:assert/strict";
if (
  process.env.NODE_ENV !== "test" ||
  process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.TEST_DATABASE_URL || "http://invalid").hostname,
  ) ||
  !new URL(process.env.TEST_DATABASE_URL!).pathname.endsWith("_test")
)
  throw new Error("Disposable loopback test database required");
const socket = createServer();
await new Promise<void>((resolve, reject) => {
  socket.once("error", reject);
  socket.listen(0, "127.0.0.1", resolve);
});
const port = (socket.address() as { port: number }).port;
await new Promise<void>((resolve) => socket.close(() => resolve()));
const base = "http://127.0.0.1:" + port;
const child = spawn(
  process.execPath,
  [
    ...(process.env.QA_FIXTURE_PUBLICATION === "true"
      ? ["--import", "./scripts/local-http-guard.mjs"]
      : []),
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: {
      ...process.env,
      APP_URL: base,
      NODE_ENV: "development",
      NEXT_DIST_DIR: ".next-http-test/" + port,
      NEXT_TELEMETRY_DISABLED: "1",
      SIGNUP_ENABLED: "false",
      PUBLICATION_ENABLED: "false",
      EMAIL_ENABLED: "false",
      LLM_ENABLED: "false",
      INGEST_ENABLED: "false",
    },
    stdio: "ignore",
  },
);
let startupError: Error | undefined;
child.on("error", (error) => {
  startupError = error;
});
const request = (path: string, init?: RequestInit) =>
  fetch(base + path, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(45000),
  });
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (startupError)
      throw new Error("HTTP QA startup failed: " + startupError.message);
    if (child.exitCode !== null)
      throw new Error(
        "HTTP QA server exited before readiness (" + child.exitCode + ")",
      );
    try {
      if (
        (
          await fetch(base + "/api/health", {
            signal: AbortSignal.timeout(1500),
          })
        ).status === 200
      ) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert(ready, "HTTP server ready");

  const response = await request("/newsletter");
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/gi,
    "",
  );
  assert(html.includes("New signups are not available"));
  assert(!/<input[^>]*type="email"/.test(html));
  assert(!/<form[\s>]/.test(html));
  assert(
    html.includes('href="/newsletter/manage"'),
    "Existing management route preserved",
  );
  const post = await request("/api/newsletter", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "never-collected@example.invalid",
      topics: ["AI News"],
      marketing: false,
      website: "",
    }),
  });
  assert.equal(post.status, 503);
  const { db } = await import("../src/lib/db");
  assert.equal(
    (
      await db().query("SELECT count(*) FROM subscribers WHERE email=$1", [
        "never-collected@example.invalid",
      ])
    ).rows[0].count,
    "0",
  );
  await db().end();
  console.log(
    "Disabled signup HTTP passed: no address form, no collection promise, POST refused, no subscriber created, existing management link preserved.",
  );
} finally {
  child.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    if (child.exitCode !== null) resolve();
    else child.once("exit", () => resolve());
  });
}
