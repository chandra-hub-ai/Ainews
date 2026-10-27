import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanQuery,
  searchRecords,
  type SearchRecord,
} from "../src/lib/reader-search";
const records: SearchRecord[] = [
  {
    title: "Public coding tool",
    description: "Editor workflow",
    href: "/products/tool",
    type: "Tool",
  },
  {
    title: "Model Context Protocol",
    description: "Tool integration",
    aliases: ["MCP"],
    href: "/learn/glossary#model-context-protocol",
    type: "Glossary",
    draft: true,
  },
];
test("reader search keeps local drafts out of published results even in preview mode", () => {
  assert.equal(searchRecords(records, "tool", "", "public", true).length, 1);
  assert.equal(searchRecords(records, "MCP", "", "public", true).length, 0);
  assert.equal(searchRecords(records, "MCP", "", "preview", false).length, 0);
  assert.equal(searchRecords(records, "MCP", "", "unknown", true).length, 0);
  assert.equal(
    searchRecords(records, "MCP", "", "preview", true)[0].type,
    "Glossary",
  );
});
test("search handles acronym aliases, multiword queries, type filters and bounded input", () => {
  assert.equal(
    searchRecords(records, "ｍｃｐ", "Glossary", "preview", true).length,
    1,
  );
  assert.equal(
    searchRecords(records, "editor workflow", "Tool", "public", false).length,
    1,
  );
  assert.equal(
    searchRecords(records, "coding", "Guide", "public", false).length,
    0,
  );
  assert.equal(searchRecords(records, "!!!", "", "public", false).length, 0);
  assert.equal(cleanQuery([" first ", "second"]), "first");
  assert.equal(cleanQuery("x".repeat(500)).length, 160);
});
