# Launch handoff — October 20, 2026

## Owner preview QA follow-up — October 20, 2026

Passed **7 tests and 59 HTTP checks**, with no failures or skips in the final run. Checked all eight genuine draft types, retained dates/source references and gaps, private Learn/search/comparison pages, review persistence through unresolved/allowed/restricted permission choices, invalid rationale/permission/ID rejection, cross-origin and signed-out rejection, sign-out revocation and publication blocking. A simulated audit failure rolls back the entire review. Encrypted recovery restored 541 records across 49 tables with exact draft/released-snapshot comparisons. Final isolated build (27 static pages), TypeScript and formatting passed. [Follow-up evidence](audit-evidence/owner-preview-qa.json).

Fixed saved-review visibility and prefilled permission/rationale, refreshed the review after saving, rejected whitespace-only rationales, retained before/after review history atomically, displayed claim-to-source mappings and unverified status, and corrected detail/pagination/missing-draft behavior. Review does not verify claims, clear evidence gaps or release content.

Read-only owner verification found 66 genuine candidate drafts across eight types, all with gaps, zero released versions and zero recorded approvals; QA changed no owner review states or accounts. Review mutations and eligibility simulations occurred only in a disposable database. Browser visual, keyboard and interactive-client acceptance remain **Not tested**. External services, AI/embeddings, real email, signup, spending, indexing, uploads, deployment and publication remain disabled.

## Offline content production — October 20, 2026

Latest verification: **26 tests and 91 HTTP checks passed, no failures or skips** across offline processing, existing data/decision workflows and release controls. The focused worker suite contributed 7 tests and 24 HTTP checks. Encrypted offline recovery restored 539 records across 49 tables with exact draft/released-snapshot comparisons; existing decision/data recovery also passed. Final isolated webpack build (27 static pages), TypeScript and formatting passed. [Fresh verification summary](audit-evidence/content-worker-verification.json), [worker results](audit-evidence/offline-results.json), [owner private-import state](audit-evidence/offline-owner-import.json). Visual/mobile/keyboard browser acceptance remains **Not tested**. Temporary SQL eligibility simulations are distinct from the 66 genuine retained drafts and are destroyed with the isolated test database.

Website collection/generation actions now refuse requests regardless of feature flags; the web job route permits only local capture transport. Collection/drafting adapters are reserved for independently authorized worker use.

An independently runnable `content-worker/` module now prepares deterministic, provenance-retaining draft bundles without starting the website. [Commands, input contract, recovery and future activation gates](../content-worker/README.md). Shared schema/import/review functions live in `src/lib/offline`; all draft/review/release pointers remain in the existing application database. Website requests do not run the worker or collect/generate content.

The retained starter produced 66 genuine private drafts across updates, analyses, tools, models, pricing, glossary, guides and learning paths. Source dates are preserved; no fresh source checks occurred. Every draft retains unresolved factual/rights gaps. Import `c5deb4e9-9199-4269-871c-e5b6a292c299` was explicitly applied to the owner local database through the shared importer; no released pointer was set. Open `/admin/offline` or authenticated `/admin/preview/home` after editor MFA. The synthetic input fixture remains separately labeled and excluded from genuine preview.

Migration 012 preserved existing rows; the [migration audit](audit-evidence/offline-owner-migration.json) records 45 pre-existing tables retained. An encrypted pre-migration backup is private in `.local/offline-before-012`; its restore key is private and must never be committed. Candidate edits now preserve existing released snapshots, and import revisions remain immutable.

Remaining blockers: human source/claim checks and display rights; owner branding/domain, legal/privacy/retention responsibility and consent decisions; real reader enrollment/recovery policy; production secrets, backup/restore and operational monitoring approval; browser/mobile/keyboard acceptance. External collection, AI/embeddings, email, spending, signup, indexing, uploads, deployment and publication remain disabled. Future integrations and schedules are unimplemented disabled boundaries, with bounded-input/retry/spend/emergency-stop requirements documented. Automated checks are not factual verification or production launch approval.

## Decision workflow QA — October 20, 2026

Verified the local coding-tool journey through 7 platform tests, 3 release-control tests and 49 HTTP checks; all passed with no failures or skips. Fictional subscription assumptions of three seats at 20/30 USD produced 60/90 USD monthly estimates. Unknown costs remain unknown, and a 75.50 USD budget correctly flags the 90 USD scenario. Signed JSON reopening rejects tampering; saved priced briefs reopen with their original inputs and evidence. Cross-reader access and review are refused. A simulated change queues review; triage retains Needs review, completed owner review clears it and records timestamps, and explicit revisions preserve the original snapshot. Encrypted recovery restored 86 records across 45 tables, including private snapshots; legacy-format recovery passed.

Fixed two form-state errors: deselecting a tool now removes its cost scenarios so changing the shortlist cannot leave invalid hidden costs, and editing assumptions clears the prepared brief so outdated inputs cannot be saved/exported inadvertently. Inputs are disabled during brief generation, and fractional monthly budgets are accepted. Reopening an export intentionally restores the verified original brief and assumptions.

Final webpack build, TypeScript and 26 static-page generation passed. Repository-wide formatting passed. Browser clicks, actual file download/upload interaction, visual layout and keyboard operation remain **Not tested** because no browser-control tool is available; the HTTP roundtrip is not a browser acceptance claim. Existing owner data and the normal review fixture were not seeded/reset; checks used a disposable isolated database. External services, signup and publication remain disabled, and no deployment or publication occurred.

Evidence: [workflow QA results](audit-evidence/decision-workflow-qa.json), [platform HTTP/recovery results](audit-evidence/platform-results.json). Run `pnpm verify:platform` for the disposable workflow and `node --import ./scripts/review-http-guard.mjs --import tsx --test tests/release-controls.test.ts` for the three gate tests. TypeScript was checked with `tsc --noEmit --incremental false`; the isolated build used .next-data-build with telemetry and all external/publication controls false.

## Decision platform increment — owner review

The product now leads with: **Understand your options, inspect the evidence, estimate the cost, and make an AI decision you can revisit.** Audience: developers, architects and technical founders in small engineering teams. These changes reuse the existing catalog, provenance, comparisons, Learn, contributor moderation, monitoring, admin MFA, consent, captured email and backup systems.

