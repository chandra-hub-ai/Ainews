# Contributor submission MVP — local preparation

October 19, 2026. The contributor program is closed. No actual external submissions, invitations, notifications, real email, AI calls, source fetching, spending, deployment, indexing or publication are authorized or enabled by this feature.

## What is implemented

The existing application now has a Contribute information page, separate invitation-only synthetic contributor access, a private dashboard, profile form, plain-text editor and literal preview. Drafts capture title, summary, body, topic, content type, intended audience, references, prior-publication URL, preferred attribution, affiliations, commercial conflicts, sponsorship, AI disclosure, rights declaration and versioned draft-terms acceptance. Participation has no newsletter or marketing consent side effect. No login email address is collected.

The workflow is Draft → Submitted → In review → Changes requested or Approved, with rejected and withdrawn outcomes. Submission stores an immutable revision. Saves use an expected version and return conflicts rather than overwrite newer work. Failed saves retain the text in the editor; a saved revision can be opened in another tab for comparison. Draft text is not stored in browser storage or silently autosaved: save before leaving.

Editors review an immutable submitted revision with a checklist covering usefulness, originality, sources, claims, conflicts, promotion, privacy, rights, AI disclosure and attribution. Contributor-visible feedback and internal moderation notes are separate. Approval compares the displayed author-profile hash under a row lock and captures that revision and profile snapshot and creates an **unpublished draft** in the existing editorial content table. Contributor credentials cannot approve, verify or publish. Linked editor/contributor identities cannot review their own contribution; account linking needs an owner identity policy before real onboarding.

Editing or withdrawing an approved, unpublished submission invalidates approval and returns its content to draft. Existing editorial verification and publication controls remain the final gates. Contributor-specific checks and database triggers require the current approved revision and payload. The ordinary editorial save/generate actions cannot rewrite contributor text; corrections go through contributor revision review. Editorial rollback preserves history and invalidates contributor approval. Published work cannot be silently edited/deleted by its contributor: authenticated correction and withdrawal requests go to an editor.

Author pages exist only when there is eligible published work. Public bylines, content-type/sponsored labels, disclosure sections, references, canonical article URLs and accurate Article/TechArticle metadata are prepared through the existing /releases model. Topics, related reading and search use the existing published-only readers. Published tutorials/documents can appear alongside Learn's local draft library; the library itself remains guarded. Drafts, decisions and private notes never become search/sitemap candidates. Profile details remain author-provided, without automatic expert/credential-verification claims. Indexing stays off.

## Open safely in the existing owner workspace

- http://127.0.0.1:3000/contribute shows program preparation and draft terms, without public registration or submission collection.
- http://127.0.0.1:3000/contribute/workspace shows that contributor access is closed.
- http://127.0.0.1:3000/admin/contributions requires the existing admin sign-in and shows the program's closed state.

The additive 009_contributions.sql migration was applied transactionally. All 27 pre-existing non-migration tables were checked for unchanged values, accounting for the new nullable content columns. No contributor accounts or submissions were added to the owner database. Existing demo/real-content drafts, subscriber preferences, captures and credentials were not reset. See [migration evidence](audit-evidence/contributor-owner-migration.json).

## Walk through the disposable fixture

From /Users/pavan/Documents/ChatGPT/savan-ai-intelligence using the installed Node 24/pnpm toolchain:

```sh
pnpm contribute:local
```

This creates a fresh temporary PostgreSQL database and a separate loopback app, default port 3410. It does not use or copy .local/, the owner database or protected review credentials. The launcher prints a private access.json path (0600), containing two clearly labeled synthetic contributor accounts and a separate synthetic editor password/authenticator seed. Passwords are not printed in the terminal or sent anywhere.

1. Open the printed /contribute URL, then the invited workspace. Sign in as the first synthetic writer using the private file. No public account registration exists.
2. Open the attribution profile and optionally add a clearly synthetic bio. Start a text draft. Enter a synthetic title, useful-length summary/body, intended audience and an example.invalid HTTPS reference. Supply explicit None disclosures where appropriate. Do not describe a real person or organization as the author.
3. Preview: HTML/Markdown-like text and code are displayed literally. There is no upload control, embedded execution, remote image loading or automatic URL fetching. Save draft before navigating away.
4. Complete the synthetic rights/terms acknowledgments and submit a revision. They are test declarations, not real legal clearance. Review state and submitted-version history in the dashboard.
5. In a separate Guest window, sign in to /admin using the fixture editor account and its separate authenticator seed. Open /admin/contributions. Start review, request changes with visible feedback, or reject. Internal notes must remain visible only to editors.
6. Back as the writer, revise and save, then submit the new version. As editor, review that version and complete the checklist. Approval creates a draft in the existing editorial desk; it does not publish it. Leave verification/publication unused during this walkthrough.
7. Save another writer revision after approval and confirm approval is invalidated. Withdraw from review or create a correction/withdrawal request. An editor can record a contributor-visible resolution; it does not imply instant deletion of published work.
8. Try the second writer in another Guest session. Changing a URL to the first writer's document must return unavailable. Sign out and confirm private access is revoked.

