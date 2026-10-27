# Owner decision checklist — production launch

## Offline content production review gates — October 20, 2026

The independent local worker is available; no live generation or publication is authorized. There are 66 genuine retained drafts in authenticated owner preview and zero released revisions. Prioritize: (1) choose the first small editorial batch and assign a factual/source reviewer; (2) establish permitted display rights, resolve every claim/date/pricing gap and approve corrections; (3) finish brand/domain and legal/privacy/retention/support ownership before collecting anyone’s information. Existing launch scope remains reading plus a proposed, clearly disclosed email-only interest list, pending review; it is not enabled. Initial audience remains English-language content for US-based adult developers, technical founders and small-business technology decision makers; this is targeting, not geographic enforcement. Brand/domain decision and privacy responsibility remain unresolved. Launch waits for checks and approvals.

Later live collection, AI or schedules require separate authorization with bounded source/input/token work, retry/concurrency limits, per-run/daily spending caps, stop-on-unknown-cost behavior, emergency cancellation, licenses/data handling approval and tested fake-transport recovery. All integrations, spending, signup, real email, indexing, remote upload, deployment and release remain disabled. [Worker operation and activation requirements](../content-worker/README.md).

## Immediate decisions for the decision-platform increment

Nothing below enables a service. Do not provide credentials in chat.

| Priority                           | Exact information needed                                                                                                                                                                                                                    | Recommendation / blocked dependency                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Product and editorial scope     | Confirm small-team coding workflow, audience regions/language/adult eligibility; name the editor responsible for source accuracy, permissions, corrections and draft approval                                                               | Keep one scenario. Existing US-adult English focus remains the planning baseline; architects now explicit. Genuine content and Learn draft release require editorial approval                |
| 2. Evidence and contributor rights | Approved source list, permitted collection method per source, reviewer/owner, update frequency, reuse/attribution restrictions; contributor terms version, rights/conflict policy and moderation contact                                    | Manual local evidence first; restricted analyst/journalism content is not a benchmark dataset. Keep fetching, invitations and public submissions off                                         |
| 3. Private-reader privacy          | Named privacy owner/contact, approved notice/terms, retention and deletion rules, invitation/recovery approach, export signing-key lifecycle and access/incident process                                                                    | Synthetic readers only until accepted. Immutable history must be reconciled with deletion obligations; no real account enrollment yet                                                        |
| 4. Commercial proposition          | Validate private projects/history/review/change tracking; proposed price/currency/billing interval or leave unknown; free limits, cancellation/refunds, sponsor inventory/scope/disclosure/expiry and actual delivery evidence requirements | One hypothesis, no final price. Separate inquiries, agreed booking reference, cash/credits/estimates, refunds and delivery. Keep checkout, outreach and placements off                       |
| 5. Operating and launch authority  | Domain/public operator/brand; hosting region/provider and maximum budget; backup/recovery/security owners; named approver for each service and publication/indexing                                                                         | Brand/domain still pending; privacy role still unassigned. Provide decisions, never passwords/keys. Separate authorization required before any provisioning, spend, deployment or activation |

Local usability acceptance remains required: 375px and desktop navigation, forms/table readability, visible focus, native keyboard controls, export/reopen, reader sign-out, ownership and review-task comprehension. Browser results remain Not tested. After recruitment is separately authorized, validate usefulness and willingness to pay; do not represent synthetic entitlements as paying customers.

## Engineering blocker resolution — October 19, 2026

This implementation update supersedes the three open engineering findings in the historical final audit. SIGNUP_ENABLED and PUBLICATION_ENABLED now independently default to false (only the exact value true enables an operation). The service layer checks before database access. Signup POST returns 503 before rate-limit/subscriber writes when disabled; authenticated publication returns 503 and the admin publish button is disabled. Saving, verification, rollback and existing preference/unsubscribe/deletion services remain separate. Publication freeze prevents new publication; it does not hide already published content.