| Capability                                                                                                                     | Current status                   | Local evidence / remaining limitation                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coding-workflow requirements, 2–3 candidate shortlist, deterministic assessments, explicit exclusions and evaluation plan      | Implemented and locally verified | Focused decision tests and HTTP journey; no evaluation results or universal winner                                                                                           |
| Anonymous signed JSON export and reopening original assumptions/evidence                                                       | Implemented and locally verified | Integrity/tamper tests; file remains private and needs this workspace signing key                                                                                            |
| Separate reader authentication, private ownership, server entitlements and immutable revisions                                 | Implemented and locally verified | Cross-reader and admin-cookie rejection; synthetic preview entitlement is not a paid subscription                                                                            |
| Relevant change matching, grouped reports, article/entity links and review tasks                                               | Implemented and locally verified | Synthetic observations, preserved evidence, deduplication and immutable original briefs; no live monitoring claim                                                            |
| Twelve cost categories, units, retries, pricing dates, currency and unknowns                                                   | Implemented and locally verified | Explicit user assumptions; unknown totals stay unknown; no quotes or observed spend                                                                                          |
| Distinct model/tool/provider/endpoint/plan records and evidence origins                                                        | Implemented and locally verified | Pending/review/permission separation; analyst, editorial and journalism references rejected as numerical benchmarks                                                          |
| Primary navigation, homepage, Learn/Research hubs and decision UI                                                              | Implemented but not verified     | HTTP/markup checks only; desktop/mobile visual, keyboard, hydration and screenshot acceptance outstanding                                                                    |
| Learn glossary and ordered flagship learning path                                                                              | Implemented and locally verified | Existing local draft library reused; editorial source approval still required; drafts are not publicly released                                                              |
| Existing contributor moderation, sanitization, newsletter consent/suppression, source fake transports and auth                 | Implemented and locally verified | Compatibility suite; no self-publication, real collection or delivery                                                                                                        |
| Local commercial inventory, version review, capacity, booking/cash/refund/delivery separation and editable business hypotheses | Implemented and locally verified | Synthetic test records excluded from observed reporting; no final prices, customer payments or actual reach                                                                  |
| Meaningful event definitions and first-party business reporting                                                                | Implemented and locally verified | Denominators/date ranges/insufficient-data states tested; collector disabled and no real usage validation; additional journey instrumentation deferred until policy approval |
| Genuine reader invitation/recovery and approved deletion/retention workflow                                                    | Missing                          | Synthetic invited accounts only; implement approved policy before genuine reader enrollment                                                                                  |
| Real billing, source integrations, real email, production hosting/operations                                                   | External integration unverified  | Disabled; no external accounts, calls, payment, deployment or activation                                                                                                     |
| Self-service ads, enterprise billing, operated API/MCP, expanded scenarios                                                     | Deliberately deferred            | One complete coding-workflow scenario first; evidence, security, licensing and demand gates remain                                                                           |

### Verification and owner package

Completed: 60 tests, 60 focused HTTP checks, standard/demo compatibility workflows, disabled-signup behavior, exact platform (85 records), data (67 records) and compatibility (114 records) recovery, TypeScript, final webpack build and 26 static pages. Browser desktop/mobile/keyboard/hydration acceptance remains Not tested. Read the [verification report](VERIFICATION.md), [machine-readable summary](audit-evidence/platform-verification-summary.json), [owner decisions](OWNER_DECISIONS.md) and [manual checklist](MOBILE_KEYBOARD_CHECKLIST.md). No external integration is claimed verified.

### Local walkthrough

From the project folder, run **pnpm platform:local**. This initializes a separate temporary PostgreSQL database named discovery_product_test and serves **http://127.0.0.1:3430**. It does not read or copy the owner's .local database. The terminal prints the location of a private access.json containing synthetic reader accounts and an editor password/authenticator setup; do not share it. Stop with Ctrl-C; the disposable fixture is removed.

1. Open /preview/decide. All sample products and evidence are explicitly synthetic. Set the task, team size, deployment/data requirements, integrations, budget and latency target. Choose two or three candidates. Models are distinct from packaged products; unsupported requirements exclude candidates and missing evidence remains unresolved.
2. Expand the relevant cost scenarios. Record applicability for all twelve categories. Blank rates, unknown retries or mixed currencies leave totals unknown; excluded items require an explicit choice. Values are assumptions, not vendor quotes.
3. Prepare the brief. Inspect source types/dates/conditions, assessment reasons, cost calculations and the proposed evaluation tasks/acceptance criteria. No benchmark or pilot was executed.
4. Export the private JSON. Reopen it using the file control; tampering is rejected. Do not send confidential briefs to friends or paste them into public URLs.
5. Sign in at /decisions with the synthetic projects reader from access.json, return to the exercise and save. The free reader cannot persist projects; anonymous exploration/export remains available. Reader access is separate from editor MFA and contributor accounts.
6. Open the saved project, simulate a relevant local change and inspect Needs review. Triage/review the task with a rationale. Original snapshots and costs stay intact. Explicitly recalculate and save a new revision to retain both versions; no automatic facts or prices are substituted.
7. Editors can inspect /admin/data, /admin/review-signals and /admin/business. Article–entity links use exact existing IDs/slugs and matching synthetic classifications. New evidence remains pending; review tasks do not approve facts or publish. Commercial JSON forms prepare internal records and reports, not offers, payments or distribution.
8. /learn/paths/choose-tools links the existing evidence and cost guides to the local exercise. The normal public Learn hub exposes eligible reading links; unreviewed glossary/path drafts remain private preview. /research reuses eligible published analysis rather than inventing studies.

### Safety, persistence and operational limits

Migration 011 was applied transactionally to the owner database after disposable migration tests. Values across 35 pre-existing non-migration tables were checked and preserved, apart from explicitly added default columns. No reader accounts, decisions, commercial records or synthetic owner data were created. See audit-evidence/platform-owner-migration.json. Backups include 45 tables, immutable snapshots and separate provider/plan contexts. Restore disables reader accounts and revokes reader/admin/contributor sessions; old format-1 backups are accepted only for complete absent feature groups, not partial corrupt groups.

