import { profileReviewHash } from "../src/lib/contributions/workflow";
// Synthetic, disposable invitation-only contributor fixture. Never uses .local/.
import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { REVIEW_OFF } from "../src/lib/review-policy";
import { db } from "../src/lib/db";
import { passwordHash, base32, seal, totp } from "../src/lib/auth";
import { createFixtureContributor } from "../src/lib/contributions/auth";
import {
  emptyDocument,
  reviewerChecklist,
} from "../src/lib/contributions/schema";
const verify = process.argv.includes("--verify");
const unitOnly = process.argv.includes("--unit-only");
async function freePort() {
  const s = createServer();
  await new Promise<void>((resolve, reject) => {
    s.once("error", reject);
    s.listen(0, "127.0.0.1", resolve);
  });
  const p = (s.address() as { port: number }).port;
  await new Promise<void>((resolve) => s.close(() => resolve()));
  return p;
}
const port = verify
  ? await freePort()
  : Number(process.env.CONTRIBUTOR_APP_PORT || 3410);
if (
  !Number.isInteger(port) ||
  port < 1024 ||
  port > 65535 ||
  [3000, 3001].includes(port)
)
  throw Error("Use a separate local fixture port");
const dir = await mkdtemp(join(tmpdir(), "savan-contributor-fixture-")),
  dbPort = await freePort(),
  dbPassword = randomBytes(24).toString("hex"),
  base = "http://127.0.0.1:" + port;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: "test",
  REVIEW_MODE: "false",
  LOCAL_DEMO_MODE: "false",
  LEARN_PREVIEW_ENABLED: "false",
  APP_URL: base,
  DATABASE_URL: `postgresql://fixture:${dbPassword}@127.0.0.1:${dbPort}/discovery_contributor_test`,
  TEST_DATABASE_URL: "",
  SESSION_SECRET: randomBytes(32).toString("hex"),
  TOKEN_SECRET: randomBytes(32).toString("hex"),
  JOB_SECRET: randomBytes(32).toString("hex"),
  EMAIL_TRANSPORT: "capture",
  LLM_API_KEY: "",
  RESEND_API_KEY: "",
  RESEND_WEBHOOK_SECRET: "",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_DIST_DIR: ".next-contributor-fixture/" + port,
};
for (const key of REVIEW_OFF) env[key] = "false";
Object.assign(env, {
  CONTRIBUTOR_ACCESS_ENABLED: "true",
  CONTRIBUTOR_SUBMISSIONS_ENABLED: "true",
  CONTRIBUTOR_TERMS_APPROVED: "false",
  CONTRIBUTOR_LOCAL_FIXTURES: "true",
});
Object.assign(process.env, env);
const pg = new EmbeddedPostgres({
  databaseDir: join(dir, "db"),
  port: dbPort,
  user: "fixture",
  password: dbPassword,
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
async function run(args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["--import", "./scripts/review-http-guard.mjs", ...args],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    child.stderr.on("data", (b) => process.stderr.write(b));
    child.stdout.on("data", (b) => process.stdout.write(b));
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0 ? resolve() : reject(Error("Fixture initialization failed")),
    );
  });
}
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("discovery_contributor_test");
  await run(["--import", "tsx", "scripts/migrate.ts"]);
  const writerPassword = randomBytes(24).toString("hex"),
    otherPassword = randomBytes(24).toString("hex"),
    editorPassword = randomBytes(24).toString("hex"),
    seed = base32(randomBytes(20));
  await createFixtureContributor(
    "fixture-writer",
    "Synthetic Local Writer",
    writerPassword,
  );
  await createFixtureContributor(
    "fixture-other",
    "Synthetic Other Writer",
    otherPassword,
  );
  await db().query(
    "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
    [randomUUID(), "fixture-editor", passwordHash(editorPassword), seal(seed)],
  );
  if (unitOnly) {
    env.TEST_DATABASE_URL = env.DATABASE_URL;
    await run(["--import", "tsx", "--test", "tests/contributions.test.ts"]);
  } else {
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
    for (const stream of [server.stdout, server.stderr])
      stream?.on("data", (b) => {
        logs = (logs + b).slice(-4000);
      });
    let ready = false;
    for (let i = 0; i < 120; i++) {
      if (server.exitCode !== null)
        throw Error("Fixture server exited: " + logs);
      try {
        const r = await fetch(base + "/api/health", {
          signal: AbortSignal.timeout(2000),
        });
        if (r.status === 200) {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    if (!ready) throw Error("Fixture server did not become ready: " + logs);
    if (!verify) {
      const file = join(dir, "access.json");
      await writeFile(
        file,
        JSON.stringify(
          {
            url: base,
            warning:
              "Synthetic disposable local accounts; no real contributors, emails or publication.",
            writer: { username: "fixture-writer", password: writerPassword },
            other: { username: "fixture-other", password: otherPassword },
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
        `Synthetic contributor fixture: ${base}/contribute\nPrivate local credentials: ${file}\nOwner data is not copied. No services or publication enabled. Ctrl-C removes this fixture.`,
      );
      await new Promise((resolve) => server!.once("exit", resolve));
    } else {
      let checks = 0;
      async function req(path: string, init: RequestInit = {}, status = 200) {
        const r = await fetch(base + path, {
          ...init,
          redirect: "manual",
          signal: AbortSignal.timeout(90000),
        });
        assert.equal(r.status, status, path);
        checks++;
        return r;
      }
      const form = (data: Record<string, string>, cookie = "") => ({
        method: "POST",
        headers: {
          Origin: base,
          "Content-Type": "application/x-www-form-urlencoded",
          Cookie: cookie,
        },
        body: new URLSearchParams(data),
      });
      const login = async (username: string, password: string) => {
        const r = await req(
          "/api/contributor/session",
          form({ username, password }),
          303,
        );
        return r.headers.get("set-cookie")!.split(";")[0];
      };
      // Passwords never appear in logs, URLs, invitation messages or real email.
      await req("/contribute");
      await req("/contribute/workspace");
      await req(
        "/api/contributor/session",
        form({ username: "fixture-writer", password: "incorrect" }),
        401,
      );
      const writer = await login("fixture-writer", writerPassword),
        other = await login("fixture-other", otherPassword);
      async function action(
        value: unknown,
        cookie = writer,
        status = 200,
        origin = base,
      ) {
        return req(
          "/api/contributor/documents",
          {
            method: "POST",
            headers: {
              Origin: origin,
              Cookie: cookie,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(value),
          },
          status,
        );
      }
      const document = {
        ...emptyDocument,
        title: "SYNTHETIC private contributor tutorial",
        summary:
          "Synthetic local material to verify contributor ownership and editorial review.",
        body: "Synthetic private workflow content. It describes no real contributor, product or performance result. <script>DO_NOT_EXECUTE()</script>",
        audience: "Synthetic local reviewers",
        kind: "Tutorial",
        references: ["https://example.invalid/reference"],
        attribution_name: "Synthetic Local Writer",
        conflicts: "None — synthetic fixture",
        ai_disclosure: "None — synthetic fixture",
        rights: true,
        terms_accepted: true,
      };
      await action(
        { action: "save", document },
        writer,
        400,
        "http://unexpected.invalid",
      );
      let row = await (await action({ action: "save", document })).json();
      const id = row.id;
      await req("/api/contributor/documents?id=" + id, {}, 404);
      const own = await req("/contribute/workspace/" + id, {
        headers: { Cookie: writer },
      });
      const html = await own.text();
      assert(html.includes("&lt;script&gt;"));
      assert(!html.includes("<script>DO_NOT_EXECUTE"));
      assert(!html.includes('type="file"'));
      assert(own.headers.get("cache-control")?.includes("no-store"));
      await req(
        "/contribute/workspace/" + id,
        { headers: { Cookie: other } },
        404,
      );
      await req(
        "/api/contributor/documents?id=" + id,
        { headers: { Cookie: other } },
        404,
      );
      await action(
        { action: "save", id, version: row.version, document },
        other,
        400,
      );
      await action(
        { action: "save", id, version: row.version + 1, document },
        writer,
        409,
      );
      await action(
        {
          action: "save",
          id,
          version: row.version,
          document: { ...document, references: ["javascript:alert(1)"] },
        },
        writer,
        400,
      );
      await req(
        "/api/contributor/documents",
        {
          method: "POST",
          headers: {
            Cookie: writer,
            Origin: base,
            "Content-Type": "multipart/form-data; boundary=fixture",
          },
          body: "unsupported binary",
        },
        400,
      );
      row = await (
        await action({ action: "submit", id, version: row.version, document })
      ).json();
      const editorLogin = await req(
        "/api/admin/session",
        form({
          username: "fixture-editor",
          password: editorPassword,
          code: totp(seed, Math.floor(Date.now() / 30000)),
        }),
        303,
      );
      const editor = editorLogin.headers.get("set-cookie")!.split(";")[0];
      const privateRow = await (
        await req("/api/contributor/documents?id=" + id, {
          headers: { Cookie: writer },
        })
      ).json();
      const decision = new URLSearchParams({
        id,
        version: String(privateRow.version),
        revision: privateRow.current_revision_id,
        action: "approve",
        feedback: "Synthetic contributor-visible approval note.",
        internal: "PRIVATE_HTTP_NOTE_CANARY",
        profile_hash: profileReviewHash(
          { slug: "fixture-writer", bio: "", affiliation: "", links: [] },
          document.attribution_name,
        ),
      });
      for (const key of reviewerChecklist) decision.append("checklist", key);
      await req(
        "/api/admin/contributions",
        {
          method: "POST",
          headers: {
            Origin: base,
            Cookie: writer,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: decision,
        },
        400,
      );
      await req("/admin/contributions", { headers: { Cookie: editor } });
      await req(
        "/api/admin/contributions",
        {
          method: "POST",
          headers: {
            Origin: base,
            Cookie: editor,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: decision,
        },
        303,
      );
      const content = (
        await db().query(
          "SELECT * FROM content WHERE contributor_submission_id=$1",
          [id],
        )
      ).rows[0];
      assert.equal(content.status, "draft");
      assert(!content.verified_at && !content.published_at);
      await req(
        "/api/admin/content",
        form(
          {
            id: content.id,
            version: String(content.version),
            action: "publish",
          },
          editor,
        ),
        503,
      );
      const visible = await (
        await req("/api/contributor/documents?id=" + id, {
          headers: { Cookie: writer },
        })
      ).json();
      assert(!JSON.stringify(visible).includes("PRIVATE_HTTP_NOTE_CANARY"));
      await req("/releases/" + content.slug, {}, 404);
      await req("/authors/fixture-writer", {}, 404);
      for (const path of [
        "/",
        "/search?q=SYNTHETIC",
        "/topics/ai-models",
        "/sitemap.xml",
      ])
        assert(!(await (await req(path)).text()).includes(document.title));
      row = await (
        await action({
          action: "save",
          id,
          version: visible.version,
          document: { ...document, title: document.title + " revised" },
        })
      ).json();
      assert(
        !(
          await db().query(
            "SELECT approved_revision_id FROM contributor_submissions WHERE id=$1",
            [id],
          )
        ).rows[0].approved_revision_id,
      );
      await action({
        action: "request",
        id,
        kind: "correction",
        message: "Synthetic correction request; no instant deletion.",
      });
      const requestId = (
        await db().query(
          "SELECT id FROM contribution_requests WHERE submission_id=$1",
          [id],
        )
      ).rows[0].id;
      await req(
        "/api/admin/contributions",
        form(
          {
            id: requestId,
            action: "close_request",
            feedback: "Synthetic resolution recorded for review.",
          },
          editor,
        ),
        303,
      );
      await req(
        "/api/admin/contributions",
        form(
          {
            id: requestId,
            action: "close_request",
            feedback: "Must not overwrite the recorded resolution.",
          },
          editor,
        ),
        409,
      );
      const resolutions = await (
        await req("/api/contributor/documents?id=" + id, {
          headers: { Cookie: writer },
        })
      ).json();
      assert(
        resolutions.requests.some(
          (r: any) =>
            r.response === "Synthetic resolution recorded for review.",
        ),
      );
      row = await (
        await action({ action: "withdraw", id, version: row.version, document })
      ).json();
      assert.equal(row.state, "withdrawn");
      await req("/api/contributor/session", {
        method: "DELETE",
        headers: { Origin: base, Cookie: writer },
      });
      await req(
        "/api/contributor/documents?id=" + id,
        { headers: { Cookie: writer } },
        404,
      );
      assert.equal(
        (
          await db().query(
            "SELECT count(*)::int n FROM content WHERE status='published'",
          )
        ).rows[0].n,
        0,
      );
      assert.equal(
        (await db().query("SELECT count(*)::int n FROM outbox")).rows[0].n,
        0,
      );
      const result = {
        passed: true,
        httpChecks: checks,
        syntheticDisposableData: true,
        allContributedContentUnpublished: true,
        ownershipAndRoles: true,
        privateNotesSeparated: true,
        approvalInvalidatedAfterEdit: true,
        textEscapedAndUploadsRejected: true,
        logoutRevoked: true,
        noExternalCallsOrEmails: true,
        browserMobileKeyboard: "Not tested",
      };
      await writeFile(
        "docs/audit-evidence/contributor-http-results.json",
        JSON.stringify(result, null, 2) + "\n",
      );
      console.log(JSON.stringify(result));
    }
  }
} finally {
  stop();
  if (server && server.exitCode === null)
    await new Promise((resolve) => server!.once("exit", resolve));
  await db()
    .end()
    .catch(() => {});
  await pg.stop().catch(() => {});
  await rm(dir, { recursive: true, force: true });
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
}