The safe local launcher explicitly forces both controls false. CI consistently uses discovery_test for database creation, health check and both connection URLs; test-only enablement of signup/publication is confined to disposable test environments. Strict verification keeps publication false and uses SQL-only publication fixtures. Optional services remain off. Changing a server environment control requires restarting the process; never use a public/client environment variable for these controls.

No production authorization follows from these fixes. Identity/policy/content, immutable release/rollback baseline, hosted operations, browser acceptance and other owner gates in the final audit remain pending. The earlier audit manifest describes the pre-fix source state and is retained as historical evidence, not the current source fingerprint.

Prepared October 19, 2026. All decisions below are pending unless separately recorded. This document requests decisions and requirements; it does not authorize provisioning, purchases, publication or real email. External services and real email remain disabled.

Fill in the blanks or answer the numbered items in chat. Do not send passwords, API keys, database URLs containing credentials, MFA seeds, session cookies or private subscriber links. Approved secrets should be installed later through the chosen secret manager.

## Final audit reconciliation

See the [final launch audit](FINAL_LAUNCH_AUDIT.md) for D01–D14 and the separate [authorization register](AUTHORIZATION_REGISTER.md) for A01–A12. Production decisions remain pending except those explicitly recorded below. Recorded instructions cover the project folder/package name and current local-only constraints; they do not approve a public brand, policies, providers, spend or launch.

The three engineering findings are resolved as described above. Staging and public launch still require the remaining owner and operational gates. Checklist answers do not authorize external execution.

- [ ] Independent launch modes (D13): signup collection **off / proposed: _____**; external fetching **off / proposed: _____**; indexing **off / proposed: _____**; analytics **off / proposed scope: _____**. Email and AI require separate decisions below.
- [ ] Required signup rejection and publication freeze behavior (D03/D13): **\_____**; acceptance reviewer: **\_____**. Provider and indexing flags do not freeze these local workflows.

## Recorded owner scope decisions

- **Selected for planning:** public reading plus signup collection. Collection remains disabled until separately authorized after consent/data-handling acceptance.
- **Selected timing:** launch only when required checks and approvals are complete; no fixed date.
- **Remain off:** real email, external fetching, AI, indexing and analytics. No publication authorized.
- **Selected audience:** English-language content for US-based adult developers, technical founders and small-business technology decision makers. This is an editorial focus, not an implemented geographic restriction or a legal exemption.
- **Selected signup direction:** plan a clearly disclosed interest list, with consent, retention and implementation reviewed before any collection. This is not implemented or authorized for collection. Current double opt-in cannot complete with real email disabled; interest-list entries must not be treated as confirmed newsletter subscribers, and no future sending permission is implied. Final notice wording, fields, retention period, deletion process and any later confirmation/migration flow remain pending.

## Identity and interest-list planning update

- **Brand/domain/operator confirmation:** pending owner reply; owner expects to provide brand/domain in about a day. No availability, ownership or clearance asserted; no reminder scheduled.
- **Policy approver and privacy/deletion owner:** unassigned. Support contact remains pending.
- **Approved drafting scope:** email-only interest list; explain that updates are not yet being sent; no optional product marketing. This approves drafting, not collection, implementation, policy acceptance or future sending.

### Interest-list wording — draft for review, not approved for use

**Heading:** Join the interest list

**Description:** Leave your email to register your interest in this site's AI news and pricing updates. We are not sending emails yet. This does not activate a newsletter subscription. We will not use this form to enroll you in other product marketing.

**Field:** Email address (required). No name, company, job title or optional marketing fields.

**Required unchecked acknowledgement:** I want my email stored on the interest list for this site's AI news and pricing updates, as described in the privacy notice.

**Button:** Register interest

**Proposed success text:** Your interest has been recorded. No email has been sent, and no newsletter subscription has been activated.

**Before use:** finalize the operator/brand, working privacy-notice link, retention period, deletion contact/process, reviewer-approved wording and lawful data handling. Define minimal operational metadata, duplicate/abuse protection, unverified-address treatment, secure storage/access and deletion from backups under the approved policy. Interest-list entries are unverified expressions of interest, not confirmed subscriptions. Any later confirmation invitation, migration or sending requires separate review and authorization. No retention duration or consent validity is assumed here. Current app behavior does not implement this proposed flow; signup stays disabled.

