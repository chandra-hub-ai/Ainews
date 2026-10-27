# Source monitoring, editorial priority and discovery

This is a local implementation, not worldwide live monitoring. External fetching, AI, real email, paid resources, deployment and publication remain disabled. The exact fetch allowlist is unchanged (`https://github.blog/feed/`); a configured URL is not permission to access it.

## Source registry

Sign in and open `/admin/sources`, linked from the editorial desk and Operations. The existing `sources` table now stores name, RSS/Atom type, covered topics, editorial importance (1–5), permission evidence, reviewer/date, access/reuse limitations and polling interval (15–10,080 minutes). No review dates or permissions are populated automatically. Saving creates or edits a source, disables it, clears conditional/scheduling health metadata and writes a configuration audit entry. Viewing/saving never fetches. The local UI deliberately offers no live enablement control.

Health states:

- **disabled:** source is not enabled.
- **permission-review-required:** evidence shorter than 30 characters, missing reviewer/limitations/date, a future review, or review older than 365 days. The annual check is a conservative software gate, not proof of legal permission.
- **never-checked:** eligible permission record but no attempted check.
- **failing:** recorded failures, or an attempt without a successful check.
- **overdue:** previously successful but its next eligible time has arrived.
- **healthy:** successful with no consecutive failures and a future next-check time.

The page also shows exact allowlist eligibility, coverage, last attempt/success, next eligible check, consecutive failures, conditional-metadata presence and the 30 latest runs. Disabled/permission state takes precedence; a failing source may be waiting for backoff. Actual permission, enablement and global integration authorization remain separate.

## Runner controls

The global `INGEST_ENABLED` gate returns before any database/transport work when false. When separately authorized in a future environment, the runner considers at most ten due enabled sources. It takes a per-source session advisory lock, rereads configuration and due time, checks permission and exact allowlisting, and performs at most one request per source per run. Configuration writes use the same lock. There is no immediate retry loop.

Requests reject redirects, use a ten-second abort signal, and stream at most 1,000,000 bytes; parsing examines at most 100 entries. Valid bounded ETag/Last-Modified values are persisted and sent conditionally. A 304 requires a previous successful conditional check, advances health and creates no content. Failures are recorded with a fixed operational message and back off exponentially to a maximum seven days. No raw feed bodies, tokens or provider credentials appear in run details.

Exact-URL deduplication, fingerprint change detection, revisions, unpublication and quality flags remain intact. New monitored content records the registry source ID. No semantic merging or title-similarity deduplication was added. Fake transports exercise transport behavior; live endpoint reliability and permission validity are unverified.

## Editorial prioritization

The editorial desk orders draft/verified records first; published/rejected history follows. Scores are calculated on each render, never persisted, with stable ID tie-breaking. Each record expands to show the component points and plain-language reasons:

- Announcement freshness: up to 20 points; discovery date is a labeled fallback when announcement date is missing/invalid/future. Invalid or future discovery dates earn zero freshness points.
- Technical audience category: 15 points, or 5 for general news.
- Security, pricing, deprecation, availability and capability signals: 5 points each, maximum 25; repeating a keyword earns no extra points.
- Configured source importance: up to 15 points. Unattributed/manual content earns no source points.
- Six nonempty evidence/editorial fields: up to 12 points. Presence does not establish correctness.
- Recorded quality flags: minus 10 each, maximum penalty 30. Flags remain visible even when other factors make a story urgent.

Scores represent editorial attention, not truth, popularity, source permission or publication eligibility. Existing human verification and optimistic publication checks are unchanged. Engagement is deliberately not used to boost fresh drafts: existing event aggregates do not establish meaningful demand for an unpublished story. Demo activity never boosts priority. Manual priority overrides and broader event clustering are deferred; no unaudited override path was introduced. Category/source metadata can still influence ranking and needs editorial judgment.

## SEO and prelaunch safeguards

`PUBLIC_INDEXING_ENABLED` defaults false. Indexing additionally requires production mode and demo mode off. The local launcher forces the flag false. With indexing off, metadata says noindex/nofollow, robots disallows all and the sitemap exposes no URLs. These are discovery instructions, not access controls or staging security.

When separately authorized in the future, sitemap generation includes all published non-demo releases independently of the homepage limit, excludes private/draft/rejected/demo entries, and uses stored content modification/publication dates. Migration 008 adds a content-update timestamp trigger; legacy rows use their stored publication date rather than a fabricated migration date. Static/product paths omit modification dates where a meaningful stored content-change time is unavailable. A news sitemap and submission/indexing integrations were not added.

Release structured data uses stored publication/verification dates, omits demo/unpublished/invalid-date records, provides only the real Savan LLC publisher identity, and safely escapes JSON-LD. No author, reviewer, rating or image was invented. Product, comparison, release, analysis and topic metadata include specific descriptions/canonicals/social text. Topic hubs link relevant published releases; release/product/guide pages link relevant topic/evaluation resources. Missing/unavailable records retain 404 handling.

## Migration, recovery and inspection

Migration `008_monitoring.sql` extends existing tables; the health endpoint requires it. Existing backup ordering already restores sources before content and includes source runs and audit data. New columns are exported automatically. Restored sources are disabled, just like restored admins, while configuration/health/audit evidence is preserved. Enabling restored polling needs separate permission/operational reconciliation.

Use `pnpm test:local` for disposable database tests and fake source requests. The runner fails nonzero for loopback/startup failures or absent expected test evidence. HTTP instances use independent `.next-http-test/<port>` builds. Run typechecking after HTTP servers stop because Next writes generated types during startup. Do not point tests at the review database. Do not apply migration 008 to review data until disposable checks pass.

The repository has no commits and no versioned release/rollback baseline. Filesystem and database recovery procedures are not a Git release history. No secrets/private local data should be staged or committed.

Future live-source authorization, source permissions, optional model/provider authorization, real-email authorization, spending approval, deployment approval and publication approval are separate decisions. None is granted by configuration, test success or this document.

## Strict verification command

`pnpm verify:local` runs the boundary-preserving subset with all integration/indexing flags false, a loopback-only fetch guard and SQL-only published fixtures. The polling test seam requires a disposable loopback test database and an explicit fake transport; the actual ingestion entry point still returns immediately while disabled. Injected clocks/signals make timing and cancellation tests deterministic. The fresh evidence matrix and intentional deferrals are in [VERIFICATION_MONITORING.md](VERIFICATION_MONITORING.md). Development request/browser/Server Function argument logging is disabled to avoid private-link logging; production proxy log policy remains a deployment task.
