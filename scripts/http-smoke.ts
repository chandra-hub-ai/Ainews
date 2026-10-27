import { guides } from "../src/lib/catalog";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { db } from "../src/lib/db";
import { passwordHash, base32, seal, totp } from "../src/lib/auth";
if (
  process.env.NODE_ENV !== "test" ||
  !process.env.TEST_DATABASE_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.TEST_DATABASE_URL).hostname,
  )
)
  throw new Error("Disposable local test database required");
const socket = createServer();
await new Promise<void>((resolve, reject) => {
  socket.once("error", (error) =>
    reject(new Error("HTTP QA cannot bind loopback: " + error.message)),
  );
  socket.listen(0, "127.0.0.1", resolve);
});
const port = (socket.address() as { port: number }).port;
await new Promise<void>((resolve) => socket.close(() => resolve()));
const base = `http://127.0.0.1:${port}`;
const username = "http-" + randomUUID(),
  password = "synthetic-local-password-1234",
  seed = base32(Buffer.alloc(20, 2));
await db().query(
  "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
  [randomUUID(), username, passwordHash(password), seal(seed)],
);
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
      EMAIL_ENABLED: "false",
      LLM_ENABLED: "false",
      INGEST_ENABLED: "false",
    },
    stdio: ["ignore", "ignore", "pipe"],
  },
);
let diagnostics = "";
child.stderr?.on("data", (b) => {
  diagnostics = (diagnostics + b.toString()).slice(-6000);
});
let startupError: Error | undefined;
child.on("error", (error) => {
  startupError = error;
});
let lastRequestPath = "startup";
const request = async (path: string, init?: RequestInit) => {
  lastRequestPath = path.split("?")[0];
  try {
    return await fetch(base + path, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(90000),
    });
  } catch (cause) {
    // Report the route without bearer query parameters or request bodies.
    throw new Error("Local HTTP request failed: " + path.split("?")[0], {
      cause,
    });
  }
};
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
  if (process.env.QA_FIXTURE_PUBLICATION === "true") {
    await db().query(
      "DELETE FROM schema_migrations WHERE name='008_monitoring.sql'",
    );
    try {
      assert.equal(
        (await request("/api/health")).status,
        503,
        "Health requires migration 008",
      );
    } finally {
      await db().query(
        "INSERT INTO schema_migrations(name) VALUES('008_monitoring.sql') ON CONFLICT DO NOTHING",
      );
    }
    assert.equal((await request("/api/health")).status, 200);
  }

  for (const path of [
    "/",
    "/products",
    "/products/claude-code",
    "/compare",
    "/pricing",
    "/topics",
    "/newsletter",
    "/newsletter/manage",
    "/releases",
    "/topics/ai-security",
    "/pricing/claude-code",
    "/policies/privacy",
    "/sitemap.xml",
    "/robots.txt",
  ])
    assert.equal((await request(path)).status, 200, path);
  console.log(
    "HTTP reader route shells passed; checking discovery and draft boundaries.",
  );
  // New local learning drafts must be inaccessible in ordinary public mode.
  const learnClean = (html: string) =>
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<!--.*?-->/gs, "");
  const searchPublic = learnClean(
    await (await request("/search?q=MCP")).text(),
  );
  assert(
    !searchPublic.includes("/learn/glossary#model-context-protocol"),
    "Default search excludes local drafts",
  );
  const searchPreview = learnClean(
    await (await request("/search?q=MCP&scope=preview")).text(),
  );
  if (process.env.LOCAL_DEMO_MODE === "true") {
    assert(
      searchPreview.includes("/learn/glossary#model-context-protocol"),
      "Explicit safe preview resolves glossary alias",
    );
    assert(searchPreview.includes("Local draft"));
  } else {
    assert(searchPreview.includes("content scope is unavailable"));
    assert(!searchPreview.includes("/learn/glossary#model-context-protocol"));
  }
  const toolSearch = learnClean(
    await (await request("/search?q=Claude&type=Tool")).text(),
  );
  assert(toolSearch.includes("/products/claude-code"));
  const workflowSearch = learnClean(
    await (await request("/products?q=terminal")).text(),
  );
  assert(workflowSearch.includes("/products/claude-code"));
  assert(
    !workflowSearch.includes('href="/products/github-copilot"'),
    "Workflow search filters the catalog",
  );
  const emptySearch = learnClean(
    await (await request("/search?q=zzzznomatch")).text(),
  );
  assert(emptySearch.includes("0 results"));
  assert(emptySearch.includes("Reset search"));
  const learningRoutes = [
    "/learn",
    "/learn/glossary",
    "/learn/paths",
    "/learn/guides/connect-a-tool",
    "/learn/paths/build-agent",
    "/learn/evaluate",
    "/learn/taxonomy",
    "/learn/inventory",
  ];
  if (process.env.LOCAL_DEMO_MODE !== "true") {
    for (const path of [
      ...learningRoutes.filter((p) => p !== "/learn"),
      "/learn/glossary/MCP",
    ]) {
      const r = await request(path);
      assert.equal(r.status, 404, path + " is draft-only");
      assert(
        !(await r.text()).includes(
          "Understand an LLM before relying on its answer",
        ),
        "No draft content leakage",
      );
    }
    const publicHome = learnClean(await (await request("/")).text());
    assert(
      publicHome.includes('href="/learn"'),
      "Public Learn hub is discoverable without releasing glossary drafts",
    );
  } else {
    for (const path of learningRoutes) {
      const r = await request(path);
      assert.equal(r.status, 200, path);
      const html = learnClean(await r.text());
      assert(html.includes("LOCAL LEARNING PREVIEW"));
      assert(html.includes("noindex"));
    }
    const search = learnClean(
      await (await request("/learn/glossary?q=mCp")).text(),
    );
    assert(search.includes('id="model-context-protocol"'));
    assert(!search.includes('id="large-language-model"'));
    const alias = await request("/learn/glossary/MCP");
    assert.equal(alias.status, 307);
    assert(
      alias.headers
        .get("location")
        ?.endsWith("/learn/glossary#model-context-protocol"),
    );
    const empty = learnClean(
      await (await request("/learn/glossary?q=unmatched-term")).text(),
    );
    assert(empty.includes("No term, acronym or alias matches"));
    const agentStep = learnClean(
      await (
        await request("/learn/guides/connect-a-tool?path=build-agent")
      ).text(),
    );
    assert(agentStep.includes("Step 1 of 3"));
    assert(agentStep.includes("/learn/guides/bound-an-agent?path=build-agent"));
    assert(agentStep.includes("Sources and review status"));
    assert(agentStep.includes("Needs editorial and source review"));
    const evidence = learnClean(
      await (await request("/learn/evaluate")).text(),
    );
    for (const label of [
      "Not independently evaluated",
      "No comparable reviewed measurements",
      "vendor documentation",
      "independent benchmark",
      "analyst research",
      "news reporting",
      "savan evaluation",
    ])
      assert(evidence.includes(label), label);
    assert.equal((await request("/learn/guides/unknown-guide")).status, 404);
    assert.equal((await request("/learn/glossary/unknown-alias")).status, 404);
  }
  assert(
    !(await (await request("/sitemap.xml")).text()).includes("/learn"),
    "Learning drafts never enter the served sitemap",
  );
  const reverse = learnClean(
    await (
      await request("/compare?left=github-copilot&right=claude-code")
    ).text(),
  );
  const reverseHead = reverse;
  assert(
    reverseHead.indexOf('id="comparison-name-github-copilot"') <
      reverseHead.indexOf('id="comparison-name-claude-code"'),
    "Picker order controls displayed columns",
  );
  const duplicate = learnClean(
    await (await request("/compare?left=claude-code&right=claude-code")).text(),
  );
  assert(duplicate.includes("Choose different profiles"));
  assert(!duplicate.includes('id="coding-comparison-help"'));
  const unknownProvider = learnClean(
    await (await request("/compare?provider=Unknown-provider")).text(),
  );
  assert(unknownProvider.includes("That provider is unavailable"));
  const unknownProfile = learnClean(
    await (
      await request("/compare?left=unknown-profile&right=claude-code")
    ).text(),
  );
  assert(unknownProfile.includes("A selected profile is unavailable"));
  console.log(
    "Learning/comparison HTTP passed: draft/public separation, canonical glossary/search/aliases, ordered paths, missing sources, typed evidence labels, no measured claims and URL-driven profile/provider selection.",
  );
  assert.equal(
    (
      await request("/api/admin/operations", {
        method: "POST",
        headers: {
          Origin: base,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "action=capture",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/newsletter", {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: "{}",
      })
    ).status,
    400,
  );
  const signin = await request("/api/admin/session", {
    method: "POST",
    headers: {
      Origin: base,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      username,
      password,
      code: totp(seed, Math.floor(Date.now() / 30000)),
    }),
  });
  assert.equal(signin.status, 303);
  const cookie = signin.headers.get("set-cookie")?.split(";")[0];
  assert(cookie);
  const page = await request("/admin/operations", {
    headers: { Cookie: cookie! },
  });
  assert.equal(page.status, 200);
  assert((await page.text()).includes("Operations &amp; intelligence."));
  const desk = await request("/admin", { headers: { Cookie: cookie! } });
  assert.equal(desk.status, 200, "Authenticated admin response status");
  assert(
    (await desk.text()).includes("Sign out"),
    "Authenticated sign-out control",
  );
  const postForm = async (
    fields: Record<string, string>,
    extra: [string, string][] = [],
  ) =>
    await request("/api/admin/operations", {
      method: "POST",
      headers: {
        Origin: base,
        Cookie: cookie!,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams([...Object.entries(fields), ...extra]),
    });
  // All dashboard states are synthetic and exist only in the disposable QA DB.
  const statePrefix = "dashboard-" + randomUUID();
  const states = [
    "disabled",
    "permission-review-required",
    "never-checked",
    "healthy",
    "overdue",
    "failing",
  ];
  for (const state of states) {
    const stateId = statePrefix + "-" + state;
    await db().query(
      "INSERT INTO sources(id,url,name,enabled,permission_note,permission_reviewed_at,permission_reviewer,access_limitations,last_attempt_at,last_success_at,next_check_at,consecutive_failures) VALUES($1,$2,$3,$4,$5,current_date,'fixture reviewer','Injected fixtures only',$6,$6,$7,$8)",
      [
        stateId,
        "https://example.invalid/" + stateId,
        "QA health " + state,
        state !== "disabled",
        state === "permission-review-required"
          ? ""
          : "Fictional permission evidence used only in disposable QA",
        ["disabled", "permission-review-required", "never-checked"].includes(
          state,
        )
          ? null
          : new Date(),
        state === "overdue"
          ? new Date(Date.now() - 60000)
          : new Date(Date.now() + 3600000),
        state === "failing" ? 2 : 0,
      ],
    );
  }
  const sourceDashboard = await (
    await request("/admin/sources", { headers: { Cookie: cookie! } })
  ).text();
  for (const state of states)
    assert(
      sourceDashboard.includes("QA health " + state),
      state + " fixture rendered",
    );
  const healthText = sourceDashboard
    .replace(/<!--.*?-->/gs, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  for (const state of states)
    assert(
      healthText.includes("QA health " + state + " — " + state),
      "Rendered health state matches " + state,
    );
  assert(sourceDashboard.includes("URL not allowlisted; fetching blocked"));
  assert(sourceDashboard.includes("Save configuration and disable source"));
  const priorityIds = [randomUUID(), randomUUID()];
  for (const [index, contentId] of priorityIds.entries())
    await db().query(
      "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,created_at,announced_at) VALUES($1,$2,$3,$4,$5,'fixture','Fixture source excerpt','Fixture summary',$6,$6)",
      [
        contentId,
        "priority-" + contentId,
        index === 0
          ? "QA urgent security capabilities release"
          : "QA old general item",
        index === 0 ? "AI Security" : "AI News",
        "https://example.invalid/" + contentId,
        index === 0 ? new Date() : new Date(Date.now() - 30 * 86400000),
      ],
    );
  await db().query(
    "INSERT INTO content_evidence(content_id,claims,flags) VALUES($1,'[]',ARRAY['QA unresolved verification concern'])",
    [priorityIds[0]],
  );
  const priorityPage = await (
    await request("/admin", { headers: { Cookie: cookie! } })
  ).text();
  assert(
    priorityPage.indexOf("QA urgent security capabilities release") <
      priorityPage.indexOf("QA old general item"),
    "Urgent draft precedes stale draft",
  );
  for (const label of [
    "Freshness",
    "Audience relevance",
    "Material changes",
    "Source importance",
    "Completeness",
    "Review concerns",
    "QA unresolved verification concern",
  ])
    assert(priorityPage.includes(label), "Priority explanation: " + label);
  assert(
    (
      await db().query(
        "SELECT count(*)::int n FROM content WHERE id=ANY($1::uuid[]) AND status='draft'",
        [priorityIds],
      )
    ).rows[0].n === 2,
    "Ranking never publishes fixtures",
  );
  const sourceUrl = "https://example.invalid/http-" + randomUUID();
  const monitorId = "http-source-" + randomUUID();
  const monitorFields = {
    action: "source",
    source_id: monitorId,
    name: "Fictional HTTP source",
    url: "https://example.invalid/" + monitorId,
    source_type: "rss",
    importance: "2",
    polling_minutes: "60",
    permission_note: "",
    permission_reviewed_at: "",
    permission_reviewer: "",
    access_limitations: "",
  };
  assert.equal(
    (await postForm(monitorFields, [["topics", "AI News"]])).status,
    303,
  );
  const configuredSource = (
    await db().query(
      "SELECT enabled,last_attempt_at FROM sources WHERE id=$1",
      [monitorId],
    )
  ).rows[0];
  assert.equal(configuredSource.enabled, false);
  assert.equal(configuredSource.last_attempt_at, null);
  assert.equal(
    (await postForm({ ...monitorFields, polling_minutes: "1" })).status,
    400,
    "Invalid minimum interval refused",
  );
  assert.equal(
    (await postForm({ ...monitorFields, polling_minutes: "10081" })).status,
    400,
    "Invalid maximum interval refused",
  );
  assert(
    (
      await db().query(
        "SELECT 1 FROM audit WHERE entity=$1 AND action='configure_source'",
        [monitorId],
      )
    ).rowCount,
    "Source configuration audited",
  );

  assert(
    (
      await (
        await request("/admin/sources", { headers: { Cookie: cookie! } })
      ).text()
    ).includes("Fictional HTTP source"),
  );
  assert(
    (await (await request("/admin/sources")).text()).includes(
      "Sign in to review sources",
    ),
  );
  assert.equal(
    (
      await request("/api/admin/operations", {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          Cookie: cookie!,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(monitorFields),
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request("/api/admin/operations", {
        method: "POST",
        headers: {
          Origin: base,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(monitorFields),
      })
    ).status,
    400,
  );
  assert((await (await request("/robots.txt")).text()).includes("Disallow: /"));
  assert(!(await (await request("/sitemap.xml")).text()).includes("<loc>"));
  assert.equal(
    (
      await postForm({
        action: "create_content",
        title: "HTTP fixture reviewed article",
        source_url: sourceUrl,
        source_excerpt:
          "Official fixture announcement used only by a disposable local test.",
        category: "AI News",
      })
    ).status,
    303,
  );
  let article = (
    await db().query("SELECT * FROM content WHERE source_url=$1", [sourceUrl])
  ).rows[0];
  const privateSearch = learnClean(
    await (
      await request("/search?q=" + encodeURIComponent(article.title))
    ).text(),
  );
  assert(
    !privateSearch.includes("/releases/" + article.slug),
    "Unpublished editorial record excluded from public search",
  );
  async function contentAction(
    operation: string,
    fields: Record<string, string> = {},
  ) {
    article = (
      await db().query("SELECT * FROM content WHERE id=$1", [article.id])
    ).rows[0];
    const response = await request("/api/admin/content", {
      method: "POST",
      headers: {
        Origin: base,
        Cookie: cookie!,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        id: article.id,
        version: String(article.version),
        action: operation,
        ...fields,
      }),
    });
    assert.equal(response.status, 303, operation);
  }
  await contentAction("save", {
    title: article.title,
    vendor: "HTTP fixture vendor",
    summary: "A local fixture announcement for testing reviewed campaign flow.",
    implications: "Evaluate a representative workflow before adopting.",
    alternatives: "Compare with alternatives using the same tasks.",
    key_changes: "A new fixture capability is available.",
    announced_at: new Date().toISOString().slice(0, 10),
  });
  await contentAction("verify", { checked: "on" });
  if (process.env.QA_FIXTURE_PUBLICATION === "true") {
    const beforeFreeze = (
      await db().query("SELECT * FROM content WHERE id=$1", [article.id])
    ).rows[0];
    const revisionsBefore = (
      await db().query("SELECT count(*) FROM revisions WHERE content_id=$1", [
        article.id,
      ])
    ).rows[0].count;
    const refused = await request("/api/admin/content", {
      method: "POST",
      headers: {
        Origin: base,
        Cookie: cookie!,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        id: article.id,
        version: String(beforeFreeze.version),
        action: "publish",
      }),
    });
    assert.equal(
      refused.status,
      503,
      "Publication freeze refuses authenticated verified content",
    );
    assert.deepEqual(
      (await db().query("SELECT * FROM content WHERE id=$1", [article.id]))
        .rows[0],
      beforeFreeze,
    );
    assert.equal(
      (
        await db().query("SELECT count(*) FROM revisions WHERE content_id=$1", [
          article.id,
        ])
      ).rows[0].count,
      revisionsBefore,
    );
    await db().query(
      "UPDATE content SET status='published',published_at=now() WHERE id=$1",
      [article.id],
    );
  } else await contentAction("publish");
  // Reader journeys use public requests, never the authenticated admin cookie.
  const cleanHtml = (html: string) =>
    html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<!--.*?-->/gs, "");
  const pageHtml = async (path: string) => {
    const response = await request(path);
    assert.equal(response.status, 200, path);
    return cleanHtml(await response.text());
  };
  const readerHome = await pageHtml("/");
  assert(readerHome.includes("Understand AI."));
  assert(readerHome.includes("Choose with clarity."));
  const navigation =
    readerHome.match(
      /<nav[^>]*aria-label="Main navigation"[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1] || "";
  for (const destination of [
    "/releases",
    "/products",
    "/compare",
    "/learn",
    "/research",
  ])
    assert(navigation.includes('href="' + destination + '"'), destination);
  assert(
    !/href="\/admin(?:["/])/.test(readerHome),
    "No administrative links in public discovery",
  );
  const starts =
    readerHome.match(
      /aria-label="Start exploring"[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1] || "";
  assert.equal(
    (starts.match(/<a\b/g) || []).length,
    4,
    "Four clear homepage starting actions",
  );
  for (const href of ["/decide", "/compare", "/releases"])
    assert(starts.includes('href="' + href + '"'));
  assert(
    readerHome.indexOf('aria-label="Start exploring"') <
      readerHome.indexOf('id="latest-heading"'),
    "Starting actions precede compact developments",
  );
  assert(
    !readerHome.includes('id="reader-query"'),
    "Detailed search is kept on the dedicated search page",
  );
  assert(
    readerHome.includes("/releases/" + article.slug),
    "New visitor can open a published development",
  );
  const detail = await pageHtml("/releases/" + article.slug);
  for (const section of [
    "What changed",
    "Editorial analysis",
    "Who it affects",
    "Availability, pricing",
    "Check the source",
    "Practical next steps",
  ])
    assert(detail.includes(section), section);
  const filtered = await pageHtml("/releases?topic=ai-news");
  assert(filtered.includes("/releases/" + article.slug));
  assert(filtered.includes("Showing: AI News"));
  const otherTopic = await pageHtml("/releases?topic=ai-security");
  assert(
    !otherTopic.includes("/releases/" + article.slug),
    "Category filter excludes unrelated developments",
  );
  const invalidFilter = await pageHtml("/releases?topic=unknown-topic");
  assert(invalidFilter.includes("Unknown topic"));
  assert(invalidFilter.includes('href="/releases"'), "Filter can be cleared");
  const tools = await pageHtml("/products?topic=ai-coding-tools");
  assert(tools.includes("/products/claude-code"));
  const tool = await pageHtml("/products/claude-code");
  assert(tool.includes("Limitations:"));
  assert(tool.includes("/pricing/claude-code"));
  const comparison = await pageHtml("/compare");
  for (const text of [
    "Purpose and workflow",
    "Limitations",
    "Pricing",
    "Integration considerations",
    "Source review recorded",
  ])
    assert(comparison.includes(text), text);
  assert(
    comparison.includes("Remove from comparison") &&
      comparison.includes("Understand capabilities and evidence labels"),
    "Comparison actions and native disclosure help are available to keyboard users (HTTP structure only)",
  );
  const pricingOverview = await pageHtml("/pricing");
  assert(pricingOverview.includes("not a live or comprehensive price list"));
  assert(pricingOverview.includes("/pricing/claude-code"));
  const topicIndex = await pageHtml("/topics");
  assert(topicIndex.includes("/topics/ai-coding-tools"));
  const codingTopic = await pageHtml("/topics/ai-coding-tools");
  for (const path of [
    "/products/claude-code",
    "/analysis/choose-a-coding-assistant",
    "/compare",
  ])
    assert(codingTopic.includes(path));
  assert.equal((await request("/topics/unknown-topic")).status, 404);
  if (process.env.LOCAL_DEMO_MODE === "true") {
    const fictionalPricing = await pageHtml("/pricing/demo-coding-agent");
    assert(fictionalPricing.includes("FICTIONAL DEMO PRICING"));
    assert(fictionalPricing.includes("Amount / unit"));
    assert(fictionalPricing.includes("Observed / reviewed"));
    assert(
      fictionalPricing.includes("stale") &&
        fictionalPricing.includes("conflict"),
    );
    const fictionalRelease = await pageHtml(
      "/releases/demo-coding-agent-workspace-controls",
    );
    assert(fictionalRelease.includes("FICTIONAL DEMO RELEASE"));
    assert(
      fictionalRelease.includes(
        "/demo/sources/demo-coding-agent-workspace-controls",
      ),
    );
  }
  console.log(
    "Reader journeys passed: latest to detail/source, shareable filters, tool limitations to comparison/pricing, topic connections, fictional labels and comparison actions/help (HTTP/source evidence only).",
  );
  // Exercise both populated and suppressed engagement states through HTTP.
  const published = (
    await db().query("SELECT slug FROM content WHERE id=$1", [article.id])
  ).rows[0];
  await db().query(
    "INSERT INTO metrics(event,path,count,traffic_class) VALUES('engaged',$1,7,'observed')",
    ["/releases/" + published.slug],
  );
  const rankedHome = (await (await request("/")).text()).replace(
    /<!--.*?-->/gs,
    "",
  );
  if (process.env.LOCAL_DEMO_MODE === "true") {
    assert(!rankedHome.includes("Engaged with this week"));
    assert(!rankedHome.includes("7 engagement events"));
  } else {
    assert(rankedHome.includes("Engaged with this week"));
    assert(
      rankedHome.includes("7 engagement events"),
      "Observed engagement rendered",
    );
  }
  await db().query("DELETE FROM metrics WHERE path=$1", [
    "/releases/" + published.slug,
  ]);
  if (process.env.QA_FIXTURE_PUBLICATION === "true") {
    for (const path of [
      "/products",
      "/products/claude-code",
      "/pricing/claude-code",
      "/compare",
      "/pricing",
      "/topics",
      "/topics/ai-news",
      "/analysis/" + guides[0].slug,
    ]) {
      const page = await request(path);
      assert.equal(page.status, 200, path);
      const output = await page.text();
      assert(output.includes('name="description"'), path + " description");
      assert(
        output.includes('rel="canonical" href="' + base + path + '"'),
        path + " canonical",
      );
      assert(output.includes('property="og:title"'), path + " social metadata");
    }
    const stored = (
      await db().query(
        "UPDATE content SET title=$2,summary=$3 WHERE id=$1 RETURNING *",
        [
          article.id,
          'QA SEO </script> & "quoted"',
          "Fixture technical implications and alternatives.",
        ],
      )
    ).rows[0];
    const response = await request("/releases/" + stored.slug);
    assert.equal(response.status, 200);
    const html = await response.text();
    for (const key of [
      'name="description"',
      'rel="canonical"',
      'property="og:title"',
      'property="og:description"',
      'name="twitter:title"',
    ])
      assert(html.includes(key), "Rendered metadata " + key);
    assert(
      html.includes(base + "/releases/" + stored.slug),
      "Canonical release URL",
    );
    assert(
      html.includes("QA SEO &lt;/script&gt; &amp; &quot;quoted&quot;"),
      "Visible title escaped",
    );
    const schemas = [
      ...html.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ].map((m) => JSON.parse(m[1]));
    const schema = schemas.find((v) => v["@type"] === "NewsArticle");
    assert(schema, "Stored published fixture structured data");
    assert.equal(schema.headline, stored.title);
    assert.equal(schema.datePublished, stored.published_at.toISOString());
    assert.equal(schema.dateModified, stored.updated_at.toISOString());
    for (const key of ["author", "image", "aggregateRating", "review"])
      assert(!(key in schema), "No invented " + key);
    assert(html.includes("</script>"), "JSON-LD script terminator escaped");
    assert(
      /name="robots"[^>]*content="noindex, nofollow"/.test(html),
      "Rendered prelaunch noindex",
    );
    assert.equal(
      (await request("/releases/missing-" + randomUUID())).status,
      404,
    );
    assert.equal(
      (await request("/products/missing-" + randomUUID())).status,
      404,
    );
    const draftSlug = (
      await db().query("SELECT slug FROM content WHERE id=$1", [priorityIds[0]])
    ).rows[0].slug;
    assert.equal(
      (await request("/releases/" + draftSlug)).status,
      404,
      "Draft unavailable publicly",
    );
    const topicHtml = await (await request("/topics/ai-news")).text();
    assert(
      topicHtml.includes("/releases/" + stored.slug),
      "Published fixture linked from hub",
    );
    assert(
      !topicHtml.includes("/releases/" + draftSlug),
      "Draft excluded from topic hub",
    );
  }
  const campaignName = "HTTP campaign " + randomUUID();
  assert.equal(
    (
      await postForm(
        {
          action: "campaign",
          name: campaignName,
          subject: "HTTP reviewed campaign fixture",
          kind: "newsletter",
          scheduled_at: new Date().toISOString(),
        },
        [
          ["topics", "AI News"],
          ["content_ids", article.id],
        ],
      )
    ).status,
    303,
  );
  const campaign = (
    await db().query("SELECT * FROM campaigns WHERE name=$1", [campaignName])
  ).rows[0];
  const preview = await request("/admin/campaigns/" + campaign.id, {
    headers: { Cookie: cookie! },
  });
  assert.equal(preview.status, 200);
  const previewHtml = await preview.text();
  const reviewHash = previewHtml.match(
    /name="review_hash"[^>]*value="([a-f0-9]{64})"/,
  )?.[1];
  assert(reviewHash, "Review hash shown with exact campaign content");
  assert.equal(
    (
      await postForm({
        action: "campaign_action",
        id: campaign.id,
        operation: "approve",
        reviewed: "on",
        review_hash: reviewHash,
      })
    ).status,
    303,
  );
  assert.equal(
    (
      await postForm({
        action: "campaign_action",
        id: campaign.id,
        operation: "queue",
      })
    ).status,
    303,
  );
  assert.equal((await postForm({ action: "capture" })).status, 303);
  if (process.env.LOCAL_DEMO_MODE === "true") {
    for (const path of [
      "/releases/demo-coding-agent-workspace-controls",
      "/pricing/demo-coding-agent",
      "/pricing/demo-model-gateway",
      "/demo/sources/demo-coding-agent-workspace-controls",
      "/demo/sources/demo-coding-agent",
    ]) {
      const response = await request(path);
      assert.equal(response.status, 200, path);
      const body = await response.text();
      assert(body.includes("DEMO"), path);
      if (path.startsWith("/releases/"))
        assert(!body.includes('"@type":"NewsArticle"'));
    }
    const demoGuide = await request("/admin/demo", {
      headers: { Cookie: cookie! },
    });
    assert.equal(demoGuide.status, 200);
    assert((await demoGuide.text()).includes("demo-builder@example.invalid"));
    const hub = await (await request("/topics/ai-coding-tools")).text();
    assert(
      hub.includes("/releases/demo-coding-agent-workspace-controls"),
      "Topic hub links published releases",
    );
    const captures = await request("/admin/operations", {
      headers: { Cookie: cookie! },
    });
    assert(
      (await captures.text()).includes("Open local preferences / unsubscribe"),
      "Captured lifecycle link control",
    );
    const home = await request("/");
    assert(
      !(await home.text()).includes("Engaged with this week"),
      "No fabricated demo trending",
    );
    console.log(
      "Demo HTTP passed: fictional release/source labels, pricing states, no NewsArticle claims, authenticated subscriber guide.",
    );
  }
  const email = `http-${randomUUID()}@example.invalid`;
  const signup = await request("/api/newsletter", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      topics: ["AI News"],
      marketing: false,
      website: "",
      channel: "email",
    }),
  });
  assert.equal(signup.status, 200);
  const sub = (
    await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
  ).rows[0];
  assert.equal(sub.status, "pending");
  assert.equal(sub.marketing, false);
  const confirmation = (
    await db().query(
      "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='confirm'",
      [sub.id],
    )
  ).rows[0].payload.token;
  const confirm = await request("/api/newsletter", {
    method: "PUT",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ token: confirmation, action: "confirm" }),
  });
  assert.equal(confirm.status, 200);
  const raw = (
    await db().query(
      "SELECT payload FROM outbox WHERE subscriber_id=$1 AND kind='welcome'",
      [sub.id],
    )
  ).rows[0].payload.token;
  await postForm({ action: "capture" });
  const capturedOperations = await (
    await request("/admin/operations", { headers: { Cookie: cookie! } })
  ).text();
  const managementPath = "/newsletter/manage?token=" + raw;
  assert(
    capturedOperations.includes(`href="${base}${managementPath}"`),
    "Captured link points to this subscription",
  );
  const managementPage = await request(managementPath);
  assert.equal(managementPage.status, 200);
  assert((await managementPage.text()).includes("Your subscription"));
  assert.equal(
    (await db().query("SELECT status FROM subscribers WHERE id=$1", [sub.id]))
      .rows[0].status,
    "active",
    "Opening preference link makes no state change",
  );
  const changedPreferences = await request("/api/newsletter", {
    method: "PUT",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      token: raw,
      action: "preferences",
      topics: ["AI Models"],
      marketing: false,
      release: false,
      pricing: true,
    }),
  });
  assert.equal(changedPreferences.status, 200);
  const preferenceState = await request("/api/newsletter/preferences", {
    headers: { Authorization: "Bearer " + raw },
  });
  assert.equal(preferenceState.status, 200);
  assert.deepEqual(await preferenceState.json(), {
    status: "active",
    topics: ["AI Models"],
    marketing: false,
    release_alerts: false,
    pricing_alerts: true,
  });
  assert.equal(
    (await request("/api/newsletter/unsubscribe?token=" + raw)).status,
    200,
  );
  assert.equal(
    (await db().query("SELECT status FROM subscribers WHERE id=$1", [sub.id]))
      .rows[0].status,
    "active",
  );
  const oneClick = await request("/api/newsletter/unsubscribe?token=" + raw, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "List-Unsubscribe=One-Click",
  });
  assert.equal(oneClick.status, 200);
  const inactivePreferences = await request("/api/newsletter/preferences", {
    headers: { Authorization: "Bearer " + raw },
  });
  assert.equal((await inactivePreferences.json()).status, "unsubscribed");
  assert.equal(
    (await db().query("SELECT status FROM subscribers WHERE id=$1", [sub.id]))
      .rows[0].status,
    "unsubscribed",
  );
  const forbiddenLogout = await request("/api/admin/session", {
    method: "DELETE",
    headers: { Origin: "https://evil.example", Cookie: cookie! },
  });
  assert.equal(forbiddenLogout.status, 403);
  assert(
    (
      await (await request("/admin", { headers: { Cookie: cookie! } })).text()
    ).includes("Sign out"),
  );
  const revoked = await request("/api/admin/session", {
    method: "DELETE",
    headers: { Origin: base, Cookie: cookie! },
  });
  assert.equal(revoked.status, 200);
  assert(
    revoked.headers.get("set-cookie")?.includes("admin="),
    "Logout clears browser cookie",
  );
  assert(
    (
      await (
        await request("/admin/operations", { headers: { Cookie: cookie! } })
      ).text()
    ).includes("Sign in to the editorial desk"),
  );
  console.log(
    "HTTP smoke passed: 12 public routes, unauthorized/CSRF refusal, named MFA login, operations render, source draft/review and publication safeguards (strict mode uses SQL-only published fixtures), preview-bound campaign approval/queue/capture, opt-in lifecycle, safe GET, one-click unsubscribe, session revocation.",
  );
} catch (cause) {
  console.error(
    "Local server error summary:",
    diagnostics
      .split("\n")
      .filter((l) => /Error:|error:|code:|detail:|Cannot|Failed/.test(l))
      .slice(-12)
      .join("\n"),
  );
  throw new Error("HTTP verification failed near route " + lastRequestPath, {
    cause,
  });
} finally {
  child.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    if (child.exitCode !== null) resolve();
    else child.once("exit", () => resolve());
  });
  await db().end();
}
