# savan-ai-intelligence

[Master prompt for Claude or another engineering assistant](docs/MASTER_PROMPT.md): independent product/technical assessment, useful local implementation, current architecture, evidence, remaining work and production gates.

## Decision platform local preview

Run **pnpm platform:local**, then open http://127.0.0.1:3430/preview/decide. The launcher creates a disposable synthetic database, keeps external operations disabled and prints a private access-file path for separate synthetic reader and editor accounts. Use /decisions for private projects, /learn/paths/choose-tools for the relevant learning path, /admin/review-signals for impact review and /admin/business for proposed commercial workflows. Nothing is published, sent, charged or deployed.

**pnpm verify:platform** verifies the local workflow and recovery automatically. See [owner handoff](docs/HANDOFF.md) and [verification limits](docs/VERIFICATION.md). Browser appearance and keyboard acceptance remain manual. Owner-workspace reader onboarding and real checkout remain closed.

A modular Next.js/PostgreSQL MVP with reviewed AI intelligence, comparisons, permission-based subscriptions and an editorial operations desk. Temporary project name; no production site, paid infrastructure or real marketing sends have been created.

## Run without credentials

Node 24 and pnpm 11.25.0:

```sh
pnpm install --frozen-lockfile
pnpm dev:local
```

The local launcher initializes PostgreSQL, migrates/seeds, and serves http://127.0.0.1:3000. Private local editor enrollment is in `.local/config.json` (password plus TOTP seed). Import its seed into an authenticator. Email uses a private local capture inbox; real delivery, AI calls and source fetching are forced OFF. Ctrl-C stops the owned processes. `.local/` is excluded from Git and container builds.

## Populate local review data

With the local launcher running, use `pnpm demo`. Open `/admin/demo` for fictional subscribers and workflow exercises. See [demo dataset notes](docs/DEMO.md). The seed is idempotent, and live sending remains disabled.

## Protected reader review

A separate local password-protected preview includes Learn and clearly labeled reader fixtures, with a disposable read-only database. Signup, external services, admin routes and publication are disabled. See [protected review startup and checks](docs/PROTECTED_REVIEW.md) before using pnpm verify:review or pnpm review:local. This does not deploy a shareable site.

## Official-source drafts

See [the official content starter inventory](docs/OFFICIAL_CONTENT.md) for the first real profiles, historical release drafts and scoped pricing observations. They remain private drafts. The local-only importer defaults to a rolled-back dry run: pnpm content:local.

## Contributor workflow preparation

The contributor program remains closed. See [the contributor MVP and synthetic walkthrough](docs/CONTRIBUTORS.md). Use pnpm contribute:local for a disposable invitation-only loopback fixture; pnpm verify:contributors checks its private workflow. These commands do not open the program, send invitations or publish content.

## Verify

```sh
pnpm typecheck
pnpm verify:local
pnpm build
pnpm format:check
```

`verify:local` keeps integration flags off, uses a loopback-only fetch guard and creates published test states only through disposable SQL fixtures. It runs focused monitoring/priority/SEO and compatibility checks. See [fresh verification](docs/VERIFICATION_MONITORING.md).

The broader `test:local` runs disposable PostgreSQL migrations twice, unit/integration tests, HTTP workflow checks and an encrypted recovery drill. It needs local process/loopback socket permissions, not external credentials. Embedded PostgreSQL is development-only. CI independently uses PostgreSQL 17.

For an existing test database, export TEST_DATABASE_URL and DATABASE_URL, migrate, then `pnpm test`. Never point tests at production. CLI scripts use exported environment variables; Next alone loads `.env.local`. For explicit CLI env-file loading use `node --env-file=.env.local --import tsx scripts/migrate.ts`.

## Modules

Public homepage, tool directory, comparison, topics, guides, reviewed releases and pricing history. Admin operations includes named MFA accounts, editorial audit/revisions, catalog/pricing/affiliate management, campaign reviews, delivery health, aggregate acquisition/retention and financial evidence. Source ingestion, optional bounded AI generation, consent and suppression are backend modules. No public registration is required to read.

- [Launch handoff: startup, admin access and production checklist](docs/HANDOFF.md)
- [Owner decisions and exact production inputs needed](docs/OWNER_DECISIONS.md)
- [Source monitoring, editorial priority and SEO controls](docs/MONITORING.md)
- [MVP scope review and latest local improvements](docs/MVP_REVIEW.md)
- [Local Learn preview: glossary, paths, taxonomy and evidence model](docs/LEARNING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Operations and local workflow](docs/OPERATIONS.md)
- [Launch blockers and deliberate limits](docs/LAUNCH.md)
- [Verification](docs/VERIFICATION.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Preliminary brand research](docs/BRAND_RESEARCH.md)
- [Seven-day checklist](docs/CHECKLIST.md)

Production publication and real sending remain disabled pending external configuration, review and owner authorization.

Data & Comparisons extends the existing catalog with claim-level provenance, bounded local imports and aligned comparison cards. See the latest [handoff](docs/HANDOFF.md). Run pnpm data:local for a disposable synthetic preview on port 3420 or pnpm verify:data for its isolated checks. No source requests, publication or actual collection are enabled.

## Independent offline content worker

See [content-worker/README.md](content-worker/README.md) for validation, dry runs, deterministic preparation, import preview, explicit local draft application, rollback, run records and disabled future integration boundaries. Run `pnpm verify:offline` for isolated worker/import/preview checks; `pnpm offline:local` opens a separate local fixture with genuine retained drafts and clearly separate synthetic test content. No external services or publication are enabled.
