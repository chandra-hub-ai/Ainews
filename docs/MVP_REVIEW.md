# MVP development review — October 19, 2026

Reviewed the original specification against the current source, local walkthrough and launch handoff. This review distinguishes implemented local software from integrations and evidence that require production access or owner decisions.

## Gaps completed in this pass

- Added a homepage engagement section based on the last seven calendar days of observed `engaged` events. It ranks only currently published non-demo releases, excludes future/old events and page views, and explicitly describes counts as events rather than people. When demo fixtures are installed, rankings are suppressed and the empty state is shown. No popularity data was seeded.
- Added an authenticated sign-out control to the editorial desk and Operations. It uses the existing origin-checked DELETE API, revokes the current database session and returns to sign-in, with retry feedback on failure.
- Added clickable private confirmation/preferences links to captured email previews. Only exact same-origin lifecycle paths with a valid token and no extra parameters qualify. Links use no-referrer; untrusted URLs remain text. Opening a link does not mutate subscription state.
- Prevented saving preference forms before successful loading or while a request is in progress. Displayed persisted subscription status, loading/error feedback and immediate inactive status after unsubscribe/deletion. Inactive subscriptions cannot save preferences. Unsubscribe remains available after a failed preference load.
- Fixed comparison table alignment when a product is archived or awaiting review: integration cells follow the actual reviewed product columns, security cells use the current column count, and incomplete comparisons display a notice.

## Requirement coverage and remaining work

| Area                | Local implementation                                                                                                                                                           | Remaining work                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public discovery    | Homepage, observed engagement, reviewed releases, directory, comparison, topics, analysis guides, pricing history, source links, SSR/metadata/sitemap                          | More independently verified editorial content; manual responsive/browser/accessibility acceptance                                                                              |
| Publishing pipeline | Permission-controlled RSS/Atom ingestion, deduplication, provenance/quality flags, revision/unpublication, optional bounded AI drafts, human verification/publication/rollback | Approved source access; authorized real-model evaluation if AI is desired                                                                                                      |
| Audience            | Double opt-in, topics, separate alert/product consent, management links, unsubscribe, suppression, deletion and consent history                                                | Approved policy/identity and real sender/provider validation                                                                                                                   |
| Campaigns           | Exact-material review, approval/hash binding, scheduling, audience selection, current-consent/version checks, local capture, provider adapter and signed bounce handling       | Production scheduler, provider test workflow and explicit real-send authorization                                                                                              |
| Admin/security      | Named MFA accounts, revocable sessions/sign-out, origin checks, limits, validated forms, audit/revisions, private capture                                                      | Production roles/TLS/secrets, operational alerts and independent hosted security assessment                                                                                    |
| Analytics/finance   | Aggregate acquisition/engagement/retention, campaign attribution, affiliate clicks, observed/estimated financial ledger                                                        | Real audience/partner/cost inputs; unique-person and unit-economics claims are not supported by available evidence                                                             |
| Monetization        | Approval-gated affiliate management and disclosures; advertising/legal notices and financial evidence records                                                                  | Actual partnerships, sponsorship/ad inventory and premium/paid-report commerce are not implemented. They remain future extensions, with no invented placements or transactions |
| Operations          | Migrations, local launcher/test harness, CI/container definitions, health, retention and encrypted backup/recovery                                                             | Docker execution, hosted deployment/PITR and recovery verification; brand/legal approval and publication authorization                                                         |

The local MVP's core discovery, editorial and consent/campaign workflows are implemented. This is not a claim that all future business features or production controls are complete. The remaining production gates are in [HANDOFF.md](HANDOFF.md) and [LAUNCH.md](LAUNCH.md). Browser URL policy still prevents a fresh automated visual inspection; no bypass was attempted.

No persistent subscriber/demo state was reset by this development pass. No real email, ingestion/LLM provider request, paid service or external publication was enabled.

## Public reader redesign — October 19, 2026

### Diagnosis and scope

Source inspection found that the homepage buried recent developments below slogans, an ornamental hero and several promotional sections. Labels differed between header and footer; pricing had no overview, and the Topics navigation opened a single security topic rather than an index. Topic hubs mixed tools, articles and guides without distinguishing them. Cards omitted practical context or dated announcement information. Empty popularity sections and subscription prompts asked readers to interpret unavailable features. Admin/demo workflow links appeared in public discovery. These are source-based findings; no fresh browser observation or screenshot is claimed.

The redesign uses the existing Next.js checkout, catalog and published records. It changes public presentation and adds read-only discovery routes, not ingestion, editorial publication, consent semantics or source verification. No new announcements, pricing facts, ratings or evidence were authored. Local fictional fixtures remain explicitly labeled.

