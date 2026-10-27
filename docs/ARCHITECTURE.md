# Architecture and implementation plan

## Inspection and decisions

Inspection on October 19, 2026 found an empty Git repository and no existing application/project instructions. The implementation uses a modular monolith: Next.js App Router/TypeScript, responsive CSS, PostgreSQL with parameterized pg queries, a managed email adapter and scheduled commands. SQL migrations are explicit and reviewed. Public content is server-rendered; public reading never requires registration.

Alternatives considered: static HTML cannot securely run consent/editorial jobs; Vinext/Workers plus D1 changes the requested database/runtime model; a separate API/worker deployment adds operational burden. A Node standalone container can run on approved shared Savan infrastructure or managed hosting. Plain CSS keeps the small design system simple. Managed PostgreSQL or an isolated database/role on an approved shared host supplies durable transactions, locks and audit records. Official Next deployment reference: https://nextjs.org/docs/app/getting-started/deploying .

Resend was chosen for a small REST adapter, signed webhooks and suppression support. SES offers usage-based pricing but adds IAM, sandbox and bounce setup. Compare https://resend.com/pricing and https://aws.amazon.com/ses/pricing/ (reviewed October 19, 2026); no plan purchased. Actual costs and sender setup remain external. No custom email server is built.

## Modules and data boundaries

- Editorial: source provenance, content, evidence/flags, versions/revisions and named-actor audit. Manual verification and optimistic form versions gate publication. Source changes unpublish. Rollback restores text/date as a draft.
- Catalog: small reviewed product records, archive state, price snapshots, staleness/conflicts and manual resolution. No generated ratings or unsupported price estimates.
- Ingestion: permission-recorded source configuration, exact endpoint allowlist, RSS/Atom parsing, bounded fetch, deduplication, change detection, quality flags and ingestion health. It never executes source material.
- Generation: optional Anthropic Messages structured-output adapter; configured model, maximum source/output sizes, durable daily reservations, exact quotation validation and source/revision checks. No tools or publication permissions. Provider docs: https://platform.claude.com/docs/en/api/messages/create and https://platform.claude.com/docs/en/build-with-claude/structured-outputs (October 19, 2026). Mocked locally; real model reliability still needs evaluation.
- Subscribers: email, voluntarily chosen topics, distinct release/pricing alert preferences and separate optional product consent; versioned consent audit, token digests, suppressions, outbox and webhook receipts. No cross-product consent pooling.
- Campaigns: draft/review/queue/cancel, scheduled newsletter/release/pricing/product delivery, source-version snapshots, unique recipients and send-time consent/source validation. Capture is local-only; live delivery needs separate flags, credentials and approved legal identity.
- Identity: named scrypt/TOTP admins, encrypted seeds, replay prevention, durable session digests, expiry/revocation and actor attribution. No default production account or shared-password fallback.
- Analytics: aggregate day/event/path/channel counters, short-lived daily session-event digests, known-campaign attribution, retained subscription cohorts and manual observed/estimated finance ledger. No IP/referrer-query storage, unique-person claims or invented financial ratios.
- Operations: health endpoint, retention jobs, redacted structured logs, consistent encrypted logical backups and empty-target restore. Restored identities/sends are disabled for reconciliation.

Migrations 001–007 are authoritative. Migration 007 marks local fixture records separately and records an idempotent demo dataset. Demo data is visible only in explicitly enabled loopback development mode; it is excluded from production public queries and live delivery. See DEMO.md. Production uses isolated app credentials and a restricted runtime role; migration credentials never enter the runtime image. Local PostgreSQL 18 is development-only; CI uses PostgreSQL 17. PostgreSQL transactions/advisory locks serialize critical signup, pricing and delivery transitions.

## Routes

Public: /, /releases, /releases/[slug], /products, /products/[slug], /compare, /pricing/[slug], /topics/[slug], /analysis/[slug], /newsletter, /newsletter/manage, /newsletter/confirm, /policies/[slug], sitemap and robots.

Protected UI: /admin and /admin/operations. APIs: /api/admin/session, /api/admin/content, /api/admin/operations; /api/newsletter and management/preferences/one-click endpoints; signed /api/email; aggregate /api/events; gated /go/[id]; secret-authenticated /api/jobs; readiness /api/health.

Browser mutations enforce exact Origin and streamed body limits. Signed provider and bearer-token one-click endpoints intentionally use their own authentication. Public URLs are links; only the constant feed allowlist is fetched. Expanding the fetching policy requires egress/DNS/redirect controls, not just reusing the generic URL validator.

## Local workflow and validation

`pnpm dev:local` starts an isolated persistent loopback DB and application, seeds the initial catalog, generates private local editor enrollment and forces network providers off. `pnpm test:local` uses disposable databases, repeat migrations, integration/unit checks, HTTP workflows and encrypted restore. Provider and LLM transports are injected fakes in tests. Public pages also render without database configuration using honest empty states and the small original catalog.

Production deployment uses the frozen lockfile and standalone container behind TLS, an external scheduler and an isolated PostgreSQL service. Managed backups/PITR, DNS, sender authentication, source permissions, monitor destinations and owner/legal decisions cannot be verified by local mocks. See OPERATIONS.md and LAUNCH.md before any deployment.
