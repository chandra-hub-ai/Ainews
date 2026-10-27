# Master prompt — Savan AI Intelligence

Prepared October 20, 2026. This is a portable brief for Claude or another engineering assistant to independently assess **and improve** the existing project. It is a consolidation of current requirements and reported repository evidence, not a verbatim archive of every earlier conversation. It contains no credentials.

Copy this document into the other assistant and provide the relevant source files separately. Do not upload `.local/`, environment files, enrollment files, account data, captured emails, private decisions, database backups or operational logs. A prompt alone cannot prove how the application works.

---

## Your role and intended outcome

Act as an independent principal software architect, product designer, senior full-stack engineer and pragmatic QA lead. Give me a candid second opinion and help move this application toward a useful, coherent, maintainable product and a defensible production launch.

**Do not default to review only.** Inspect the existing work, challenge its direction and implement the highest-value safe local improvements when repository tools are available. Do not assume that previous implementation decisions are correct simply because they are documented. I am concerned about development becoming a loop of adding features, walkthroughs and tests without improving the actual product.

Optimize for users completing a useful task, clear navigation, trustworthy content and operational simplicity. More modules, more test counts and longer documentation are not success by themselves. Prefer finishing or simplifying an existing journey over adding another subsystem. Do not rebuild the application or create another repository merely to impose your preferred organization.

If you have only chat/file-reading capability, provide concrete changes, patches or replacement file contents where possible. Clearly distinguish proposals from changes actually applied and commands actually executed. Never claim to have inspected a file, run a test or verified an interface without evidence.

## 1. Product vision and audience

The repository/package is named `savan-ai-intelligence`. “Savan AI Intelligence” and the Savan LLC association are working context; final public brand, domain and operator confirmation remain pending. No domain ownership, availability or name clearance is asserted.

The product should help readers:

1. Understand relevant AI model/tool changes through readable, source-backed reporting.
2. Find and compare appropriate models and packaged tools without invented rankings.
3. Understand pricing units, conditions, dates and uncertainty.
4. Learn enough to make a practical choice through glossary entries, guides and ordered paths.
5. Where useful, record requirements, cost assumptions and a comparison brief, then revisit a saved decision when relevant evidence changes.

The accepted initial editorial audience is English-language content for US-based adult developers, technical founders and small-business technology decision makers. Small engineering teams evaluating coding tools are the first implemented decision scenario. This is editorial targeting, not geographic enforcement, age verification or a legal exemption.

Treat the decision-platform positioning as a hypothesis to assess. Determine whether the current homepage and journeys clearly deliver value, whether the comparison/decision experience is too complicated, and whether the product is trying to serve too many purposes. You may recommend reducing scope. Do not claim market demand, retention, willingness to pay or a validated business model from synthetic data.

The desired visual direction is a clean, polished editorial experience: concise purpose, clear starting actions, compact sections, legible typography, restrained navigation and obvious next steps, especially at 375px. Keep implementation details out of reader-facing flows unless they help a meaningful decision.

## 2. Current authorization and safety boundaries

Current work is local development and verification. Describing production requirements is **not** permission to provision or activate production.

Keep all of the following disabled/unperformed:

- External source collection, crawling, scraping and linked-source verification.
- Application AI-provider and embedding calls; paid inference and other spending.
- Real email, invitations, outreach, external alerts and provider test messages.
- Signup, real reader enrollment, contributor intake and collection of new personal data.
- Payment-provider calls, checkout, paid subscriptions and real commercial placement.
- Analytics collection and outbound affiliate redirects.
- Remote uploads, Git pushes, deployment, DNS changes, public exposure, indexing and publication.
- Automatic schedules, background live collection and unattended provider execution.

The owner may manually provide this prompt and a sanitized source selection to Claude. This does not permit an assistant to upload additional material. Using Claude to assess this source code does not authorize the application to call an AI service. Do not send project material to additional services or install/download dependencies over the network without separate authorization. Use already available local tools and dependencies where possible.

No real credentials are needed for normal local work. Never request or print passwords, API keys, MFA seeds, session cookies, private subscriber links or connection strings containing credentials. Secret **names** and configuration requirements may be documented. Do not copy test credentials or local accounts into production.

