# Monitoring, editorial priority and SEO verification

October 19, 2026 · Project: `/Users/pavan/Documents/ChatGPT/savan-ai-intelligence`

**Verdict: ready for continued local review. No unresolved defect was found within the completed local checks. This is not production readiness.**

This report records the fresh strict verification pass. The earlier 42-test results in VERIFICATION.md are historical regression evidence, not the count for this pass. Strict verification selects 25 tests and replaces broader suites that simulate enabling provider flags or publish through application actions. Their relevant consent/capture compatibility is exercised by strict alternatives. No unexpected skips are accepted.

## Fresh results

| Check                                                      | Status                          | Evidence and limits                                                                                                                                                                                                                                            |
| ---------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Disabled ingestion and source save/view                    | Passed                          | Disabled ingestion returns before transport; saved sources remain disabled with no attempted check. Authenticated HTTP configuration/view checks passed.                                                                                                       |
| Permission, allowlist, polling, concurrent workers         | Passed                          | Synthetic evidence only in disposable databases; exact unchanged allowlist; held per-source lock prevents another check. Polling gates and last/next times verified with a controlled clock.                                                                   |
| Conditional requests, duplicates and changes               | Passed                          | Fake ETag and Last-Modified requests; 304 creates no duplicate; unchanged items preserve versions; changed material clears verification/publication and returns to draft. Independent same-title URLs are retained.                                            |
| Response failures and bounded backoff                      | Passed                          | Malformed XML, oversized bodies, redirect refusal, fake timeout and already-aborted body cleanup. Exact backoff intervals checked against an injected clock. Native live-source timeout/reliability remains unverified.                                        |
| Source dashboard health                                    | Passed                          | Both HTTP suites render disabled, permission-review-required, never-checked, healthy, overdue and failing fixture states; display allowlist restrictions; refuse out-of-range intervals and record configuration audits.                                       |
| Priority calculations and editorial queue                  | Passed                          | Bounded keyword signals, component-sum explanations, stable ID ties, age decay, invalid/future date handling and no demo-engagement boost. Authenticated queue renders urgent before stale fixtures and keeps unresolved concerns visible.                     |
| Publication safeguards                                     | Passed                          | High-priority incomplete fixture is refused publication. Published representations needed for SEO/campaign checks are direct SQL fixtures; no application publication action is invoked in strict mode.                                                        |
| Rendered public SEO                                        | Passed                          | Release, directory/product, pricing, comparison, topic and analysis output includes descriptions, canonicals and social metadata. Missing product/release and unpublished draft return 404.                                                                    |
| Structured data                                            | Passed                          | Parsed rendered NewsArticle matches stored title and publication/modification dates. HTML-sensitive title and JSON-LD escaped; no author, rating, image or reviewer invented. Demo release emits no NewsArticle.                                               |
| Sitemap candidates and dates                               | Passed                          | 31 eligible publications beyond the homepage limit; draft, rejected, demo and future publications excluded. Future or pre-publication modification dates fall back to the stored publication date. No request-time dates fabricated.                           |
| Prelaunch discovery                                        | Passed                          | Rendered noindex/nofollow, robots disallow-all and empty sitemap. Topic hubs link eligible published content and omit draft links. Controls are discovery instructions, not access controls.                                                                   |
| Admin authentication and origin protection                 | Passed                          | Unauthenticated source view hides data; unauthenticated and foreign-origin configuration mutations refused. SQL parameters and schema bounds inspected and tested.                                                                                             |
| Consent and campaign compatibility                         | Passed                          | Capture-only campaign includes active fixture and excludes withdrawn fixture; subsequent withdrawal cancels pending message. Injected email transport calls: zero. Opt-in/preferences/one-click unsubscribe and revocation HTTP checks passed.                 |
| Migrations and health                                      | Passed                          | Base migrations applied twice; health returns 503 with migration 008 marker absent, then 200 after restoration. No migration applied to the persistent review database during this pass.                                                                       |
| Backup and restore                                         | Passed                          | 67 disposable fixture records across 26 tables restored; source configuration/audit/conditional metadata and source/content FK relationship verified. Sources/admins disabled, sessions revoked and sends held on restore. Wrong key/populated target refused. |
| Persistent review data                                     | Passed                          | Read-only hashes match the private preservation baseline exactly for subscribers, suppressions, consent, outbox and email previews. No fixture seed/reset applied to review data.                                                                              |
| Production build, standalone TypeScript, formatting        | Passed                          | Production webpack build and standalone TypeScript completed. Next-generated tsconfig formatting was normalized and the repository formatting check passed. Database/provider values were empty and integration/indexing flags false during build.             |
| Interactive browser and responsive/accessibility review    | Blocked                         | Existing browser URL-policy restriction; no bypass or alternate browser inspection attempted. HTTP rendering does not prove actual browser clicks or layout quality.                                                                                           |
| Actual source/provider/hosted behavior                     | Blocked by requested boundaries | Live polling, AI/email providers, hosted infrastructure, real DNS/delivery, indexing/rankings and hosted performance not contacted or validated.                                                                                                               |
| Enabled sitemap route serialization                        | Not exercised                   | Indexing deliberately stayed off. Eligible candidate generation and actual empty prelaunch XML were tested separately. No indexing flag or submission enabled.                                                                                                 |
| Manual priority overrides, semantic grouping, news sitemap | Not implemented                 | Existing intentional deferrals. Exact-URL deduplication remains; no silent event merging or unaudited override route.                                                                                                                                          |