### Before and after

| Reader task                              | Before                                          | Implemented experience                                                                                                                                            |
| ---------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Understand the site                      | Large slogan and decorative hero                | One purpose sentence; recent developments directly below it                                                                                                       |
| Find relevant news                       | Unfiltered release list, limited card context   | Shareable topic filter, explicit selected/empty/invalid states, dates and short practical implications                                                            |
| Evaluate a tool                          | Directory rhetoric and capabilities             | Workflow-oriented cards, profile limitations, recorded evidence dates and pricing links                                                                           |
| Compare alternatives                     | Broad comparison label                          | Explicit coding-assistant comparison, consistent criteria, source dates and links to profiles/pricing                                                             |
| Understand pricing                       | Only per-tool URLs                              | New `/pricing` overview with modest coverage disclosure, dated observations and evidence gaps; history tables retain amounts, currencies, units and review states |
| Follow a topic                           | Navigation led to one topic; mixed destinations | New `/topics` index; topic pages separate developments, tools and guides, with relevant comparison links and useful empty states                                  |
| Verify reporting                         | Detail sections mixed context and facts         | Reported changes separated from editorial analysis; source section, labeled dates, availability gaps and practical next steps                                     |
| Subscribe while collection is off        | Visible form and confirmation prompts           | Dynamic availability message, no address form; existing preference/unsubscribe paths preserved                                                                    |
| Navigate on small screens or by keyboard | Inconsistent navigation and dense layout        | Same five visible links, current-page states, breadcrumbs, focus outlines, skip link, single-column breakpoints and focusable scrolling table regions             |

### Navigation and routes

Primary navigation is **Latest · Tools · Compare · Pricing · Topics**. Existing `/releases`, `/products`, `/compare`, detail and guide URLs are retained. New overview destinations are `/pricing` and `/topics`. Latest and Tools filters use `?topic=ai-coding-tools` and a clear-filter link; empty or unknown selections provide recovery paths. No nonfunctional search or new complex comparison picker was added.

Public header/footer/demo notice do not link into admin operations. The admin dashboard remains available directly at `/admin` with its existing authentication and controls. Profile, topic, source, pricing and guide pages link back into the relevant reader journey. Public reading requires no account.

The root no longer mounts the client analytics collector. Empty engagement sections are omitted; genuine stored non-demo engagement can still appear with the event-count explanation. This does not enable analytics collection or create popularity data. Demo activity remains excluded.

### Local review and acceptance

With the safe local launcher running at `http://127.0.0.1:3000`, manually review:

1. Open `/`, understand the purpose, then follow a recent development. Check that the fictional label, changes, implications, dates and local source are clear.
2. Open `/products?topic=ai-coding-tools`, read a profile's limitations, then follow its comparison or pricing link.
3. Open `/compare`, examine the same criteria in each column, then follow the evaluation guide. It compares the existing coding-assistant pair, not every tool in the catalog.
4. Open `/pricing`, then `/pricing/demo-coding-agent`. Explain the plan, amount, currency, billing unit, observed date and review state without interpreting a fictional or stale observation as a current offer.
5. Open `/topics`, choose AI Coding Tools and follow a development, tool and guide. Check an empty topic and clear a filter.
6. Open `/newsletter`. With signup disabled, there must be no address form. Existing private management links and unsubscribe remain available; no real management email is sent while delivery is disabled.
7. Repeat at a narrow mobile viewport using Tab, Shift-Tab and Enter. Confirm visible focus, current navigation, readable cards, horizontally scrollable comparison/pricing regions and no page-wide overflow. Check Chrome Guest mode for extension-free hydration behavior.

Browser automation remains unavailable under the existing restriction. Keyboard interaction, screen-reader output, actual mobile/responsive rendering, hydration and visual acceptance are **outstanding manual checks**. Focusable regions, semantic headings, table captions/headers, focus rules and breakpoints were inspected in source; that is not a completed accessibility audit. No before/after screenshots were captured. Functional conclusions rely on public HTTP journeys and the existing regression harness, not only a successful build.

Production identity/policies, interest-list implementation/retention approval, immutable release baseline, hosted acceptance and separate execution authorizations remain outside this redesign. The proposed interest list is still a planning draft; this increment does not implement or enable it. External services/fetching, AI, real email, spending, deployment, indexing and publication remain disabled/unperformed. Persistent review data is not used as a test target; all mutating QA uses disposable databases and fictional fixtures.

### Verification evidence and discovered regression