Use disposable local databases for mutation tests. Preserve the owner's existing database, subscribers, suppressions, accounts, reviews, saved decisions and released revisions. Do not reseed/reset the owner environment to make a test pass. Explicit private draft application is a local storage operation, not publication; inspect its diff before applying and preserve rollback/audit history.

Existing unsubscribe, suppression and deletion protections must remain available where applicable even while new signup and sending are disabled. Keep independent service gates; approval of one capability never authorizes another.

## 3. Architecture to inspect and preserve

One repository, a modular monolith, with an independently runnable content worker:

| Area                      | Current structure and contract                                                                                                                                                                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web application           | Next.js App Router, React, TypeScript, server-rendered public content and responsive CSS in `src/app/` and `src/lib/`. Installed Next version at the latest reported build: 16.4.2. Inspect the lockfile and bundled framework docs before changing framework behavior. |
| Database                  | PostgreSQL through parameterized `pg` queries, explicit SQL migrations, transactions, advisory locks, revision/audit records and separate candidate/released reads. No second CMS or duplicated editorial authority.                                                    |
| Content worker            | `content-worker/cli.ts`, its local configuration/input schema and deterministic processing in `content-worker/`. It runs without starting Next.js. Pure validation/preparation require no database.                                                                     |
| Shared editorial contract | `src/lib/offline/schema.ts`, `store.ts`, `starter.ts` and `search.ts` provide normalized bundle validation, import/revision adapters, retained-content conversion and database search. Worker and web reuse these modules.                                              |
| Existing domain workflows | `src/lib/data/`, `decisions/`, `contributions/`, `commercial/` plus editorial, sources, pricing, consent, campaign, capture, auth, analytics and backup modules. Extend existing services rather than creating parallel implementations.                                |
| Operations                | Node 24, pnpm 11.25.0, frozen lockfile, explicit migration/admin/backup commands, local embedded PostgreSQL launchers, CI and a standalone web Dockerfile. Embedded PostgreSQL is development-only; CI uses PostgreSQL 17.                                              |

Inspect `AGENTS.md` and the installed Next.js documentation before code changes. There are migrations `001` through `012`; add a new migration for changes to an already-applied schema. Do not rewrite an applied migration or reorganize the repository solely for appearance.

The web server and worker have separate entry points and configuration. **Website requests must never collect sources, generate content or call content providers.** Current web ingestion/generation actions explicitly refuse requests. `/api/jobs` does not ingest and permits only local capture delivery; it is not the future live content runner.

The current worker's collection, AI and scheduling extension points refuse execution. Existing provider-capable adapters elsewhere in the repository are historical reusable components, not evidence of an authorized or fully integrated live worker.

Private preview reads require authenticated editor access at both page and underlying read boundaries. A query parameter, localhost origin or fixture flag is not owner authorization. Synthetic reader fixtures are separate from genuine owner preview.

### Editorial integrity

The database is authoritative for candidate, review and released state. Versioned JSON bundles are transport artifacts and run records are operational metadata, not a second editable CMS. Verify that normalized adapters and legacy domain records do not diverge or duplicate authority; report and fix actual problems within scope.

New imports create private candidates. Review approval, display permission, factual verification and release are separate conditions. A successful schema check or quotation match is not proof of factual accuracy. Reviewing a draft must not silently verify claims, clear evidence gaps, update prices or publish.

Migration 012 added immutable normalized payload revisions and protected reader snapshots/views for existing content, products and pricing. Candidate edits must preserve the released text, metadata, prices and decision evidence until an explicit authorized release or withdrawal. Do not reintroduce older behavior that hides a release merely because a candidate was edited.

Saved decision revisions preserve the original requirements, assumptions, evidence and calculations. New observations queue review; they do not silently rewrite a prior decision or imply a measured evaluation result.

## 4. Features already present — independently verify quality

These capabilities exist locally; this list is not a claim that every interface or production integration is accepted.