## 1. Launch identity and scope

- [ ] Public brand name: **\_____**; is this final or a candidate for clearance? **\_____**
- [ ] Preferred production domain: **\_____**; already owned? **yes / no**; registrar/DNS provider if owned: **\_____**. If not owned, maximum one-time and annual renewal spend: **\_____**. No purchase follows from naming a candidate.
- [ ] Public operator identification: **Savan LLC / other: _____**. Public support email to display: **\_____**. Public business mailing address suitable for commercial email: **\_____**. Do not supply a home address for publication.
- [ ] Initial launch scope: **public reading only / public site plus opt-in email / other: _____**. Desired launch date and timezone: **\_____**; required features versus deferrable features: **\_____**.
- [ ] Initial audience countries/regions: **\_____**. Any prohibited markets or age restrictions: **\_____**.

Completion evidence: approved name/domain clearance record and final public identity. A desired domain is not a claim of availability or legal clearance.

## 2. Legal, privacy and consent

- [ ] Who will approve the privacy, terms, affiliate/advertising notices and email consent text? Name or role: **\_____**. Existing reviewed documents or counsel instructions, with version/date: **\_____**.
- [ ] Approve or revise separate newsletter, release alert, pricing alert and optional Savan product-marketing choices: **\_____**. Which specific Savan products, if any, may the optional consent cover? **\_____**. Consent is not automatically shared across unrelated products.
- [ ] Retention decisions: pending signups **\_____**; captures **\_____**; successful/cancelled message records **\_____**; consent/audit evidence **\_____**; provider records/backups **\_____**. Who handles deletion requests and processor reconciliation? **\_____**.
- [ ] Required data residency, processor/DPA and international transfer requirements: **\_____**. Tracking preference: **aggregate app events only / additional tracking requiring review: _____**. Email open/click tracking: **off / proposed for review: _____**.

Completion evidence: approved policy version, notices, consent scope, retention schedule and accountable privacy contact. The current draft notices and seeded demo consent are insufficient.

## 3. Hosting, budget and administrative ownership

- [ ] Hosting/database choice: **reuse existing Savan infrastructure / new providers / recommendation requested**. If reusing, provide provider names, non-secret project identifiers, region and relevant isolation constraints: **\_____**.
- [ ] Monthly budget ceiling and currency: **\_____**; one-time setup ceiling: **\_____**. Are paid plans allowed? **\_____**. Required account caps/overage behavior: **\_____**. Any provider restrictions: **\_____**.
- [ ] Production region/residency: **\_____**. Availability/performance expectations and anticipated initial traffic/email volume: **\_____**.
- [ ] Accountable deployment owner: **\_____**; named admin operators and their roles: **\_____**. Who owns DNS, billing and incident response? **\_____**. Access must be granted through provider invitations/secure enrollment, not shared credentials.
- [ ] Staging hostname and access restrictions: **\_____**. Separate staging and production resources/budgets required: **\_____**.

Completion evidence: an approved architecture/provider plan with cost estimates, isolated production database/runtime role, TLS, secret storage and MFA ownership. Actual provisioning or spend requires explicit authorization for the concrete plan.

## 4. Recovery, monitoring and release acceptance

- [ ] Maximum acceptable data loss (RPO): **\_____ minutes/hours**. Maximum acceptable recovery time (RTO): **\_____ minutes/hours**.
- [ ] Backup/PITR retention and storage location requirements: **\_____**. Backup-key custodian and restore approver: **\_____**.
- [ ] Alert destination (channel/address identifier only) and monitoring provider preference: **\_____**. Incident contact, coverage hours and escalation owner: **\_____**. Permission to send an actual test alert must be explicit later.
- [ ] Supported browsers/devices and accessibility acceptance target: **\_____**. Security/accessibility/load reviewer or approval owner: **\_____**. Required launch acceptance criteria beyond the local tests: **\_____**.
- [ ] Release/rollback approver: **\_____**; acceptable maintenance window: **\_____**. Who signs off the hosted restore and staging workflow tests? **\_____**.

