# Operations runbook

Source registry, polling health, explainable editorial priority and prelaunch SEO controls are documented in [MONITORING.md](MONITORING.md). New source configuration is disabled by default and does not fetch. `/admin/sources` provides the authenticated registry/health view; public indexing remains disabled by default.

## Credential-free development

Use Node 24 and pnpm 11.25.0. Run `pnpm install --frozen-lockfile`, then `pnpm dev:local`. The launcher initializes isolated PostgreSQL on 127.0.0.1:55439, runs migrations/seed and starts Next at http://127.0.0.1:3000. Override LOCAL_DB_PORT / LOCAL_APP_PORT for conflicts. It persists only `.local/` with private permissions and uses `.next-local/` for builds. The generated named local editor password/TOTP seed are in `.local/config.json`; import the seed into an authenticator. Never share this file or screenshots of captured links. It is excluded from Git and Docker.

The launcher forces real email, campaigns, AI calls and source network ingestion OFF regardless of inherited provider keys. EMAIL_TRANSPORT=capture stores message previews in the database, accepted only outside production on loopback. In `/admin/operations`, process capture and read the private local email previews. Every address used by automated tests ends in `.invalid` and provider transports are mocked. Ctrl-C stops the owned server/database; local data remains for the next run. Local mode uses a database owner for migrations and is never a production deployment mode.

## Tests and recovery drill

`pnpm test:local` creates disposable PostgreSQL, applies migrations twice, runs all integration/unit tests, starts a loopback HTTP smoke server and performs an encrypted backup/restore to a second empty migrated database. Both servers stop and the temporary cluster is removed in finally blocks. No hosted credentials are needed. `pnpm test` runs unit tests and enables integration cases only when TEST_DATABASE_URL is explicitly set. Use a test-only database; never production. HTTP/recovery scripts additionally require loopback URLs and NODE_ENV=test.

## Production identity and isolation

Create separate application DB/role, credentials, sender, analytics and budgets even on shared Savan infrastructure. Apply migrations with a migration-only role. Runtime role needs schema USAGE, application table SELECT/INSERT/UPDATE/DELETE and sequence USAGE/SELECT; deny CREATE/DDL, superuser, role management and unrelated databases. Do not use compose/bootstrap credentials as the runtime role.

Named admin enrollment: set DATABASE_URL and SESSION_SECRET, write a private mode-600 JSON file containing a >=16-character random password, then run `pnpm admin create USER /absolute/private/input.json`. A mode-600 adjacent `.enrollment.json` contains the TOTP seed/URI. Transfer it through an approved secure channel and remove enrollment files after import. Never log credentials or commit them. `pnpm admin revoke USER` invalidates sessions; `pnpm admin disable USER` disables the account and revokes sessions. There is no shared-password fallback. Add gateway MFA/access policy as defense in depth if available.

SESSION_SECRET encrypts TOTP secrets; retain it through recovery and re-encrypt/re-enroll accounts during rotation. TOKEN_SECRET keys suppression hashes; careless rotation can lose suppression matching. Rotate with a migration/reconciliation plan. Backup secret is separate and must be stored separately from encrypted backup files.

## Deployment and jobs

