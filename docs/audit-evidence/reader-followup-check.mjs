import assert from "node:assert/strict";
const base = "http://127.0.0.1:3000";
const destinations = ["/releases", "/products", "/compare", "/pricing"];
const clean = (html) =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--.*?-->/gs, "");
async function page(path, status = 200) {
  const response = await fetch(base + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, status, path);
  const html = clean(await response.text());
  if (status === 200) {
    assert.match(
      html,
      /<main\b[^>]*id="main"[^>]*tabindex="-1"/,
      "Skip target accepts focus: " + path,
    );
    assert.match(
      html,
      /<a\b[^>]*href="#main"/,
      "Skip link points to main: " + path,
    );
    assert(
      !/tabindex="[1-9][0-9]*"/.test(html),
      "No positive tabindex changes natural tab order: " + path,
    );
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, "Unique IDs: " + path);
    assert.equal(
      (html.match(/<h1\b/g) || []).length,
      1,
      "One page heading: " + path,
    );
    const nav = html.match(
      /<nav\b[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1];
    assert(nav, "Navigation exists: " + path);
    const anchors = [...nav.matchAll(/<a\b([^>]*)>/g)].map((m) => m[1]);
    assert.deepEqual(
      anchors.map((a) => a.match(/href="([^"]+)"/)?.[1]),
      [
        ...destinations,
        ...(anchors.some((a) => a.includes('href="/learn"')) ? ["/learn"] : []),
      ],
      "Consistent destination/tab order: " + path,
    );
    const current = anchors.filter((a) => a.includes('aria-current="page"'));
    const primary = destinations.find(
      (d) => path.split("?")[0] === d || path.startsWith(d + "/"),
    );
    assert.equal(
      current.length,
      primary ? 1 : 0,
      "Current primary destination agrees with route: " + path,
    );
    if (primary)
      assert(
        current[0].includes(
          'href="' +
            destinations.find(
              (d) => path.split("?")[0] === d || path.startsWith(d + "/"),
            ) +
            '"',
        ),
        "Correct current destination: " + path,
      );
  }
  return html;
}
const latest = await page("/releases");
assert(
  latest.includes("Read the explanation: "),
  "Development links identify destination for screen readers",
);
for (const route of ["/releases", "/products"]) {
  const filtered = await page(route + "?topic=ai-coding-tools");
  assert(filtered.includes("Showing: AI Coding Tools"));
  assert.match(
    filtered,
    /<option\b[^>]*value="ai-coding-tools"[^>]*selected/,
    "Selected filter agrees with URL",
  );
  assert(
    filtered.includes('href="' + route + '"'),
    "Clear filter has a working destination",
  );
  const unknown = await page(route + "?topic=unknown-topic");
  assert(unknown.includes("Unknown topic"));
  await page(route);
}
const tools = await page("/products");
assert(tools.includes("Use cases and limitations for "));
assert(tools.includes("Pricing evidence for "));
for (const [route, id] of [
  ["/compare", "coding-comparison"],
  ["/pricing/demo-coding-agent", "pricing-history"],
]) {
  const html = await page(route);
  const region = html.match(/<div\b[^>]*class="tablewrap"[^>]*>/)?.[0];
  assert(region);
  assert(region.includes('role="region"'));
  assert(region.includes('tabindex="0"'));
  assert(region.includes('aria-describedby="' + id + '-help"'));
  assert(html.includes('id="' + id + '-help"'));
  assert(html.includes("Left and Right Arrow"), "Visible scroll instructions");
  assert(html.includes("<caption>"), "Table has caption");
}
await page("/pricing");
const topics = await page("/topics");
assert(topics.includes("/topics/ai-coding-tools"));
const hub = await page("/topics/ai-coding-tools");
for (const link of [
  "/products/claude-code",
  "/compare",
  "/analysis/choose-a-coding-assistant",
])
  assert(hub.includes(link));
await page("/topics/unknown-topic", 404);
console.log(
  "PASS: five public journeys, filter URL/selection/clear states, current navigation, focusable skip target, natural tabindex, unique IDs, destination-specific accessible names and described keyboard-focusable tables.",
);
console.log(
  "LIMIT: HTTP semantics and source review only; no actual key presses, viewport rendering, zoom, touch, screen-reader or hydration inspection.",
);