External source fetching, AI provider calls, real email, signup, payment-provider calls, spending, deployment, indexing and publication remain disabled/unperformed. Analytics and affiliate redirects additionally fail closed by explicit controls. Reader onboarding remains closed in the owner workspace. Only the isolated nonproduction product fixture provisions synthetic invited readers. No checkout API, provider SDK, payment keys, public sharing or outbound alerts are enabled. Existing unsubscribe/deletion and suppression records are preserved. These controls do not replace a later production network/security review.

Immutable decision revisions are a local integrity feature, not an approved retention policy. Before genuine private reader use, decide retention/deletion, export-key rotation/recovery, invitations/account recovery, access review and incident handling. Commercial proposals remain nonindexable and do not create public placements. A source citation does not establish independent verification or reuse rights.

### Staged activation plan — do not execute

1. **Owner review locally:** confirm the audience/scenario, browser acceptance, editorial ownership, evidence permission and proposed entitlements. Keep every external capability off.
2. **Authorized isolated review environment:** only after a separate deployment request, choose hosting/domain/access controls and secrets, prove backup restore and rollback, review privacy/terms/retention, and accept real-reader invitation/recovery/security procedures. Use sample data, no collection or payments by default.
3. **Evidence and usability validation:** after explicit recruitment authorization, run a small moderated task test with the target audience. Measure whether participants can identify evidence gaps, estimate costs, export/reopen and explain change review. Record failures and task denominators. Ask about willingness to pay for persistence/reviews without promising prices or outcomes. No outreach has occurred.
4. **Independent service approvals:** separately approve each source/license/fetch budget, AI provider/budget, newsletter consent/delivery, analytics, commercial terms/payment provider, signup, indexing and publication. Configure and test one at a time; checklist answers are not activation authorization.
5. **Release decision:** owner accepts content, policies, security, browser checks, restore/rollback and monitoring. Publish/deploy/index only upon explicit separate authorization. No launch date, traffic, savings, revenue or SEO outcome is guaranteed.

## Data foundation and comparison cards — October 19, 2026

The existing products catalog, profile/detail routes, comparison selectors, pricing readers, source/editing controls, admin MFA, audit log and encrypted recovery are reused. The catalog now distinguishes models and tools with stable UUIDs, exact versions, aliases, categories, use cases and explicit related identities. Existing legacy profiles and price snapshots remain intact; they are not silently promoted to the new evidence standard. Managed records refuse the legacy profile/price write paths so new observations have one review workflow.

Migration 010 adds identity/review JSON to products and two supporting tables: data_imports (preview, actor, raw bounded input and outcome) and data_observations (immutable pricing, capability, evaluation and profile-evidence records). Each observation carries publisher/HTTPS URL, evidence type, source publication date or null, observation date, raw source identifier/version, excerpt, attribution and reuse restrictions. Reviewer and review date are separate from source dates. Unknown prices remain null, zero remains zero, and support has supported/not supported/not established states. Input/output/cached/batch components, units, currency, plan, provider, region, conditions and effective dates remain distinct. No currency conversion, benchmark normalization or ranking is performed.

Import workflow: sign in to /admin, open /admin/data, paste one JSON array, select Preview import, inspect additions/changes/unchanged/ambiguous/rejected entries, then Apply this preview as pending records. Maximum 20 entries, 40 observations per entry and 256 KiB. References are validated but never fetched. A changed immutable key is rejected; append a correction with a new key and replaces instead. Similar names never auto-merge. Existing legacy profiles require a separate explicit identity-adoption acknowledgment; the original profile is retained in audit history and the adopted record becomes pending. Historical legacy price rows are retained but not mixed into managed public evidence without re-entry/review. Explicit acknowledgment permits a distinct ambiguous identity but leaves it in conflict for review. Entity type/exact version cannot be changed under an existing stable identity. Preview application is actor-bound, idempotent and invalidated by intervening catalog changes. Review the entity and each observation separately, record a rationale and check display permission. Technical validity, editorial approval, display permission and explicit release are separate requirements. Approval does not set the release timestamp. Publication remains disabled; no release action is exposed in this increment.

Comparison cards reuse these records on /compare and /products/[slug]. Select two or three profiles; compatible entity types are the default, while an explicit cross-type choice explains the distinction. The URL preserves selection order, removal, empty/single states and refresh/Back state. Desktop cards use seven shared intrinsic subgrid rows, so long values determine the same row height. At mobile widths cards stack instead of squeezing columns. Native expandable help explains Agentic, Context window and evidence states. All-unreported additional metrics are grouped in expandable context. No bars, overall scores, fabricated intervals or winners are shown. Numerical evaluations need complete eligible version/date/protocol/configuration evidence. Browser visual alignment and native keyboard behavior still require acceptance; HTTP/source checks cannot prove them.

### Local synthetic walkthrough

Run pnpm data:local from the project. It creates discovery_data_test in a fresh temporary PostgreSQL instance and serves http://127.0.0.1:3420/data-preview. It never reads or copies .local/. The launcher refuses an occupied port, prints a private access.json with a synthetic editor password/authenticator seed, and writes sample-import.json for manual review. All sample entities, prices, text and illustrative evaluation records are labeled synthetic. Source publication and evaluation dates remain unknown where not supplied; no benchmark was executed.

1. Search by alias or workflow; filter Models/Tools, vendor and category, then Reset.
2. Compare the two synthetic models. Use an explicit cross-type selection to compare up to three. Remove a selection, refresh, revisit an earlier URL, and reset to zero selections. Open a profile and its evidence/history.
3. In a separate browser session, use the fixture editor at http://127.0.0.1:3420/admin and open /admin/data. Paste sample-import.json, preview and apply; identical records remain unchanged. Review permissions and evidence independently. Do not publish.
4. To make a correction, retain the profile, add a new observation key, set change to correction, point replaces at the prior observation key and explain the change. The original observation is retained. Conflicting prices and stale evidence are visible to editors. Observation dates do not announce market changes.

Use pnpm verify:data for the disposable data/HTTP/recovery checks and pnpm verify:local for compatibility checks. Both use loopback-only HTTP guards. Actual browser screenshots, desktop/mobile layout, touch, keyboard, screen-reader and hydration checks remain outstanding because no browser-control tool is available. No screenshot is claimed.

### Internal interfaces and remaining owner decisions