| Capability             | Current implementation / important limits                                                                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reader experience      | Homepage, Updates, Models & Tools, Compare, Pricing, Topics, Search, Learn and Research; compact mobile header/Menu and editorial styling. Visual, keyboard and hydration acceptance still needs real browser evidence.                                                                                                   |
| Catalog and comparison | Separate model/tool/provider/endpoint/plan identities, filters, profile evidence, comparison selectors and aligned criteria. No universal winner or unsupported benchmark scores. Inspect consistency, defaults, empty states, duplicate selections and cost clarity.                                                     |
| Search                 | PostgreSQL full-text search, aliases, ranking, filters and pagination over eligible content; tests beyond older 30/50-record limits. Inspect projection/index use, query plans, stale revisions, withdrawal and private/public isolation rather than assuming production scalability. No semantic/vector search.          |
| Learn                  | Original local glossary, guides, ordered paths and related reading. Genuine unpublished material is available in authenticated owner preview. Public Learn must not leak private drafts.                                                                                                                                  |
| Decision workflow      | Requirements, shortlist of two/three tools, explained deterministic assessments, exclusions, cost assumptions across twelve categories, brief preparation, signed JSON export/reopen, synthetic reader saves and immutable history. Unknown costs stay unknown; no pilot or benchmark is implied.                         |
| Change review          | Relevant-change matching, grouped signals, saved-decision review tasks, triage/completion and simulated changes. This is not active live monitoring.                                                                                                                                                                      |
| Editorial operations   | Named editor accounts with password/TOTP, revocable sessions, source provenance, reviews, revision/audit history, rollback, candidate/release separation and private imports.                                                                                                                                             |
| Source monitoring      | Registry, permission records, exact allowlist restrictions, parsing/conditional polling/backoff/dedup/change-detection modules, health and explained editorial priority. External fetching and schedules remain off.                                                                                                      |
| Contributor workflow   | Local invitation/account fixtures, drafts, submission, editor review and moderation/sanitization. Public registration/intake and real invitations remain closed.                                                                                                                                                          |
| Newsletter and consent | Campaign draft/review/queue, recipient deduplication, local capture, preferences, unsubscribe, suppression, deletion and provider-adapter/webhook modules. Real sending and signup remain disabled. Reader and builder demo unsubscribes were previously exercised; recheck current evidence before making a fresh claim. |
| Business prototype     | Affiliate administration, sponsor/commercial proposals, capacity, bookings, cash/estimates/refunds/delivery separation and financial evidence. No operating checkout, paying customers, real reach or validated offers.                                                                                                   |
| Operations/security    | Origin/body/rate controls, health, redacted logs, opt-in retention cleanup, encrypted backup and empty-target restore. Local tests do not certify production security, privacy compliance, accessibility or recovery.                                                                                                     |

### Imported genuine drafts

The last read-only owner check reported **66 non-synthetic candidate drafts**, all with evidence gaps and **zero released versions in this imported set**:

| Type                      | Count |
| ------------------------- | ----: |
| Model profiles            |     2 |
| Tool profiles             |     2 |
| Release/update drafts     |     2 |
| Analysis drafts           |     2 |
| Historical pricing drafts |     4 |
| Glossary entries          |    42 |
| Guides                    |     7 |
| Learning paths            |     5 |

Profiles include retained material for Claude Sonnet 4.6, GPT-5.4, Cursor and Aider. These names and historical inputs are not current recommendations or freshly verified specifications. Source observations retained from October 19, 2026 were not refreshed by offline processing. Some sources have no archived full text. Claims, display rights, dates and pricing conditions require human review.

Do not conflate this imported set with static reader material, older local demo releases or temporary SQL fixtures. Tests use synthetic eligibility simulations to exercise released reads in disposable databases. Such records are not genuine reporting and must never become production content or audience evidence.

## 5. Independent content-production process

The offline workflow accepts local evidence/source text and existing versioned editorial bundles; validates required provenance/date/usage fields; normalizes stable identities; flags duplicates, unchanged content, updates and conflicts; reports an explained priority queue; prepares deterministic drafts from locally authored material; validates references/relationships and shared schema; writes inspectable bundles; and uses the shared importer to create private candidates.

Current bounds: 2 MB input, 4 MB output, up to 50 evidence sources/200 candidates or 500 normalized documents, and three attempts per command/input hash. Verify limits in code before relying on them. Restricted source text is refused; unknown-permission excerpts are omitted from generated evidence drafts and flagged. Automated checks never mark a claim factually verified.

