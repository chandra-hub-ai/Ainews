import test from "node:test";
import assert from "node:assert/strict";
import { subscribe } from "../src/lib/newsletter";
import { editorial } from "../src/lib/editorial";
import {
  signupEnabled,
  publicationEnabled,
  requireSignupEnabled,
  requirePublicationEnabled,
} from "../src/lib/release-controls";

test("release controls fail closed independently; blocked services refuse before database access", async () => {
  const saved = { ...process.env };
  try {
    process.env.DATABASE_URL = "";
    for (const value of [undefined, "false", "TRUE", "1", ""]) {
      if (value === undefined) {
        delete process.env.SIGNUP_ENABLED;
        delete process.env.PUBLICATION_ENABLED;
      } else {
        process.env.SIGNUP_ENABLED = value;
        process.env.PUBLICATION_ENABLED = value;
      }
      assert.equal(signupEnabled(), false);
      assert.equal(publicationEnabled(), false);
      await assert.rejects(
        subscribe("fixture@example.invalid", ["AI News"], false),
        /Signup collection is disabled/,
      );
      await assert.rejects(
        editorial("not-a-uuid", "publish", "fixture", {}),
        /Publication is disabled/,
      );
    }
    process.env.SIGNUP_ENABLED = "true";
    assert.doesNotThrow(requireSignupEnabled);
    assert.throws(requirePublicationEnabled, /disabled/);
    process.env.SIGNUP_ENABLED = "false";
    process.env.PUBLICATION_ENABLED = "true";
    assert.doesNotThrow(requirePublicationEnabled);
    assert.throws(requireSignupEnabled, /disabled/);
  } finally {
    for (const key of Object.keys(process.env))
      if (!(key in saved)) delete process.env[key];
    Object.assign(process.env, saved);
  }
});

test("disabled signup HTTP rejects before rate-limit or subscriber writes", async () => {
  const prior = process.env.SIGNUP_ENABLED;
  const dbPrior = process.env.DATABASE_URL;
  const appPrior = process.env.APP_URL;
  try {
    process.env.SIGNUP_ENABLED = "false";
    process.env.DATABASE_URL = "";
    process.env.APP_URL = "http://localhost:3000";
    const { POST } = await import("../src/app/api/newsletter/route");
    const response = await POST(
      new Request("http://localhost:3000/api/newsletter", {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/json",
        },
        body: "{}",
      }),
    );
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /disabled/);
  } finally {
    for (const [key, value] of [
      ["SIGNUP_ENABLED", prior],
      ["DATABASE_URL", dbPrior],
      ["APP_URL", appPrior],
    ]) {
      if (value === undefined) delete process.env[key!];
      else process.env[key!] = value;
    }
  }
});

test("CI database and polling safety guard use the same disposable naming contract", async () => {
  const { readFile } = await import("node:fs/promises");
  const ci = await readFile(".github/workflows/ci.yml", "utf8");
  assert.match(ci, /POSTGRES_DB: discovery_test/);
  assert.match(ci, /pg_isready -U app -d discovery_test/);
  const urls = [
    ...ci.matchAll(/(?:DATABASE_URL|TEST_DATABASE_URL): (.+)/g),
  ].map((m) => new URL(m[1].trim()));
  assert.equal(urls.length, 2);
  assert.equal(urls[0].href, urls[1].href);
  assert.equal(urls[0].hostname, "localhost");
  assert.match(urls[0].pathname, /_test$/);
});