src/lib/data/store.ts exposes bounded server-only listEntities, entityDetails, compareEntities, entityHistory and entityEvidence functions. Public reads require non-demo records, approved entity/profile evidence, allowed display permissions, current profile evidence, an explicit release timestamp and the independent publication control. Unreviewed claims, contributor drafts/notes, subscribers, suppressions and credentials are never part of these reader results. Preview scope additionally requires an exact disposable loopback database and cannot run in production or protected review mode. Lists return at most 50 entries per page from a bounded catalog window; entity history is currently bounded at 200 observations. Larger-scale indexed pagination/archive work is a documented follow-up.

Future API/MCP access should reuse these DTOs and gates, with separately approved authentication, authorization, licensing/reuse terms, privacy, request/rate limits, pagination, monitoring and revocation. No public endpoints, developer keys/accounts, billing, MCP server or supplier integration were added. No relationship with BenchLM or another supplier is implied.

Before live data or display, assign evidence reviewers and freshness owners, approve source-specific permissions/attribution and correction procedures, decide supported entity/version matching rules and coverage, provide actual evaluation artifacts where desired, approve an explicit public release workflow, and complete browser/security/backup acceptance. Real verified prices and evaluations remain limited; legacy evidence has not been backfilled or represented as complete. External services, fetching, AI, real email, signup, spending, deployment, indexing and publication remain disabled.

Verification passed: 9 focused tests with no failures or skips, 18 synthetic HTTP checks, exact catalog/import/evidence recovery across 67 fixture records, 44 strict compatibility tests, standard/demo HTTP workflows, disabled-signup checks and encrypted compatibility recovery of 114 records across 34 tables. The final production webpack build, TypeScript and 20 static-page generation checks passed. No contribution or data record was published through the application. Evidence: [data checks](audit-evidence/data-comparisons-results.json), [local migration preservation](audit-evidence/data-owner-migration.json) and [verification summary](audit-evidence/data-verification-summary.json). Formatting is checked separately.

Migration 010 was applied transactionally to the owner workspace with values preserved across all 33 pre-existing non-migration tables. New demo records exist only in the disposable preview. Encrypted backup handling now preserves PostgreSQL timestamp text, including fractional precision, rather than passing timestamps through JavaScript Date before export. The exact-content recovery check covers products, data_imports and data_observations. Old format-1 backups remain supported when the entire new table group is absent; partial groups are refused.

Earlier failed runs are not passes: one HTTP assertion expected contiguous React text, one authenticator fixture omitted a required time step, one stale-evidence fixture accidentally reused source objects, and one exact-recovery check exposed timestamp precision loss. Those issues were corrected before the completed run. A transient authenticated admin HTTP 500 during parallel verification was not counted as a pass; subsequent complete runs passed that route. Browser layout/keyboard/hydration and load/sleep recovery acceptance remain outstanding. No screenshots are claimed.

## Contributor workflow MVP — October 19, 2026

Implemented the closed contributor MVP described in [CONTRIBUTORS.md](CONTRIBUTORS.md): separate synthetic contributor authentication, a private dashboard/profile, bounded plain-text editor/preview, immutable submission revisions, requested changes/rejection/withdrawal, an authenticated editorial queue and private moderation notes. Approval binds the exact revision and the author-profile hash shown to the editor. Changed profiles require renewed review; linked authors cannot approve or verify their own work. Approval creates only an unpublished draft in the existing content pipeline. Existing final publication controls remain off.

Contributor content includes attribution, disclosures, sponsorship, rights declarations and versioned draft terms. Rendered text is literal; binary uploads are unsupported. Contributor-visible request resolutions and internal notes remain separate. Public bylines, eligible author pages, contributed-content labels, search/topic/learning/related links and Article/TechArticle metadata are prepared from published-only content. No new contributed work was published. Private contributor paths and unpublished contribution IDs are refused by analytics; no new collector or reputation system was enabled.

Verification: 44 strict unit/integration tests passed without failures/skips, standard and demo HTTP compatibility workflows passed, disabled-signup checks passed, and encrypted recovery preserved 109 fixture records across 32 tables while revoking sessions/disabling accounts. The latest focused contributor rerun passed all 3 tests, and the final contributor fixture passed 37 HTTP checks. A separate closed production server passed 15 HTTP checks, including contributor access/collection refusal before database access. The final production webpack build passed, including TypeScript and 19 generated static pages. See [contributor HTTP evidence](audit-evidence/contributor-http-results.json) and [closed production evidence](audit-evidence/contributor-closed-production-results.json). Formatting is checked separately.

Migration 009 was applied transactionally to the owner workspace with all 27 existing non-migration tables checked for preserved values. No contributor accounts or submissions were created there. Backups include the new tables and older pre-contributor format-1 shapes remain supported. Regression testing also uncovered and fixed SQL DATE parsing at UTC/local-midnight boundaries; permission dates remain ISO calendar strings rather than local-midnight timestamps. No permission requirement was loosened.

The regular owner workspace remains closed to contributor access and collection. Synthetic exercise is available only through pnpm contribute:local on a separate disposable loopback instance; its access file contains separate writer/editor accounts and a fresh editor authenticator seed. All fetching, AI, real email, real signup, spending, deployment, public indexing and publication remain disabled/unperformed. Real invitations/recovery, binary upload protections and final program terms, license, eligibility, moderation ownership, attribution and retention decisions remain production gates. Actual desktop/mobile/keyboard/hydration acceptance is unverified.

The earlier homepage 375px follow-up added wrapping safeguards, fixed-space action arrows and larger story links. Its live owner-server HTTP reruns hit transient database connection timeouts on Compare and Releases; those failed runs are not counted as passes. A subsequent complete read-only run passed all 23 public pages, and isolated production checks passed. These checks verify HTTP responses and page semantics, not browser rendering. Browser layout/keyboard acceptance and local load/sleep recovery remain outstanding; no database reset or owner-app restart was performed.

## Homepage first impression — October 19, 2026

The homepage now leads with “Understand AI. Choose with clarity.” and a short explanation for developers, founders and technical teams. Four starting actions sit beside the introduction on desktop and below it in a two-column mobile grid. Find a tool has the strongest visual emphasis, followed by comparison, developments and a guarded concept/evaluation entry. A short reading-expectations strip replaces lengthy supporting copy. No large search or signup form was added.

