import assert from "node:assert/strict";
const base = "http://127.0.0.1:3000";
let checked = 0;
async function page(path) {
  const r = await fetch(base + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(r.status, 200, path);
  const h = (await r.text())
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--.*?-->/gs, "");
  const ids = [...h.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, path + " unique IDs");
  assert.equal((h.match(/<h1\b/g) || []).length, 1, path + " one heading");
  assert(!/tabindex="[1-9]/.test(h), path + " natural tab order");
  for (const m of h.matchAll(/<label\b[^>]*for="([^"]+)"/g))
    assert(ids.includes(m[1]), path + " associated label");
  assert(h.includes('href="#main"'));
  checked++;
  return h;
}
const home = await page("/");
assert(home.includes("Understand AI."));
assert(home.includes("Choose with clarity."));
assert(home.includes('class="home-opening"'));
assert(home.includes('aria-label="What to expect"'));
assert(home.includes('class="home-editorial-list home-latest-list"'));
assert(home.includes('class="home-reading-grid"'));
assert(!home.includes('type="email"'));
assert(home.includes('aria-controls="reader-nav-panel"'));
assert(home.includes('aria-expanded="false"'));
assert(home.includes('id="reader-nav-panel"'));
assert(home.includes('data-open="false"'));
assert(home.includes('aria-label="Open menu"'));
const starts =
  home.match(/aria-label="Start exploring"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
assert.equal((starts.match(/<a\b/g) || []).length, 4);
const startingDestinations = [
  ...starts.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
];
assert.equal(startingDestinations.length, 4);
assert.deepEqual(
  startingDestinations.map((m) => m[1]),
  ["/products", "/compare", "/releases", "/learn/glossary"],
);
for (const [, href, label] of startingDestinations) {
  assert(
    !/<(?:button|input|select)\b/.test(label),
    "No nested controls in starting links",
  );
  assert(label.includes('class="home-action-title"'));
  assert(label.includes('class="home-action-arrow" aria-hidden="true"'));
  assert(
    label.replace(/<[^>]+>/g, "").trim().length > 10,
    "Meaningful link label",
  );
  await page(href);
}
assert(
  home.includes('<main id="main" tabindex="-1">'),
  "Skip-link target is focusable",
);
assert(!home.includes('id="reader-query"'));
assert(!home.includes("What are you deciding?"));
assert(home.includes("Practical guides"));
assert(home.includes("home-editorial-list"));
assert(
  home.indexOf('id="latest-heading"') < home.indexOf('id="tools-heading"'),
);
assert(
  home.indexOf('id="tools-heading"') < home.indexOf('id="guides-heading"'),
);
const nav = home.match(
  /aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/,
)?.[1];
assert(nav);
assert.deepEqual(
  [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
  ["/releases", "/products", "/compare", "/pricing", "/learn"],
);
let h = await page("/search?q=Claude&type=Tool");
assert(h.includes("/products/claude-code"));
assert(
  h.includes('aria-current="page" href="/search"') ||
    /href="\/search"[^>]*aria-current="page"/.test(h),
);
h = await page("/search?q=MCP");
assert(!h.includes("/learn/glossary#model-context-protocol"));
h = await page("/search?q=MCP&scope=preview&type=Glossary");
assert(h.includes("/learn/glossary#model-context-protocol"));
assert(/<option\b[^>]*selected[^>]*>Glossary<\/option>/.test(h));
h = await page("/search?q=MCP&scope=public&type=Glossary");
assert(h.includes("0 results"));
assert(!h.includes("content scope is unavailable"));
assert(!h.includes("/learn/glossary#model-context-protocol"));
assert(/<option\b[^>]*selected[^>]*>Glossary<\/option>/.test(h));
h = await page("/search?q=test&type=Unknown");
assert(h.includes("Unavailable result type"));
assert(h.includes("Reset search"));
h = await page("/search");
assert(/id="reader-query"[^>]*value=""/.test(h));
h = await page("/learn/paths");
assert(h.includes("/learn/paths/build-agent"));
h = await page("/learn/paths/build-agent");
assert(h.includes("?path=build-agent"));
h = await page("/learn/guides/connect-a-tool?path=build-agent");
assert(h.includes("Next step"));
assert(h.includes("Step 1 of 3"));
h = await page("/compare?left=github-copilot&right=claude-code");
const head = h.match(/<thead[\s\S]*?<\/thead>/)?.[0] || "";
assert(head.indexOf("GitHub Copilot") < head.indexOf("Claude Code"));
assert(h.includes('tabindex="0"'));
assert(h.includes("compare-provider"));
assert(h.includes("compare-left"));
assert(h.includes("compare-right"));
h = await page("/compare?left=claude-code&right=claude-code");
assert(h.includes("Choose two different"));
assert(!h.includes("<table"));
h = await page("/compare?provider=Anthropic");
assert(h.includes("Choose two available"));
assert(!h.includes("<table"));

h = await page("/products");
assert(h.includes('id="tool-provider"'));
assert(
  h.includes(
    'aria-label="View profile — Use cases and limitations for Claude Code"',
  ),
);
assert(h.includes("/compare?left=claude-code&amp;right="));
assert(h.includes("Capabilities and limitations"));
assert(h.includes("Coverage and evidence"));
assert(/id="tool-workflow"[^>]*value=""/.test(h));
h = await page("/products?q=terminal&topic=ai-coding-tools&provider=Anthropic");
assert(h.includes('href="/products/claude-code"'));
assert(!h.includes('href="/products/github-copilot"'));
assert(/value="Anthropic"[^>]*selected/.test(h));
assert(h.includes("Clear filter"));
h = await page("/products?provider=GitHub");
assert(h.includes('href="/products/github-copilot"'));
assert(!h.includes('href="/products/claude-code"'));
h = await page("/products?provider=Unavailable-provider");
assert(h.includes("Unknown provider"));
assert(h.includes("0 profiles"));
assert(h.includes("Show all profiles"));
h = await page("/products?q=zzzznomatch&provider=Anthropic");
assert(h.includes("No profiles match these filters"));
assert(!h.includes('href="/products/claude-code"'));
h = await page("/compare?left=claude-code&right=");
assert(h.includes("Choose a second profile to compare with Claude Code."));
assert(/value="claude-code"[^>]*selected/.test(h));
assert(!h.includes("<table"));
console.log(
  JSON.stringify({
    passed: true,
    pages: checked,
    scope:
      "Read-only HTTP and semantic assertions; no browser, mobile rendering or keyboard events tested.",
  }),
);