The new HTTP reader scenarios cover purpose/latest ordering, public navigation with no admin links, development detail/source sections, shareable topic filters and invalid-filter recovery, tool limitations and pricing links, consistent comparison criteria, topic connections, fictional price/date/unit labels and genuine unavailable-topic 404s. The local preview separately returned HTTP 200 for Home, Pricing, Topics, subscription availability and admin sign-in; the disabled subscription page contained no email input. A whitelisted read-only crawl checked **43 public destinations with zero failures**, without following external, private or mutation routes (see audit-evidence/reader-link-check-2026-10-19.json). These are HTTP findings, not interactive clicks.

An initial run exposed a regression from a newly introduced global loading fallback: an unavailable topic could stream a missing-page screen with HTTP 200. The global fallback was removed rather than accepting the wrong status. The local demo preview now returns 404, and the new reader scenarios passed in both standard and demo test instances on the rerun. Browser-native navigation feedback and the page error/retry flow remain; no hydration warning is suppressed. The completed rerun passed all 28 tests with zero failures/skips, both standard/demo HTTP suites, a separate disabled-signup HTTP check and encrypted recovery of 67 fixture records across 26 tables. The disabled-signup check confirmed no form, HTTP 503 on POST and zero matching subscriber records. The final production webpack build passed with collection/publication/external/indexing flags false and database/provider values empty. See the final verification entry for formatting and post-HTTP TypeScript results.

## Connected reader journeys and local Learn preview — October 19, 2026

Working checklist:

- [x] Audit existing reading, monitoring, evidence and safe-local controls; retain established routes and persistent data.
- [x] Use Latest · Models & Tools · Compare · Pricing · Learn in safe local preview; move Topics to secondary navigation and filters.
- [x] Connect a concept → scenario guide → workflow-filtered tool → selected comparison → topic/development journey, and add separate-scope search.
- [x] Complete functional, TypeScript, formatting, production-build and recovery checks (see VERIFICATION.md for actual assertions/results).
- [ ] Record permitted manual desktop/mobile, keyboard, visual and hydration acceptance.

The homepage now offers four clear starting actions, a smaller headline and local search. Models & Tools retains /products, uses compact listings and adds a URL-based workflow/capability query alongside topic filters. It explicitly distinguishes existing product profiles from unavailable reviewed standalone model-version profiles. Compare offers real-catalog provider and two-profile selectors; no scores or universal winner are generated. Search and Topics are secondary utilities, not additional primary destinations.

Search at /search uses only catalog() eligibility, published releases (the latest 30, disclosed), and the two existing editorial evaluation guides. Results identify Tool, Development or Guide. Empty/invalid filters explain how to reset. All search URLs are noindex with a stable canonical. Local Learn drafts appear only after selecting the separate Local learning drafts only scope while safe loopback preview is allowed; default search never blends drafts into published reading. This scope does not change publication, database status or subscriber consent. Native GET forms preserve shareable filter URLs without new infrastructure.

Learn provides Start Here, Learning Paths, Glossary, Building with AI, Operating and Evaluating AI, and Tooling and Evidence. Its 42 canonical glossary entries, seven scenario guides and five ordered paths are complete original local drafts, all requiring source/editorial review. Aliases and acronyms resolve to canonical glossary entries. Draft pages return 404 outside safe loopback preview; Learn navigation is consequently withheld there. This is not an approved public Learn launch. See LEARNING.md for the inventory and evidence record contract.

Existing source health, permissions, polling configuration and priority explanations remain authenticated. Global fetching disablement and explicit fake-transport tests remain in place. The editorial taxonomy remains separate from subscriber consent. Existing pricing evidence states, reporting/analysis distinctions and source disclosures are retained. No assessment reports or numerical benchmark results were invented or executed.

Local review: open /, use Search, then /search?q=MCP&scope=preview → canonical glossary → related guide → Models & Tools → /products?q=terminal → tool profile → Compare this profile. Choose another profile in Compare; inspect workflow, limitations and evidence. Continue via a topic to published developments. /learn/paths lists the five ordered routes. Do not follow external vendor links for this local-only review.

Mobile rendering at 375px, focus visibility/order, native dropdown keyboard operation, horizontal table scrolling, zoom, hydration and screen-reader output still need a permitted browser session and recorded manual results. No screenshots or user-testing outcomes are claimed. No performance improvement is claimed without measurements.

Production still requires brand/operator/domain decisions, policy and privacy ownership, approved consent/retention and the interest-list implementation, source/content review, an immutable version/rollback baseline, hosted operations and explicit release approval. Real standalone model profiles and actual compatible measured assessments remain unavailable. This work enables no external fetching, AI, real email, spending, deployment, indexing or publication.