Local serif typography, restrained cream/forest colors and stronger spacing establish an editorial hierarchy without remote assets or new dependencies. The first published development has larger headline type; tools and practical guides share a desktop reading grid and stack on mobile. Source dates, fictional-data labels, empty states and draft/public visibility guards are preserved. No content was approved, published, seeded, edited or removed.

Validation passed: 19 read-only local reader-page checks; an isolated production build including TypeScript; and 8 additional read-only production HTTP checks covering the purpose, four destinations, ordinary public Learn fallback/404, empty latest state, served stylesheet and absent signup form. The temporary production QA server was stopped. Build output used .next-home-qa so the existing owner app and protected review artifact were not replaced. See [production results](audit-evidence/homepage-first-impression-results.json) and the [updated manual homepage checklist](MOBILE_KEYBOARD_CHECKLIST.md). Actual 375px/320px rendering, zoom, focus movement, keyboard operation and hydration remain Not tested because browser inspection is unavailable.

AI, real email, signup, automated fetching, indexing and publication remain disabled. No deployment or external service was performed. Earlier verification snapshots describe previous homepage designs.

## Official-source draft content

The owner local workspace now contains four real profile drafts (GPT-5.4, Claude Sonnet 4.6, Cursor and Aider), two historical release drafts and four unverified token-price observations. Official pages were retrieved under explicit authorization, without enabling automated ingestion. All ten records remain pending editorial approval and unavailable publicly. The dry run, atomic import and zero-insert rerun passed, preserving all existing rows and unrelated tables. TypeScript, formatting, 19 existing reader-page checks and 13 targeted draft-exclusion HTTP checks passed. The targeted read-only SQL checks confirmed the stored records and pricing provenance. Browser interactions were not tested. See [content inventory, sources and review steps](OFFICIAL_CONTENT.md). AI, real email, signup and publication remain disabled; no deployment occurred.

## Protected review prepared locally

A separate password-protected, read-only review mode now includes Learn and labeled demo reader data. It uses a new temporary database and restricted reader role; the existing owner app/data remain separate. All external services, signup, email and publication remain off. No site has been deployed. See [protected review startup, verification and sharing gates](PROTECTED_REVIEW.md). The local production build, 13 focused tests and 51 protected-server HTTP checks passed. Manual browser and hosted acceptance remain pending. This protected-mode exception supersedes earlier statements that Learn is unavailable in every production-server process; ordinary public production mode still hides it.

The complete strict compatibility run also passed: 41 tests without failures/skips, standard and demo HTTP workflows, signup-disabled checks and encrypted backup/restore of 67 records across 26 tables. All testing used disposable data; the owner workspace was not reseeded or reset. TypeScript and repository formatting passed.

## Compact Models and Tools directory

Models & Tools now uses a shorter introduction, a full-width workflow/name search and paired topic/provider controls at 375px. Filters combine through shareable URLs; Clear filter resets all three. Provider options come from the existing eligible catalog. Unknown filters remain visible and empty states offer a clear route back.

Compact profile rows show provider/topic, suitable workflow, recorded date and fictional-data labels. Full capabilities, limitations and pricing basis use native expandable details. View profile, Compare and Pricing evidence have explicit accessible names. Compare retains the chosen first profile and leaves the second blank, prompting the reader to choose it rather than selecting an arbitrary alternative. Coverage and local learning taxonomy details are below the results. Reviewed standalone model versions remain unavailable.

Nine focused tests and 19 read-only HTTP/semantic page checks passed, including combined filters, provider-only and unknown-provider cases, empty/reset states and the preselected comparison handoff. The manual [375px checklist](MOBILE_KEYBOARD_CHECKLIST.md) covers the new directory flow; visual and keyboard results remain Not tested. No data, consent or service controls changed.

## Compact editorial homepage

The homepage now has a shorter introduction and one four-action Start here section. At 375px, the actions use two columns: Understand AI (explicit local drafts), Find a tool, Compare options and Read the latest. Outside safe learning preview, the concept action instead links to the existing public evaluation guide. Detailed search stays on /search, directly reachable from the header. The duplicate decision-card section is removed.

Up to three development previews, up to two tool profiles and the two existing evaluation guides use compact lists with subtle rules rather than repeated large cards. Fictional-data labels and recorded dates remain visible. Pricing and Topics remain reachable through a small further-reading row, while detailed evidence and full profiles stay on their dedicated pages. No content or consent state changed. See [the manual 375px homepage review](MOBILE_KEYBOARD_CHECKLIST.md); visual results remain Not tested.

The final production build, TypeScript, eight focused tests and 13 read-only reader-page checks passed. The first live request returned 500 while the local database timed out; it recovered without resets or config changes and the complete HTTP rerun passed. Actual mobile rendering and keyboard behavior remain unverified.

## Compact mobile header

At widths up to 680px, including 375px, the header now shows the site name, direct Search and an outlined Menu control. The tagline is hidden on small screens. Menu reveals the primary destinations in two columns, with Topics below; desktop links remain visible. The disclosure has expanded/control attributes, Escape-to-close with focus return, closure on local navigation and a no-JavaScript fallback. This is inline navigation, without an overlay or focus trap. The updated [manual checklist](MOBILE_KEYBOARD_CHECKLIST.md) describes the new flow; its results remain Not tested. No integration or data changes accompany the header work.

## Reader QA follow-up

Search URL resets now remount native fields, and changing from local Glossary results to published reading yields an honest empty result while preserving the filter. Unknown filter values remain visibly unavailable. Search fields keep labels with their controls and use narrow-screen sizing and 44px minimum control heights. Eight relevant tests and 13 read-only local HTTP/semantic journeys passed. See [the latest verification entry](VERIFICATION.md) and its reusable check script. Actual mobile rendering, keyboard presses/focus behavior and hydration remain outstanding; browser inspection is unavailable. Existing review data and disabled-service controls are preserved.

## Current reader navigation and review journey

The safe local preview now uses **Latest · Models & Tools · Compare · Pricing · Learn**. Topics and Search are secondary utilities; established URLs are preserved. Models & Tools has compact listings with a shareable workflow query, and Compare has provider/profile selection. The homepage offers concept, tool, comparison and latest-development starting actions. Search keeps published reading and local learning drafts in explicitly separate scopes; search results are never indexed.