Ctrl-C stops the fixture and removes its database and private credential file. Restarting generates new accounts/passwords. CONTRIBUTOR_APP_PORT can select another free local port, except 3000/3001. This is a synthetic local exercise, not an externally open contributor program.

## Controls and security

CONTRIBUTOR_ACCESS_ENABLED, CONTRIBUTOR_SUBMISSIONS_ENABLED and CONTRIBUTOR_TERMS_APPROVED independently default to false. The safe owner launcher explicitly forces them false. CONTRIBUTOR_LOCAL_FIXTURES is also false there. Its override works only outside production against an exact disposable loopback discovery_test or discovery_contributor_test database. It cannot authorize the owner database, a remote database or production. In the fixture, access/collection are exercised only for synthetic accounts; terms approval and all existing external-service/publication controls remain false.

Authentication reuses password hashing and random hashed session tokens, with separate contributor/session tables and HttpOnly, SameSite=Strict cookies. Production cookies require HTTPS. Ownership, editor authentication, expected versions, same-origin checks and parameterized queries are enforced at service/API boundaries. Writes, submissions, logins, profile edits and requests have rate limits. References are HTTPS-only without credentials or literal IP/local hosts. Input and request sizes are bounded. No external URL is fetched.

Private pages/APIs carry no-store/noindex policies. Contributor workspace paths and unpublished contribution URLs are excluded from analytics collection. Aggregate review totals are actual database counts; readership reporting includes only observed, non-demo published-content events and does not infer unique people or rankings. No new analytics collector is enabled.

Backups cover all six new tables in dependency order. Restore revokes contributor sessions and disables contributor accounts as well as the existing admin/source safeguards. Pre-contributor format-1 backups with the entire contributor table group absent are accepted as having empty contributor tables; partial groups are refused. The historical encrypted backup shape is preserved. Submitted revisions are intentionally immutable; final retention/deletion policy and any privileged erasure procedure are pending owner review.

## Verification and limitations

Use pnpm verify:contributors for an automatically cleaned-up synthetic HTTP run, pnpm contribute:local --unit-only for contributor state/security tests, and pnpm verify:local for the broader disposable migration, compatibility HTTP and recovery suite. All network guards allow loopback only. Final results: 44 strict tests, a fresh 3-test contributor rerun, 37 synthetic contributor HTTP checks, 15 closed-production HTTP checks and the final production build passed. Standard/demo compatibility, signup-disabled and encrypted recovery checks also passed (109 records across 32 tables). See the latest [handoff](HANDOFF.md) and [HTTP evidence](audit-evidence/contributor-http-results.json).

The contributor HTTP exercise covers real local route handlers, separate contributor/editor sign-in, foreign-document denial, stale-version conflicts, unsafe URL rejection, unsupported uploads, literal code display, approval to draft, blocked publication, private-note separation, public draft exclusion, approval invalidation, withdrawal requests and session revocation. It asserts zero published records and zero outbox messages in the fixture. No browser interaction is claimed: desktop/mobile appearance, native keyboard behavior, focus movement, screen readers and hydration still need manual acceptance.

The compatibility suite exposed a pre-existing SQL DATE parser issue around UTC/local midnight. Application database connections now retain DATE as an ISO calendar string rather than a host-local midnight Date, preserving source permission/freshness checks without loosening their policy. A regression assertion and source-monitor checks cover this fix.

## Deferred capabilities and owner decisions

Before opening the program, the owner must decide and approve:

- **Terms and licensing:** final participation terms, narrow publication/editing license, prior-publication handling, permissions evidence and policy/version change acceptance. Current wording is draft and claims no ownership transfer.
- **Eligibility and identity:** regions/age, accepted contributor types, invitation approval, account recovery/MFA policy and linked editor/contributor identities. The current provisioning helper intentionally creates only synthetic disposable accounts; real onboarding needs a separately approved provision/recovery process.
- **Moderation ownership:** named reviewers, response expectations, conflicts/self-review controls, escalation, reports and corrections/withdrawal procedures.
- **Retention and privacy:** how long to retain drafts, immutable revisions, declarations, decisions and audit records; contact ownership; lawful deletion/redaction and account closure handling, including backups. No instant-erasure promise is made.
- **Attribution and commercial material:** pseudonyms, biography/link review, verification evidence for any credentials, sponsorship/affiliate rules and who approves public author snapshots.
- **Release operations:** private browser/mobile/keyboard/security acceptance, production authentication/HTTPS, hosting/secrets, migration/backup recovery and explicit collection/indexing/publication approvals. Preparing this feature authorizes none of those actions.

PDF/DOCX uploads, storage, extraction, quarantine/malware scanning and attachment access are deferred. No binary upload interface is offered. Also deferred: payments, revenue sharing, real invitations/notifications, public comments, messaging, follows, badges, rewards, reputation scores and leaderboards. No automated plagiarism service or AI moderation is claimed.