Completion evidence: exercised monitoring, staging/container deployment, hosted restore and rollback, plus signed acceptance. Local HTTP tests do not replace interactive visual/accessibility or hosted security validation.

## 5. Editorial sources and initial content

- [ ] Initial approved source URLs: **\_____**. For each, provide permission/terms evidence, review date and any fetch frequency or reuse limits: **\_____**. If undecided, name the person responsible for permission review: **\_____**.
- [ ] Initial real releases/products/pricing records to publish, or minimum launch inventory: **\_____**. Named editorial verifier and publisher: **\_____**.
- [ ] Corrections/reverification cadence and responsible editor: **\_____**. Any approved affiliate relationships? Vendor/product, approval evidence/date and required disclosure: **\_____**; otherwise leave affiliates inactive.

Completion evidence: source permission records and independently reviewed real content. Local fixtures and fictional pricing must not be copied into production.

## 6. Email launch decision

- [ ] Should email remain disabled for the initial public launch? **yes / no**. If enabled later, identify which types: **confirmation / newsletter / release / pricing / optional product marketing**.
- [ ] Sender display name: **\_____**; sender address: **\_____**; reply-to address: **\_____**; sender domain and DNS administrator: **\_____**.
- [ ] Provider/account preference: **existing Resend account / new account requiring approval / other provider requiring implementation review / undecided**. Expected daily/monthly volume and sending budget: **\_____**.
- [ ] Test recipients explicitly authorized for provider testing: **\_____**; person approving that test: **\_____**. Supply only when an external test is actually being planned. No real test message will be sent under this checklist request.
- [ ] Subscriber acquisition method: **fresh double opt-in / existing audience requiring consent review: _____**. For any existing audience, identify consent source, scope, date and policy evidence; do not upload the audience until an approved migration plan exists.

Completion evidence: approved identity/policies, sender SPF/DKIM/DMARC, provider test results, webhook/suppression checks, budget controls and explicit authorization before any real send. Captured local emails and demo subscriptions are not transferable deliveries or consent.

## 7. Optional AI decision — may remain off

- [ ] Keep AI generation disabled at launch? **yes / no**.
- [ ] If desired: provider/model preference **\_____**; daily/monthly budget **\_____**; source-data restrictions **\_____**; model evaluation approver **\_____**.

Completion evidence if enabled: approved model/budget and model-specific grounding, schema and adversarial evaluations. AI generation never replaces human publication review.

## 8. Final authorization — separate from checklist completion

- [ ] Named final launch approver: **\_____**.
- [ ] After staging/security/recovery evidence is available, separately authorize the exact production deployment, domain/DNS changes and any costs.
- [ ] Separately authorize real email only after sender/policy/consent tests pass; publication approval alone does not enable sending.
- [ ] Record approved residual risks, release version, date/time and rollback owner before publication.

## Minimum reply to unblock planning

Start with: brand/domain candidates; launch scope; audience regions; public business contact/address readiness; policy approver; hosting preference and budget cap; deployment/admin owner; RPO/RTO; incident owner; editorial/source reviewer; and whether email and AI should remain off at launch. Use “undecided” where needed. No provider access, purchase, message or publication is necessary to answer these questions.

References: [launch handoff](HANDOFF.md), [production gates](LAUNCH.md), [verification evidence](VERIFICATION.md), [operations procedures](OPERATIONS.md).

## Data and comparison release decisions — October 19, 2026

Before live ingestion or public data release, assign an evidence reviewer and freshness owner; approve source-specific display/reuse rights and attribution; choose entity/version matching and correction policies; define supported coverage and real evaluation-artifact requirements; approve an explicit release process separate from evidence approval; and complete browser/mobile/keyboard and operational recovery acceptance. No supplier is selected. API/MCP access, developer accounts, usage terms, billing and external provisioning remain deferred. Existing identity/privacy/hosting launch decisions still apply.