Start at /, then try /search?q=MCP&scope=preview, /learn/paths, /products?q=terminal and /compare. All learning content remains unreviewed local draft material; outside safe loopback preview Learn remains hidden and returns 404. See the latest section of [MVP_REVIEW.md](MVP_REVIEW.md) for reader journeys, the working checklist and outstanding acceptance. Browser/mobile/keyboard/hydration acceptance is not claimed.

Final local verification passed 36 tests without failures/skips, standard and demo HTTP workflows, signup-disabled checks and encrypted recovery of 67 fixture records across 26 tables. The final production build (including TypeScript) and repository formatting passed. Read-only checks confirmed the running review pages. Earlier HTTP timeouts were not counted as passes; the subsequent complete run passed with route diagnostics and a bounded cold-compilation allowance. See the latest [verification results and source snapshot](VERIFICATION.md).

## Local Learn drafts and Compare selectors

Learn is a safe loopback-only draft preview with 42 canonical glossary entries, 7 scenario guides and 5 ordered learning paths. Every item needs editorial/source review. Ordinary public and production modes hide Learn navigation and return 404 for its routes; drafts are excluded from public sitemaps. No assessment or measured benchmark result is supplied. See [LEARNING.md](LEARNING.md) for inventory, boundaries, evidence schema and review scenarios.

Compare now has a provider filter and two profile dropdowns using existing available catalog records, with URL state and duplicate/unavailable handling. Standalone model-version profiles are not yet in the catalog; no model options or scores were invented. No external service, real email, fetching, AI, spending, deployment, indexing or publication is enabled. Manual mobile/keyboard acceptance remains outstanding.

## Focused reader follow-up — October 19, 2026

Read-only local reader checks passed for Latest, Tools, Compare, Pricing and Topics, including filter state, current navigation and missing-topic 404s. This follow-up adds explicit skip-link focus targeting, clearer accessible card-link names, visible keyboard guidance for named table regions, long-text wrapping and larger mobile card actions. See the latest [verification entry](VERIFICATION.md) and its reusable read-only check script.

Actual mobile rendering, keyboard presses, touch, zoom, screen-reader output and hydration remain **unverified** because browser inspection is unavailable. Source/HTTP checks are not interactive acceptance. Existing production owner gates and disabled-service constraints remain unchanged.

## Reader redesign — October 19, 2026

The public experience now uses **Latest · Tools · Compare · Pricing · Topics**. Recent developments lead the homepage; cards include practical implications and labeled dates. Tools and Latest have shareable topic filters. New /pricing and /topics overview pages connect existing evidence rather than imply live or comprehensive coverage. Release pages separate reporting, analysis and evidence gaps. Existing URLs remain available.

Signup stays off in the safe launcher: /newsletter shows availability information without an email form. Existing private preference/unsubscribe links remain usable. The planned interest list is not implemented or enabled. Public navigation no longer links into authenticated editorial operations; open /admin directly. The client analytics collector is no longer mounted in the root layout, and empty engagement sections are omitted. Fictional records remain clearly labeled.

Fresh strict verification passed 28 tests without failures/skips, both standard/demo HTTP suites, a separate signup-disabled HTTP check and encrypted recovery of 67 records across 26 tables. The production build passed; a read-only crawl found no failures across 43 local public destinations. See the latest entry in [VERIFICATION.md](VERIFICATION.md).

