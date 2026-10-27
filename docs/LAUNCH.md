# Launch gate and remaining external work

The expanded implementation can be developed and tested entirely locally. No credentials, paid resources, real emails or public deployment were used. This document supersedes the initial list of missing software modules.

## Completed locally

- Named editor accounts: scrypt password hashes, encrypted TOTP enrollment, replay prevention, eight-hour revocable database sessions, per-actor audit, origin checks, bounded request bodies and durable limits.
- Reviewed product CRUD/archive, pricing history, stale-state detection, conflicting same-day observations, explicit conflict resolution, approved affiliate CRUD and publicly adjacent disclosures.
- RSS/Atom parsing, deduplication, source-change revision/unpublication, pricing/performance/injection quality flags, permission-controlled exact feed allowlist and failure records.
- Optional Anthropic structured-output draft adapter: bounded source text/output, no tools, exact quotation checks, optimistic revision guard, daily durable request reservations and mandatory human publication review. Disabled by default and tested with a fake transport only.
- Newsletter, important-release, pricing and optional product campaign composition; explicit review, scheduling, audience selection and unique recipient queuing. Delivery checks current consent, suppressions, article revisions and price freshness. Content changes or ambiguous delivery require review.
- Opt-in topic/release/pricing preferences separate from optional product consent; single-use confirmation, management-link reissue, current-preference retrieval, withdrawal, one-click unsubscribe, suppression and deletion.
- Resend adapter, signed/replay-safe bounce and complaint handling, durable daily delivery cap, finite retries and idempotency keys. Local capture never contacts a provider. Campaign sends require approved legal identity and separate sending flags.
- Privacy-conscious aggregate page views, visible engagement, daily browser-tab session deduplication, acquisition categories, known-campaign link attribution, confirmation records and retained subscriber cohorts. No cookies, stored IP addresses, raw referrer URLs, unrecognized campaign query values or cross-product identity matching. DNT/GPC opt out. A session is not a unique person.
- Financial evidence ledger separates manually observed amounts from estimates and currencies. Financial ratios that need complete denominators/cost coverage are intentionally not asserted. External conversions and actual provider invoices must be imported or integrated later.
- Encrypted application backup/empty-target restore, local restore drill, disabled restored admin accounts, revoked restored sessions and review holds on restored pending delivery. Managed backup/PITR remains a hosting setup task.
- Local PostgreSQL runner, repeatable migrations, seed catalog, CI, container definition, health endpoint, retention cleanup, redacted structured job logs, integration and HTTP tests.

## External launch blockers

1. Owner-approved brand/domain and complete clearance research. Preliminary names remain unapproved; domain availability is not claimed.
2. Reviewed legal policies, retention periods, jurisdictions, processor agreements, verified support contact and suitable business mailing address. Draft notices are not final legal assurances.
3. Approved isolated production hosting/database and runtime role, TLS/DNS, secret manager, backups/PITR, monitor/alert destination and external scheduler. Container build and actual managed recovery are not verified on this machine (no Docker runtime).
4. Confirm source access permissions/terms and enter dated evidence before enabling a source. The code allowlist is not permission to scrape.
5. Configure verified sender DNS/domain, Resend keys and signing secret. Test actual provider delivery, bounce and complaint behavior using its approved test workflow. Obtain owner authorization before real email sending. Keep account overages disabled and confirm current plan pricing directly.
6. Choose/authorize an LLM model and spending budget if generation is desired. Complete model-specific adversarial/editorial evals and validate provider schema support. No model or benchmark reliability claim follows from mocked adapter tests.
7. Perform production-specific security, accessibility, load and recovery checks. Local tests cannot certify a hosted environment or establish absence of critical issues.
8. Publish initial independently reviewed content and configure campaigns under an approved consent/policy version. Do not label local fixture engagement as audience evidence.
9. Explicit owner authorization before production publication or paid infrastructure changes.

## Deliberate MVP limits

One audited official feed endpoint is technically allowlisted; additions require code review and permission evidence. Feeds process up to 100 entries/run, not historical web crawling. Verification is manual. Original LLM claims still require human judgment: schema/quote checks cannot prove every paraphrase or implication. Products/comparisons are curated; there are no invented scores, partner programs or universal winners.

Analytics measure retained application records. Deleted subscriptions leave cohort counts; sessions can span midnight or be blocked/reset and are not people. Acquisition classifications are coarse and self-reported browser events can be manipulated. There is no defensible unique-person count, customer acquisition cost, revenue-per-visitor or contribution margin without adequate inputs. The ledger records evidence, not a billing integration. Affiliate conversion/revenue feeds and automated provider cost imports need actual partners/accounts.

## Costs and dependencies

No purchases made. Planning estimates only: Node hosting $0–25/month and isolated PostgreSQL $0–25/month, depending on provider, capacity and backups. These are not quotes. Current plans must be confirmed at https://resend.com/pricing and https://aws.amazon.com/ses/pricing/ before purchase. LLM actual cost is unmeasured; the default cap is five requests/day, maximum 8,000 source characters and 1,500 output tokens/request. Email defaults to at most 50 provider attempts/day; configure account budgets too.

Node 24, pnpm 11.25.0, Next/React, pg, Zod, fast-xml-parser and Svix form the application. Embedded PostgreSQL 18 is development-only; CI targets PostgreSQL 17. Prettier is development-only. Dependencies are locked and audited; no audit is a penetration test.
