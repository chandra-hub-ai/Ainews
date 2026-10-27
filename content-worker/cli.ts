// Independent entry point. No web server, provider SDK or collection adapter is started.
import { readFile } from "node:fs/promises";
import { runWorker, workerConfiguration } from "./worker";
const [command, input, ...flags] = process.argv.slice(2);
if (
  ![
    "validate",
    "dry-run",
    "prepare",
    "import-preview",
    "apply-drafts",
    "rollback-drafts",
  ].includes(command) ||
  !input ||
  flags.some((f) => !["--retry", "--local-owner"].includes(f))
)
  throw Error(
    "Use validate|dry-run|prepare|import-preview <local-file>, or apply-drafts|rollback-drafts <dry-run-id>; optional --retry and --local-owner",
  );
if (
  command === "apply-drafts" ||
  command === "rollback-drafts" ||
  command === "import-preview"
) {
  if (flags.includes("--local-owner")) {
    const c = JSON.parse(await readFile(".local/config.json", "utf8"));
    process.env.CONTENT_WORKER_DATABASE_URL =
      "postgresql://localdev:" +
      encodeURIComponent(c.password) +
      "@127.0.0.1:" +
      Number(process.env.CONTENT_WORKER_DB_PORT || 55439) +
      "/discovery_local";
  }
  const u = new URL(
    process.env.CONTENT_WORKER_DATABASE_URL || "http://invalid",
  );
  if (
    !["127.0.0.1", "localhost"].includes(u.hostname) ||
    ![
      "/discovery_local",
      "/discovery_product_test",
      "/discovery_offline_test",
    ].includes(u.pathname)
  )
    throw Error(
      "Explicit loopback CONTENT_WORKER_DATABASE_URL required; do not use the web server configuration",
    );
  process.env.DATABASE_URL = u.href;
  for (const key of [
    "INGEST_ENABLED",
    "LLM_ENABLED",
    "EMAIL_ENABLED",
    "CAMPAIGNS_ENABLED",
    "SIGNUP_ENABLED",
    "PUBLICATION_ENABLED",
    "PUBLIC_INDEXING_ENABLED",
    "CONTRIBUTOR_ACCESS_ENABLED",
    "CONTRIBUTOR_SUBMISSIONS_ENABLED",
    "ANALYTICS_ENABLED",
    "EXTERNAL_REDIRECTS_ENABLED",
  ])
    process.env[key] = "false";
  process.env.REVIEW_MODE = "false";
  if (workerConfiguration.emergencyStop)
    throw Error("Worker emergency stop active");
  const { previewBundle, applyBundle, rollbackBundle } =
    await import("../src/lib/offline/store");
  const actor = "offline-content-worker";
  try {
    if (command === "import-preview") {
      const s = await readFile(input, "utf8");
      if (Buffer.byteLength(s) > workerConfiguration.maxOutputBytes)
        throw Error("Bundle too large");
      console.log(
        JSON.stringify(await previewBundle(JSON.parse(s), actor), null, 2),
      );
    } else
      console.log(
        JSON.stringify(
          await (command === "rollback-drafts"
            ? rollbackBundle(input, actor)
            : applyBundle(input, actor)),
        ),
      );
  } finally {
    const { db } = await import("../src/lib/db");
    await db().end();
  }
} else
  console.log(
    JSON.stringify(
      await runWorker(input, command as "validate" | "dry-run" | "prepare", {
        retry: flags.includes("--retry"),
      }),
      null,
      2,
    ),
  );