See [the reader redesign diagnosis and review scenarios](MVP_REVIEW.md#public-reader-redesign--october-19-2026). Interactive browser, mobile, keyboard, visual and hydration acceptance remain outstanding under the existing browser restriction. HTTP checks and source inspection do not prove those interactions. External fetching, AI, real email, spending, deployment, indexing and publication remain disabled/unperformed; these presentation changes authorize no production execution.

## Engineering blocker resolution — October 19, 2026

This implementation update supersedes the three open engineering findings in the historical final audit. SIGNUP_ENABLED and PUBLICATION_ENABLED now independently default to false (only the exact value true enables an operation). The service layer checks before database access. Signup POST returns 503 before rate-limit/subscriber writes when disabled; authenticated publication returns 503 and the admin publish button is disabled. Saving, verification, rollback and existing preference/unsubscribe/deletion services remain separate. Publication freeze prevents new publication; it does not hide already published content.

The safe local launcher explicitly forces both controls false. CI consistently uses discovery_test for database creation, health check and both connection URLs; test-only enablement of signup/publication is confined to disposable test environments. Strict verification keeps publication false and uses SQL-only publication fixtures. Optional services remain off. Changing a server environment control requires restarting the process; never use a public/client environment variable for these controls.

No production authorization follows from these fixes. Identity/policy/content, immutable release/rollback baseline, hosted operations, browser acceptance and other owner gates in the final audit remain pending. The earlier audit manifest describes the pre-fix source state and is retained as historical evidence, not the current source fingerprint.

Project folder/package: `savan-ai-intelligence`. The temporary public brand is unchanged. See [MONITORING.md](MONITORING.md) for the source registry, priority queue and default-off indexing controls. This repository still has no commits or versioned release/rollback baseline.

The app is ready for local review. It has not been deployed or published. Real email, external source ingestion and LLM calls remain disabled. Production setup below is outstanding work, not authorization to provision services or enable sending.

## Final audit status — October 19, 2026

The [final launch audit](FINAL_LAUNCH_AUDIT.md) governs readiness interpretation. Continued constrained local review is eligible within existing permission; restricted staging, public reading, subscribers/email and live ingestion are blocked. Live AI is not assessed. See the reconciled [owner checklist](OWNER_DECISIONS.md) and separate [authorization register](AUTHORIZATION_REGISTER.md).

Fresh evidence: 114-file source/configuration fingerprint; 15 database-free tests passing with zero failures/skips; offline reproduction of the CI database-name mismatch. Earlier strict/HTTP/recovery/build results below are historical, with no contemporaneous source fingerprint. No full build, database, browser or hosted assessment was rerun for this audit.

Three engineering blockers precede staging: independently disable signup collection; independently freeze editorial publication; align CI's /discovery database with the test-only polling guard's required _test suffix. No implementation was changed. Email/provider/indexing flags do not disable signup writes or authenticated publishing. Other gates include a versioned release/rollback baseline, coordinated indexing validation, approved real content/identity/policies and authorized hosted acceptance.

Owner priority: initial scope and capability modes (D03/D13); identity/contact and policy/privacy approvers (D01/D02/D04/D05); hosting budget and access owners (D06/D07); then recovery, incidents, acceptance, editorial rights and release accountability (D08–D12/D14). All remain pending. Each future authorization needs exact scope, applicable cost ceiling, evidence, approver and stop/rollback plan.

## Start and stop locally

Prerequisites: Node 24 and pnpm 11.25.0. Run from the repository:

```sh
cd '/Users/pavan/Documents/ChatGPT/savan-ai-intelligence'
pnpm install --frozen-lockfile
pnpm dev:local
```

Dependencies are already installed in this checkout. If the preview is already running, use it rather than starting a second launcher. Wait for the Next ready message before opening:

- [Public site](http://127.0.0.1:3000/)
- [Editorial desk and sign-in](http://127.0.0.1:3000/admin)
- [Campaigns and captured emails](http://127.0.0.1:3000/admin/operations)
- [Demo subscribers and workflow guide](http://127.0.0.1:3000/admin/demo)

The launcher starts persistent PostgreSQL on `127.0.0.1:55439`, applies migrations, seeds the catalog, ensures a named local editor and starts Next on `127.0.0.1:3000`. It does not need a hosted database or provider credentials. Ctrl-C in its terminal stops its owned processes. Restarting preserves the database, admin enrollment, demo edits and unsubscribe state in `.local/`.

On this workstation, if Node or pnpm are missing from the terminal PATH, the bundled runtime used for verification is available:

```sh
export PATH='/Users/pavan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/pavan/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:'"$PATH"
pnpm dev:local
```

For a port conflict, first stop the existing launcher normally. To choose alternate ports, use `LOCAL_APP_PORT=3001 LOCAL_DB_PORT=55440 pnpm dev:local`; use the same overrides for `pnpm demo` and other local demo scripts. Do not run two PostgreSQL instances against the same `.local/db` directory. Do not delete `.local/` to solve a startup problem: it contains both persistent data and required secrets.

Use `dev:local` for this review. It forces capture transport, clears email/LLM provider keys and forces `EMAIL_ENABLED`, `CAMPAIGNS_ENABLED`, `POLICIES_APPROVED`, `INGEST_ENABLED` and `LLM_ENABLED` to `false`. Local campaign approval and capture remain available. No `.env.local` or production credentials are required. `pnpm start` is not the safe local launcher and does not start the embedded database or enforce these overrides.

## Admin access

1. Open `.local/config.json` privately in a local editor. Use its `username` (normally `local-editor`) and **`adminPassword`** for sign-in. The separate `password` field belongs to PostgreSQL.
2. In an authenticator, manually add a time-based account using the `totp` seed: six digits, 30-second interval, standard SHA-1 TOTP.
3. Open `/admin`, enter the username, admin password and current authenticator code. Keep the computer and authenticator clocks synchronized. A code cannot be reused after a successful sign-in; wait for the next code if needed. Sessions expire after eight hours.
4. Open `/admin/operations` for campaign review/capture and `/admin/demo` for fictional subscriber states. Public reading requires no account.

Do not paste the config, enrollment seed, session cookie or captured management links into tickets, chat, screenshots or Git. `.local/` is ignored by Git and Docker. Preserve it privately for local restarts; it is not a production migration package. The launcher preserves existing accounts and does not reset an edited password or disabled account. Account revocation/enrollment procedures are in [Operations](OPERATIONS.md#production-identity-and-isolation).

## Demo review and current state

The data is already loaded. On a fresh local database, run `pnpm demo` in another terminal while the launcher is running. Seeding is idempotent and preserves review changes; it does not reset fixtures.

- [Published walkthrough release](http://127.0.0.1:3000/releases/demo-release-ready-for-approval)
- [Approved and queued walkthrough newsletter](http://127.0.0.1:3000/admin/campaigns/b1ecef34-bbc0-4f4b-a571-edf644dcd539)
- [Fictional pricing history](http://127.0.0.1:3000/pricing/demo-coding-agent)

At the latest review, there are four published and two draft demo releases. The eight fictional subscribers include three active, one pending, three unsubscribed and one suppressed. The original walkthrough produced 13 captured campaign messages and one cancelled follow-up; subsequent newsletters added four captures and then three captures. These are workflow fixtures, not audience or delivery evidence.

The reader's saved preferences retain AI News and AI Models, with release alerts, pricing alerts and product marketing disabled. Its preference update and subsequent unsubscribe both have demo consent audit entries. Both `demo-reader@example.invalid` and `demo-builder@example.invalid` are now unsubscribed and suppressed, have no pending messages, and fail eligibility for newsletter, product, release and pricing campaigns.

The latest [post-unsubscribe newsletter](http://127.0.0.1:3000/admin/campaigns/5f21b022-dc1f-49ae-aed6-014932fdfbc1) was reviewed, approved, queued and captured for exactly three active demo recipients: `demo-architect@example.invalid`, `demo-cautious@example.invalid` and `demo-founder@example.invalid`. Every recipient had `is_demo=true` and a captured message. Reader and builder had no new outbox entries or captures: reader stayed at six entries/six captures; builder stayed at five entries/two captures. External email transport calls were zero; real email, ingestion and LLM services remained disabled. Nothing was published externally.

In Operations, inspect captured email text and its local preference link. Use another active fictional subscriber for further exercises; reader and builder's unsubscribe states are intentionally preserved. Captures never become live sends automatically. The private `.local/walkthrough-report.json` contains the original redacted walkthrough record; the latest results above and in the QA report supersede its subscriber counts. `scripts/demo-walkthrough.ts` is a stateful exercise requiring an active builder, not an idempotent test/reset command. Use the disposable QA harness for repeatable checks.

## Latest local verification — October 19, 2026

**Ready for continued local review; not production ready.** The [strict verification report](VERIFICATION_MONITORING.md) contains the fresh results matrix, commands, fixes and limitations. The earlier 42-test regression pass remains historical evidence and was not rerun in full under this stricter boundary.

Fresh completed checks:

- **25 focused tests: 25 passed, zero failures/skips.** Source gates, conditional requests/304, concurrency, controlled-clock polling/backoff, response failures, exact-URL deduplication, source-change re-review, priority explanations/date edges and consent/capture compatibility passed.
- **Standard and demo HTTP suites passed:** source configuration/health states, authenticated priority queue, origin protection, rendered titles/descriptions/canonicals/social metadata, escaped structured data, topic links, 404s and consistent prelaunch non-indexing.
- **Migration and recovery checks passed:** repeated migrations; health requires migration 008; 67 disposable fixture records restored across 26 tables, including source/content relationships and configuration audit/health metadata. Wrong keys and populated targets were refused. Restored sources/admins are disabled, sessions revoked and pending delivery held.
- **Production webpack build, standalone TypeScript and formatting passed.** The build used empty database/provider values and explicitly disabled integration/indexing flags. Next-generated tsconfig formatting was normalized before the final formatting check.
- **Persistent data preserved:** read-only hashes matched for subscribers, suppressions, consent, outbox and captured emails. No review dataset reset or application publication occurred. Published representations in strict tests were disposable SQL fixtures only.

Fixes completed:

1. Disabled development incoming-request logs, browser log forwarding and Server Function argument logging to prevent automatic private-link/argument exposure. Hosted proxy log redaction remains outstanding.
2. Fixed cancellation of already-aborted feed bodies and removed blocking waits on oversized-body cancellation; fake-stream regressions passed.
3. Excluded future publication timestamps from sitemap candidates and rejected future/pre-publication modification dates, falling back to stored publication dates.
4. Isolated shared source-test fixtures and constrained the QA fetch guard to explicitly created disposable databases. Initial failed attempts returned nonzero; only completed reruns are counted above.

Use the strict command when maintaining these boundaries:

```sh
pnpm verify:local
pnpm typecheck
pnpm format:check
```

The strict runner keeps integration flags off, rejects external fetch before transport and uses fake source/email transports. It requires local socket/process permissions, creates disposable databases, and stops its temporary servers. Run typechecking after HTTP completion because Next regenerates test types. Never point tests at production or the persistent review database. The broader `pnpm test:local` includes historical provider simulations and positive application publication tests; it is not the command for the stricter no-publication/no-flag-enablement pass.

Browser interaction, responsive layout and accessibility acceptance remain blocked by the existing browser URL policy; no bypass was attempted. HTTP output is not proof of interactive behavior. Enabled sitemap serialization was deliberately not exercised: indexing stayed off, while candidate generation and empty prelaunch XML were checked separately. Actual source/provider reliability, Docker execution, hosted recovery, indexing/rankings and hosted performance remain unverified.

Manual priority overrides, semantic clustering and a news sitemap are deferred features, not production evidence. Exact-URL deduplication remains; priority never bypasses human verification. See [MONITORING.md](MONITORING.md) for fields, states and scoring, and [VERIFICATION.md](VERIFICATION.md) for historical results.

## Remaining production checklist

Use the [owner decision checklist](OWNER_DECISIONS.md) to supply the exact business, infrastructure, policy and operational inputs needed for each gate. It contains no secrets and does not authorize external actions.

All items below remain open. Passing local tests does not satisfy these production gates. Keep external flags false until the relevant review and owner authorization are complete. External fetching, AI calls, real email, public indexing, spending, deployment and publication remain disabled. No site has been published.

- [ ] **Owner — identity:** approve brand/domain after clearance; finalize business contact, support contact and mailing address.
- [ ] **Owner/legal — policy and consent:** review privacy/marketing notices, jurisdictions, processors, retention periods and policy version; approve the initial real subscriber acquisition flow. Seeded consent is not transferable consent.
- [ ] **Infrastructure — isolation:** approve hosting/spend; provision a fresh production PostgreSQL database with separate migration and restricted runtime roles, TLS, secret storage and exact HTTPS `APP_URL`. Do not deploy the embedded database or copy local fixtures/enrollment into production. Leave `LOCAL_DEMO_MODE` off; keep `PUBLIC_INDEXING_ENABLED=false` until separately authorized.
- [ ] **Infrastructure — release:** verify the container build and staging deployment, health checks, edge limits, CI and a rollback procedure. Configure job scheduling and monitoring with an exercised alert destination. Secrets must not appear in URLs/logs; strip management query strings from access logs. Establish and exercise a rollback baseline: this repository has no commits or versioned release baseline.
- [ ] **Infrastructure — recovery:** configure managed backups/PITR, define RPO/RTO and perform a hosted restore drill. Reconcile consent, deletion, suppressions and provider receipts before resuming restored delivery. Store backup keys separately.
- [ ] **Security — access:** generate separate production secrets, enroll named MFA administrators, test revocation and least-privilege DB access, and document key rotation. Preserve suppression matching during token-secret rotation.
- [ ] **Editorial — sources/content:** document genuine source permissions, reviewer/date and reuse limitations; review exact feed allowlists and initial independently verified content. Source configuration must remain separate from authorization to fetch. Resolve stale/conflicting prices. No demo releases or pricing claims belong in production.
- [ ] **Email — provider validation:** verify sender SPF/DKIM/DMARC, provider keys and signed webhook handling; validate delivery/bounce/complaint/suppression with approved provider test methods. Review tracking settings, account budgets and current pricing before purchase. Real sends require separate explicit authorization and approved policy/business identity.
- [ ] **Optional AI — authorization:** choose a model and budget only if needed; complete model-specific schema, source-grounding and adversarial/editorial evaluations before enabling generation. Mock tests are not provider reliability evidence.
- [ ] **QA — hosted acceptance:** complete security, accessibility, mobile/browser, load and production-specific recovery checks. Repeat editorial save/verify/publish/rollback, exact-preview campaign approval, opt-in/preferences/unsubscribe/deletion and current-consent delivery tests in staging.
- [ ] **Owner — final release decision:** review evidence and residual risks, authorize any paid services and production publication explicitly, then perform hosted smoke/monitoring checks. Separately authorize live source fetching, optional AI, real sending, indexing, spending, deployment and publication; approval of one does not authorize the others. This handoff grants none of those authorizations.

Detailed procedures: [Operations](OPERATIONS.md), [launch gates and limits](LAUNCH.md), [demo notes](DEMO.md), [environment variable template](../.env.example). Provider keys and actual admin credentials are intentionally absent from this handoff.