## Defects and fixes

1. **Development log privacy:** default request logs can include private management query tokens. Disabled Next incoming-request logs, browser log forwarding and Server Function argument logging. This affects development; future reverse-proxy/provider log redaction still needs hosted configuration. Private capture links intentionally remain available only in authenticated admin previews.
2. **Stream cleanup:** an already-aborted signal could miss the newly attached abort listener; oversized-body cancellation was awaited and could depend on a misbehaving stream. Cancel aborted bodies in cleanup and initiate size-limit cancellation without waiting. Fake-stream regression covers cancellation and safe failure/backoff.
3. **SEO date integrity:** future publication rows could enter sitemap candidates, and a modification date before publication could appear in structured data. Exclude future publications and use stored publication dates when modification dates are invalid, future or earlier. Regression fixtures cover these cases.
4. **Test isolation:** initial strict polling tests interfered through the one shared allowlisted URL. Added a test-fixture advisory lock while retaining the separate worker-lock assertion. An initial strict fetch guard also refused the separately created restore database; allow only the explicitly supplied disposable restore target. These failed attempts returned nonzero and are not counted as successful runs.
5. **Verification safety:** introduced `verify:local` with SQL-only published fixtures and an explicit loopback-only fetch guard. The orchestration seam requires test mode, the exact loopback test database and a non-native fake transport; production enters through the original global-disabled ingestion gate. The harness requires nonempty test/HTTP evidence and zero skips.

No permissions were approved for actual sources, no fetch allowlist was expanded, and no dependencies were installed. There are no commits or versioned release/rollback baseline.

## Commands and evidence

Executed from the resolved project path using bundled Node 24 at `/Users/pavan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node`. Commands below use `node` as shorthand for that executable:

```sh
node --import tsx scripts/verify-local.ts
# Equivalent package command: pnpm verify:local

DATABASE_URL= EMAIL_ENABLED=false INGEST_ENABLED=false LLM_ENABLED=false \
CAMPAIGNS_ENABLED=false PUBLIC_INDEXING_ENABLED=false POLICIES_APPROVED=false \
RESEND_API_KEY= LLM_API_KEY= NEXT_TELEMETRY_DISABLED=1 \
node node_modules/next/dist/bin/next build --webpack

node node_modules/typescript/bin/tsc --noEmit
node node_modules/prettier/bin/prettier.cjs --check src scripts tests docs README.md \
  next.config.ts tsconfig.json package.json .github/workflows/ci.yml
```

Completed strict output: **25 tests, 25 passed, 0 failed, 0 skipped**; standard and demo `HTTP smoke passed` markers; `Encrypted backup/restore passed: 67 records, 26 tables`. Loopback binding was available. Temporary servers/databases were stopped by the harness. No zero-output run is treated as passing.

Evidence is reproducible in [verification tests](../tests/verification.test.ts), [monitoring tests](../tests/monitoring.test.ts), [HTTP assertions](../scripts/http-smoke.ts), [recovery assertions](../scripts/recovery-test.ts), [strict runner](../scripts/verify-local.ts) and [external-fetch guard](../scripts/local-http-guard.mjs). Provider/AI adapter suites not selected by strict mode retain historical evidence only; no fresh live-provider claim is made.

## Remaining risks and inspection

Inspect `/admin/sources` and `/admin` on the running loopback app. Review source states/coverage and expand priority reasons; do not enable integrations or publish. See [MONITORING.md](MONITORING.md) for field definitions and scoring limits. Empty engagement/indexing states are intentional while demo/prelaunch mode is active.

Legal/source permission decisions, real provider validation, production roles/TLS/monitoring/recovery, browser accessibility/responsive acceptance and explicit owner authorization remain open. Keyword priority is an explainable heuristic, not truth or measured popularity. Database backups do not replace managed PITR or a Git rollback baseline.

External fetching, AI calls, real email, spending, deployment, public indexing and application/content publication remained disabled. Local HTTP requests went only to disposable loopback servers; intentional external-fetch probes were refused before transport. Synthetic published states exist only in disposable SQL fixtures, never through an application publication action or in persistent review content.
