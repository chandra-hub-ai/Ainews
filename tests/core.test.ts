import { test } from "node:test";
import assert from "node:assert/strict";
import { publicUrl, equal, hash } from "../src/lib/security";
import { publishable } from "../src/lib/content";
import { approvedFeed } from "../src/lib/ingestion";
import { captureLinks } from "../src/lib/capture-links";
process.env.SESSION_SECRET = "a".repeat(64);
test("capture links allow only exact same-origin lifecycle bearer links", () => {
  const base = "http://127.0.0.1:3000";
  const path = "/newsletter/manage?token=" + "a".repeat(64);
  assert.equal(captureLinks(`${base}${path}\n${base}${path}`, base).length, 1);
  for (const value of [
    "https://evil.example" + path,
    "http://127.0.0.1:3001" + path,
    base + path + "&redirect=https://evil.example",
    base + path + "#fragment",
    base + "/admin?token=" + "a".repeat(64),
    base + "/newsletter/manage?token=invalid",
    "javascript:alert(1)",
  ])
    assert.deepEqual(captureLinks(value, base), []);
});
test("publication requires full, fresh source review", () => {
  const good = {
    status: "verified",
    verified_at: new Date(),
    source_url: "https://github.blog/a",
    summary: "Summary",
    implications: "Review",
    alternatives: "Compare",
    vendor: "GitHub",
    announced_at: new Date(),
    key_changes: "Changes",
  };
  assert.equal(publishable(good), true);
  assert.equal(publishable({ ...good, status: "draft" }), false);
  assert.equal(publishable({ ...good, verified_at: new Date(0) }), false);
  assert.equal(publishable({ ...good, implications: "" }), false);
});
test("feed fetching fails closed for non-allowlisted URLs", () => {
  for (const u of [
    "http://127.0.0.1",
    "https://169.254.169.254/",
    "https://github.blog.evil.com/feed/",
    "https://github.blog/feed/?redirect=x",
  ])
    assert.throws(() => approvedFeed(u));
  assert.equal(
    approvedFeed("https://github.blog/feed/").hostname,
    "github.blog",
  );
});
test("URL policies reject dangerous schemes and credentials", () => {
  for (const u of [
    "javascript:alert(1)",
    "http://example.com",
    "https://u:p@example.com",
    "https://127.0.0.1",
    "https://example.com:444",
  ])
    assert.throws(() => publicUrl(u));
});
test("constant-time comparison handles different lengths and deterministic digests", () => {
  assert.equal(equal("abc", "ab"), false);
  assert.equal(equal("abc", "abc"), true);
  assert.equal(hash("x"), hash("x"));
});