Run records persist hashes, pipeline/stage information, attempts/history, outcomes, redacted errors and output locations/hashes. Completed reruns verify/reuse output. Exclusive command locks prevent concurrent record collisions. Import application is atomic and actor-bound, refuses drift/conflicts, supports safe reruns and candidate rollback, and preserves immutable history and released pointers.

`.local/` and private/run/archive/bulk directories are excluded from Git. Keep only small, permitted, non-personal editorial inputs and clearly labeled synthetic fixtures versionable. Secret-pattern checks do not prove absence of personal data or reuse restrictions.

## 6. Local startup, access and commands

Run from the actual `savan-ai-intelligence` repository, not an old parent folder. Inspect existing processes/ports before starting a duplicate app. Do not stop a user-owned server without need. Use existing installed dependencies; installation below is for a separately authorized environment with package-network access.

```sh
# Only if dependencies are not already installed and network access is authorized:
pnpm install --frozen-lockfile

# Persistent owner-local application and PostgreSQL:
pnpm dev:local
```

Normal local URL: `http://127.0.0.1:3000/`. Admin: `/admin`. The local launcher uses `.local/`, PostgreSQL on loopback port 55439 and `.next-local/`. The generated password and authenticator enrollment are in private `.local/config.json`; refer the owner to the file without copying its contents into chat or this prompt. Do not bypass MFA.

Authenticated owner routes:

- `/admin/preview/home`, `/tools`, `/compare`, `/learn`, `/search` under that preview prefix.
- `/admin/preview/item?slug=...` for a draft's body, claims/citations, gaps, evidence and private review.
- `/admin/offline` for inspected import diffs and the import ledger.
- `/admin/data`, `/admin/sources`, `/admin/operations`, `/admin/contributions`, `/admin/review-signals`, `/admin/business` for existing domain workflows.

The saved-review form preloads current permission/rationale and displays reviewer/timestamp. Unknown, allowed and restricted permission choices do not release content. Whitespace-only rationale is rejected; review and before/after audit commit together. Do not record a real owner approval as a test.

### Separate local fixtures

| Command                 | Default URL / purpose                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm platform:local`   | Port 3430, disposable synthetic decision workflow and reader/editor fixtures.                       |
| `pnpm data:local`       | Port 3420, disposable synthetic data/comparison workflow.                                           |
| `pnpm contribute:local` | Port 3410, disposable contributor workflow.                                                         |
| `pnpm offline:local`    | Port 3440, retained genuine draft preview plus separately labeled synthetic exercise data.          |
| `pnpm review:local`     | Protected read-only reader review; consult its guide for access and port. It is not hosted sharing. |

Fixture launchers print a private access-file path. Do not publish the file. Synthetic-account permissions in fixtures do not open real onboarding. Check existing sessions before reusing a fixed port; do not reset an existing walkthrough.

### Worker commands — no web server required

```sh
pnpm content-worker validate content-worker/fixtures/permitted-synthetic.json
pnpm content-worker dry-run content-worker/fixtures/permitted-synthetic.json
pnpm content-worker prepare content-worker/fixtures/permitted-synthetic.json

# Existing retained material only; no linked-source fetch:
pnpm content:starter
pnpm content-worker prepare .local/content-worker/retained-starter-v1.json
```

For private storage operations, the local database must already be running/migrated. Inspect the bundle and dry-run report before explicit application:

```sh
pnpm content-worker import-preview BUNDLE_PATH --local-owner
pnpm content-worker apply-drafts DRY_RUN_ID --local-owner
pnpm content-worker rollback-drafts DRY_RUN_ID --local-owner