1. Get approval for spend/infrastructure. Provision isolated PostgreSQL, apply `pnpm migrate`, then `pnpm seed`. Existing catalog records are preserved.
2. Configure `.env.example` values through the secret manager. APP_URL must be the exact HTTPS origin. Set approved policy version/identity only after review. Leave EMAIL_ENABLED, CAMPAIGNS_ENABLED, INGEST_ENABLED, LLM_ENABLED false initially.
3. Build the standalone Docker image; deploy behind TLS and edge rate/body limits. Container runs as node. Dockerfile includes package build allowlist and frozen lockfile. `/api/health` reports missing migrations/database without secrets.
4. Exercise sign-in, review/publish/rollback, product/pricing/affiliate changes, opt-in and deletion in staging. No public reader account is required.
5. Verify sender SPF/DKIM/DMARC and webhook `/api/email` using provider test methods. Disable open/click tracking unless the reviewed policy supports it. Sending requires EMAIL_ENABLED and POLICIES_APPROVED; campaigns additionally require CAMPAIGNS_ENABLED, configured business contact/address, current consent and reviewed material.
6. Source configuration requires a dated permission note (at least 30 characters) and exact code allowlist. Current endpoint is https://github.blog/feed/; this is a fetch restriction, not an assertion of permission. No redirects, cross-origin entries, XML declarations/entities or unlimited downloads are allowed.
7. Schedule `pnpm ingest` every 15 minutes or POST `/api/jobs` with Authorization: Bearer JOB_SECRET. It processes enabled ingestion and outbox; logs only allowed operational fields. Never put job secrets in URLs.
8. Monitor failed ingestion_runs, outbox failed/needs_review rows and `/api/health`. Choose an alert provider/destination and exercise alert delivery; none has been connected automatically.

## Editorial and delivery

Save clears verification/publication. Optimistic version checks prevent stale forms overwriting newer edits. Human verification requires reviewing source, dates, quotes, pricing conflicts, unsupported performance claims and original value. Generation never publishes. Source changes save a revision and return publication to draft. Rollback restores prior text/date as an unpublished draft.

Campaigns select published/current content or current verified pricing snapshots. Review the exact material at /admin/campaigns/[id], approve then queue; approvals bind the preview hash and the queue/delivery material digest. A stale preview or changed approved body is refused; no network send occurs as an approval side effect. Newsletter/release/pricing audience scopes differ; product marketing is separately opt-in. Recheck consent/suppression and source versions at delivery. Changed, stale or conflicting material is held for review. Same recipient/campaign is unique. Captured previews are never automatically promoted to live sends.

Provider attempts reserve the daily counter durably, use message UUID idempotency keys, and retry at most five times with 15-minute backoff. An ambiguous attempt older than 23 hours goes to needs_review because provider idempotency retention is finite. Reconcile provider history before any manual retry. Do not infer sent/delivered from a local capture.

## Backup, restore and incidents

`pnpm backup export /absolute/new-file` requires DATABASE_URL/BACKUP_SECRET and creates authenticated AES-256-GCM ciphertext with mode 600. It uses a repeatable-read snapshot of an explicit table allowlist. This app-level logical backup supplements managed encrypted daily backups/PITR; it does not back up DB roles, schema or provider state. Keep migration sources, environment keys and provider configuration separately.

Restore into an empty, already migrated, isolated destination using `RESTORE_EMPTY_TARGET=true pnpm backup restore /absolute/file`. Populated targets are refused; no existing records are overwritten. Restored admins are disabled, sessions are revoked and pending/failed delivery is held for review. Re-provision administrators and reconcile current provider suppressions, consent withdrawals/deletions, and message receipts before resuming any send. Backups can predate withdrawal/deletion: never blindly resume restored consent. Confirm restore record counts and application behavior; define real RPO/RTO with the chosen hosting provider. Local drill is not a managed PITR guarantee.

For incidents disable email/ingestion, revoke sessions and affected keys, preserve necessary redacted audit evidence, assess provider side effects, and restore only after reconciliation. Keep application logs free of subscriber emails, tokens, raw source text and URL queries. Reverse-proxy logs must strip management/unsubscribe query strings.

## Privacy and retention

Confirmation tokens expire in 24 hours; management tokens in 90 days. GET links do not change subscription state. Link reissue returns a neutral response. Management pages/API responses are no-store/no-referrer; analytics excludes sensitive routes. Deletion removes subscriber, consent, tokens, outbox and previews, retaining only a keyed suppression hash. Other processor/backups retention requires a reviewed policy.

`pnpm cleanup` runs only with RETENTION_APPROVED=true: expired sessions/tokens/rate limits/analytics receipts; one-day local captures; 30-day successful/cancelled outbox and webhook receipts; 30-day unconfirmed subscriptions/consent. Review these periods before approval. Suppressions and necessary audit entries remain; no unreviewed expiry silently re-enables email delivery.
