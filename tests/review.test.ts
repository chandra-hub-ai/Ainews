import test from "node:test";
import assert from "node:assert/strict";
import {
  REVIEW_OFF,
  reviewRequested,
  reviewReady,
  reviewReaderPath,
} from "../src/lib/review-policy";
import { reviewAuthorized } from "../src/lib/review-auth";
import { demoAllowed } from "../src/lib/demo";
import { learningPreviewAllowed } from "../src/lib/learning/visibility";
import { indexingEnabled } from "../src/lib/seo";
const safe: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  APP_URL: "https://review.example.invalid",
  DATABASE_URL:
    "postgresql://review_reader:synthetic@127.0.0.1:5432/discovery_review",
  REVIEW_MODE: "true",
  REVIEW_DATABASE_ISOLATED: "true",
  REVIEW_READ_ONLY_DB: "true",
  REVIEW_USERNAME: "friends",
  REVIEW_PASSWORD: "synthetic-test-only-password-123456789",
  EMAIL_TRANSPORT: "capture",
};
for (const key of REVIEW_OFF) safe[key] = "false";
test("protected review requires explicit complete safe configuration; defaults never enable it", () => {
  assert(!reviewRequested({ NODE_ENV: "test" }));
  assert(reviewReady(safe));
  assert(demoAllowed(safe));
  assert(learningPreviewAllowed(safe));
  assert(!indexingEnabled(safe));
  assert(!indexingEnabled({ ...safe, PUBLIC_INDEXING_ENABLED: "true" }));
  for (const patch of [
    { REVIEW_MODE: "TRUE" },
    {
      DATABASE_URL:
        "postgresql://review_reader:synthetic@remote.invalid/discovery_review",
    },
    { REVIEW_PASSWORD: "" },
    { REVIEW_PASSWORD: "short" },
    { REVIEW_USERNAME: "bad:user" },
    { REVIEW_DATABASE_ISOLATED: "false" },
    { REVIEW_READ_ONLY_DB: "false" },
    { DATABASE_URL: "postgresql://localdev:secret@localhost/discovery_local" },
    { APP_URL: "http://review.example.invalid" },
    { APP_URL: "https://review.example.invalid/path" },
    { APP_URL: "https://user:secret@review.example.invalid" },
    { EMAIL_TRANSPORT: "provider" },
    { RESEND_API_KEY: "synthetic-canary" },
    { LLM_API_KEY: "synthetic-canary" },
    ...REVIEW_OFF.map((key) => ({ [key]: "true" })),
    ...REVIEW_OFF.map((key) => ({ [key]: undefined })),
  ]) {
    const env = { ...safe, ...patch };
    assert(!reviewReady(env), JSON.stringify(Object.keys(patch)));
    assert(!demoAllowed(env));
    assert(!learningPreviewAllowed(env));
  }
  assert(
    !demoAllowed({
      NODE_ENV: "production",
      LOCAL_DEMO_MODE: "true",
      APP_URL: "http://127.0.0.1:3000",
    }),
  );
});
test("review authorization is required, bounded and independent of administrator cookies", () => {
  const auth =
    "Basic " +
    Buffer.from(safe.REVIEW_USERNAME + ":" + safe.REVIEW_PASSWORD).toString(
      "base64",
    );
  assert(reviewAuthorized(auth, safe));
  for (const value of [
    null,
    "",
    "Bearer synthetic",
    "Basic !!!",
    "Basic " + Buffer.from("friends:wrong").toString("base64"),
    "Basic " + "a".repeat(3000),
  ])
    assert(!reviewAuthorized(value, safe));
  assert(!reviewAuthorized(auth, { ...safe, REVIEW_PASSWORD: "" }));
});
test("review route allowlist includes readers and assets but excludes administration, APIs and lifecycle writes", () => {
  for (const path of [
    "/",
    "/learn",
    "/learn/paths/build-agent",
    "/products/claude-code",
    "/demo/sources/demo-model",
    "/_next/static/test.js",
    "/robots.txt",
    "/sitemap.xml",
  ])
    assert(reviewReaderPath(path));
  for (const path of [
    "/admin",
    "/admin/operations",
    "/api/jobs",
    "/api/newsletter",
    "/newsletter/manage",
    "/go/test",
    "/.local/config.json",
    "/.env",
    "/learn/../admin",
    "/products/%2e%2e/admin",
  ])
    assert(!reviewReaderPath(path));
});
test("review service gates refuse even synthetic unsafe flags before database or transport", async () => {
  const keys = [
    ...Object.keys(safe),
    "INGEST_ENABLED",
    "LLM_ENABLED",
    "EMAIL_ENABLED",
    "SIGNUP_ENABLED",
    "PUBLICATION_ENABLED",
  ];
  const prior = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(safe)) process.env[key] = value;
    for (const key of [
      "INGEST_ENABLED",
      "LLM_ENABLED",
      "EMAIL_ENABLED",
      "SIGNUP_ENABLED",
      "PUBLICATION_ENABLED",
    ])
      process.env[key] = "true";
    const { signupEnabled, publicationEnabled } =
      await import("../src/lib/release-controls");
    assert(!signupEnabled());
    assert(!publicationEnabled());
    assert(!indexingEnabled(process.env));
    let calls = 0;
    const fake = async () => {
      calls++;
      throw new Error("Transport must not run");
    };
    const { ingest } = await import("../src/lib/ingestion");
    assert.deepEqual(await ingest(fake), { disabled: true });
    const { deliver } = await import("../src/lib/email");
    assert.deepEqual(await deliver(fake), { disabled: true });
    const { generateDraft } = await import("../src/lib/drafts");
    await assert.rejects(generateDraft("canary", "canary", fake), /disabled/);
    const { db } = await import("../src/lib/db");
    assert.throws(() => db(), /Unsafe review/);
    assert.equal(calls, 0);
  } finally {
    for (const [key, value] of prior)
      value === undefined
        ? delete process.env[key]
        : (process.env[key] = value);
  }
});