# Retry only after inspecting a failed run, within its attempt bound:
pnpm content-worker prepare LOCAL_INPUT --retry
# Stop processing/import commands:
CONTENT_WORKER_STOP=true pnpm content-worker prepare LOCAL_INPUT
```

Placeholders above are not literal arguments. `--local-owner` reads existing private local configuration; it is not a remote-production credential mechanism. Explicit `CONTENT_WORKER_DATABASE_URL` is restricted to allowed loopback databases. Worker validation/dry-run/preparation do not need database access. See `content-worker/README.md` for exact limits, run paths, ancestry/conflict behavior and recovery.

## 7. Reported verification — recheck, do not assume

Latest focused owner-preview evidence as of this brief:

- Seven tests and 59 HTTP checks passed in a disposable database, including all eight imported types, saved reviews/permission transitions, unchanged claims/evidence, invalid-input/CSRF rejection, sign-out, publication blocking and simulated audit failure rollback.
- Encrypted recovery restored 541 records across 49 tables with exact draft/released-snapshot comparisons.
- Isolated webpack production build, 27 static pages, TypeScript and formatting passed.
- Read-only owner inspection found 66 imported drafts with gaps, zero released versions in that set and no approvals at inspection time. Re-read actual state; it can change through authorized owner work.
- Earlier decision/data suites have their own dated reports. Do not add historical counts together as if they were one fresh run.
- **Real browser appearance, client interaction, 375px/desktop layout, keyboard operation and hydration acceptance remain unverified by these HTTP checks.** No external integration or hosted production environment is certified.

Inspect `docs/audit-evidence/owner-preview-qa.json`, `offline-results.json`, `owner-preview-local-state.json`, and the dated platform/data reports. Treat all numbers as reported evidence until independently checked against current code and actual execution.

Choose checks proportionate to changes:

```sh
pnpm verify:offline
pnpm verify:platform
pnpm verify:data
pnpm verify:contributors
pnpm verify:review
pnpm verify:local
pnpm test:local
pnpm typecheck
pnpm build
pnpm format:check
```

Do not run all suites repeatedly without a reason. Integration tests must target disposable local databases. CI contains test-only signup/publication enablement; never copy that environment into an owner or production runtime. Running CI remotely or dependency audits that contact registries requires separate external authorization.

Use isolated build output when needed to preserve the running app's development artifacts. Do not overwrite another server's `.next` directory. Mark unsupported browser/provider checks “Not tested,” with the exact missing capability, rather than substituting source inspection for execution.

## 8. Remaining development — prioritize by user value and evidence

Evaluate these gaps rather than treating this as an unquestionable feature backlog:

1. **Product focus and usability:** independently assess first impression, purpose, labels, duplication, navigation, filter/comparison defaults and a complete coding-tool choice journey. Complete browser-based mobile/keyboard/accessibility/hydration testing when local tooling is available. Simplify confusing flows; define observable acceptance criteria.
2. **Trustworthy publishable content:** select a small useful initial batch; appoint an editor; resolve unsupported claims, provenance, reuse permissions, pricing units/dates and corrections. Quality and genuine usefulness matter more than the 66-draft count. No automatic approval or release.
3. **Private editorial consistency:** inspect authoritative state across normalized imports and legacy adapters, immutable releases, rollback, search freshness/eligibility and backup compatibility. Test actual divergence/races and fix defects; do not add another review system.
4. **Real reader lifecycle:** approved invitations/recovery, access review, retention/deletion across private briefs, immutable history, exports and backups; signing-key lifecycle and secure account recovery. Synthetic login is not a production solution.
5. **Interest-list implementation, only after required policy decisions:** the owner approved drafting an email-only interest list, not collection. It must clearly say updates are not sent, keep entries separate from confirmed subscriptions and imply no future sending consent. Retention, support/deletion process and final consent wording are undecided. Do not enable it now.
6. **Deployable operational artifacts:** validate the web container, immutable artifact/revision manifests, migration procedure/least-privilege role and separately runnable worker/operational CLI packaging. The current web standalone Dockerfile is not proof that migrations, TypeScript worker scripts or safe scheduling are packaged for production.
7. **Optional integrations:** only after separate authorization, complete and validate the selected source/AI/email adapters, budgets, egress controls, fake-transport failure recovery and scheduling. Do not build unnecessary integrations speculatively.
8. **Business scope:** validate whether persistence/change review is valuable before real subscriptions or expanded commercial features. Real checkout/billing, self-service ads, enterprise billing, operated API/MCP and additional decision scenarios are deferred. Distinguish missing work from deliberate deferral.

Expose other material gaps you find. Do not hide functional defects behind “owner decision” labels. Conversely, do not invent a business/legal decision, external account or production approval to unblock code.

## 9. Production readiness and operation — prepare, do not activate

The owner selected launch when required checks and approvals are complete, without a fixed date. Planning scope is public reading plus a possible clearly disclosed interest list, with real email, indexing and analytics off. Collection and publication remain unauthorized.

### Required owner inputs

- Final public brand/domain and confirmed operator; actual domain ownership/clearance evidence if applicable.
- Named editorial/source-rights approver, correction owner and first approved content batch.
- Named privacy/legal/policy approver and deletion/incident contact; approved notice/terms/consent versions, jurisdictions, retention, processor/data handling decisions and support contact.
- Hosting account/provider/region, budget and renewal/overage ceilings, database/infrastructure/DNS owners and operational access policy.
- RPO/RTO, backup/key custodians, incident escalation and final release approver.
- Separately approved source allowlist/permissions and optional provider/model, sender/domain, audiences, schedules and spending limits.

The privacy role is currently unassigned and brand/domain remain pending. Do not ask for credentials in chat. Obtain only missing decisions that materially block the chosen work, and continue independent local work where possible.

### Required engineering/operations acceptance

- Confirm supported pinned runtime/dependencies using the lockfile; review dependency/security findings under an authorized process. Do not infer reliability from `latest` package ranges or local mocked tests.
- Reproduce CI on a clean supported environment; distinguish test flags from runtime defaults; build and inspect the actual deployment artifact, including exclusions of secrets/private data/fixtures.
- Use isolated staging and production databases/accounts. Migration credentials are separate from least-privilege runtime roles; no superuser/DDL privileges in the web runtime. Prove transactional migration, rollback/forward-recovery and backup compatibility on production-like volumes.
- Configure approved HTTPS origin/TLS, DNS, ingress restrictions, reverse-proxy body/rate/time limits, private-route no-store/noindex, sanitized logs and network egress. Keep protected review inaccessible to public indexing or unauthenticated users.
- Provision independent strong secrets through an approved secret manager: database credentials, session/TOTP encryption, token/suppression keys, job authentication and backup encryption; reader export-signing uses existing key dependencies, which must be inspected and planned. Preserve suppression matching and authenticator recovery through rotation; never rotate blindly.
- Verify admin enrollment, MFA, session expiry/revocation, CSRF, reader/contributor isolation, entitlement checks, draft access, candidate/release separation and safe rendering with realistic abuse cases.
- Complete actual desktop/mobile/keyboard/accessibility/hydration checks; hosted load, database/index/query-plan and recovery checks; choose explicit performance/availability targets before claiming them met.
- Establish encrypted managed backups/PITR plus application logical backups, separately stored keys, tested restoration into empty migrated targets and a measured RPO/RTO. Restore disables identities/sessions and holds delivery; reconcile later withdrawals, deletions and suppressions before any resumption.
- Define health/readiness, worker status/run retention, failure queues, budgets, rollback, incident response, access review and maintenance ownership. Any external monitoring alert requires its own authorized destination and test.
- Approve initial content/policies and exact release versions. Reconcile static build-time robots/sitemap/metadata and runtime indexing controls; deployment, publication, signup and indexing are separate operations.

### Optional live-worker activation requirements

The current worker is offline-only. Before any live generation, independently enforce maximum sources/bytes/characters/tokens per item/run, concurrency and runtime bounds, finite retries/backoff, per-run/day/month currency ceilings, pre-call budget reservation, actual-spend reconciliation and refusal on unknown costs/quota. Check an emergency stop before and between work units/provider calls, define in-flight cancellation and account-level stop procedures, and test recovery with fake transports.

Use existing adapters where suitable; new integrations need authorization and evidence. Schedules require an accountable owner, explicit opt-in cadence, overlap prevention, bounded catch-up and failure handling. Workers may submit candidates only. Neither AI confidence nor successful automation can approve rights, verify all facts or release content.

The current CLI intentionally refuses remote database destinations; do not bypass that guard for production. Design and separately authorize a least-privilege, audited production import/runner mechanism before operating remotely. Legacy `pnpm ingest` combines ingestion/delivery and is not the new worker entry point. Old instructions saying web `/api/jobs` performs collection are obsolete.

### Optional email, collection and commercial activation

Email requires reviewed identity/policies, actual consent, approved sender DNS/SPF/DKIM/DMARC, provider/webhook/suppression validation, bounded recipients/retries/spend and explicit test-recipient authorization. A captured message is not delivery evidence. Interest-list membership, synthetic consent or an old restored database does not authorize sending.

Reader enrollment and signup require their own privacy/recovery/retention acceptance. Analytics and affiliate redirects require their own scope/policy activation. Checkout/commercial placement requires an approved offer, disclosures, billing/refund/security work and separate authorization. Do not enable these merely because the public site is deployed.

Prepare an exact release plan, environment/artifact/content versions, acceptance evidence, approving roles, budget, stop conditions and rollback. Use `docs/AUTHORIZATION_REGISTER.md` as a starting register, and update outdated readiness notes rather than treating historic unchecked entries as proof of current code defects. Approval for purchases, staging, production infrastructure, publication, indexing, collection, AI, email and alerts must remain separate.

## 10. How to work without another development loop

1. Inspect the current code, current owner request and evidence. Identify the most important user problem and real blockers. Distinguish what you observed from what this brief reports.
2. Give a short independent diagnosis, including disagreements with the current direction. Select a **bounded batch** of high-impact local work and state observable acceptance criteria. Do not require a lengthy planning conversation for ordinary reversible fixes.
3. Implement that batch when tools allow. Prefer simplifying/finishing existing flows and correcting defects over adding modules. Preserve data, provenance and safety invariants. Ask only for information or authorization actually required to proceed.
4. Run focused tests and appropriate compatibility/build checks. Use fresh isolated data for mutations and record exact outcomes. Do not repeatedly run unchanged suites, claim manual browser passes from HTTP tests, or treat test volume as product value.
5. Update relevant handoff/status documents with the final behavior, evidence, limitations and genuine remaining blockers. Avoid creating duplicate checklists that contradict existing ones.
6. Stop the batch when its acceptance criteria are met, or explain the specific unresolved blocker. Do not fill remaining time by inventing more features. Identify the next single most valuable step and why it matters.

### What to return

- Your independent conclusion: is the product becoming clearer and more useful, and is the current architecture proportionate? Give reasons and concrete examples.
- Prioritized findings with affected files/functions and impact; label evidence as observed, reproduced, inferred or not tested. Separate defects, design choices, owner decisions, external setup and deliberately deferred scope.
- Changes actually implemented and how they improve the chosen user journey. If code cannot be edited, provide concrete patches or implementation instructions and say they were not applied.
- Verification performed, results and material limitations; compare against acceptance criteria rather than only reporting counts.
- A short remaining production-blocker list, exact owner information still needed, and the next useful local action. Do not pronounce the application production-ready while required gates remain unresolved.

## 11. Repository reading order and documentation precedence

Start with this brief, `AGENTS.md`, `package.json`/lockfile, `README.md`, current code/migrations and the latest sections of `docs/HANDOFF.md` and `docs/VERIFICATION.md`. Then inspect:

- `content-worker/README.md` and `src/lib/offline/` for the independent offline workflow.
- `docs/OWNER_DECISIONS.md` and `AUTHORIZATION_REGISTER.md` for recorded decisions and activation boundaries.
- `docs/MOBILE_KEYBOARD_CHECKLIST.md` for unperformed manual acceptance.
- `docs/ARCHITECTURE.md`, `OPERATIONS.md`, `LAUNCH.md`, `IMPLEMENTATION_STATUS.md`, `FINAL_LAUNCH_AUDIT.md` and feature guides for context.
- `docs/audit-evidence/` and the corresponding tests/scripts for reproducible claims.

Older documents contain historical statements that predate later work, including migration counts, web-triggered ingestion and candidate edits unpublishing released material. **Current explicit user instructions take precedence; current code and fresh reproducible evidence establish implemented behavior.** This prompt describes intended/current reported constraints but cannot override contradictory code or prove acceptance. Identify discrepancies and reconcile them explicitly. Update this file when scope, architecture, verified behavior or owner decisions materially change; do not turn reported results into timeless guarantees.
