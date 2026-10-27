# Engineering blocker verification — October 19, 2026

Implemented independent SIGNUP_ENABLED and PUBLICATION_ENABLED controls, both fail closed unless exactly true. Service checks precede transactions; HTTP refusals return 503. Authenticated publication is refused even for verified content without content or revision changes; the admin publish button is disabled. Signup refusal occurs before rate limiting or collection. Existing preference/unsubscribe/delete services remain available. The safe launcher explicitly forces both controls false. CI database creation, health check and both URLs consistently use discovery_test.

Local verification completed:

- Strict disposable suite: 26 tests passed, zero failures/skips. Publication remained false; published states were SQL-only fixtures.
- Three focused regressions passed separately: independent/default-off service gates; disabled signup HTTP before database access; CI database-name consistency.
- Standard and demo HTTP suites passed, including the authenticated publication-freeze rejection and unchanged content/revision assertion in the demo pass.
- Encrypted recovery passed: 67 records across 26 tables, wrong-key and populated-target refusals.
- Initial standalone TypeScript passed. Final build/format results are recorded below when complete.

Tests used disposable databases; persistent demo subscriber, consent, suppression and capture history was not reset or edited. No application publication action executed. External fetching, AI, real email and public indexing stayed disabled. No hosted CI, deployment or provider validation occurred. Test signup enablement applies only to the disposable fixtures, not the safe launcher.

Historical final-audit findings remain in their original evidence context. The three engineering findings are resolved by this update; production owner/legal/operational gates remain pending. The post-fix manifest is in audit-evidence/blocker-fixes-manifest.json. Enabling either control requires explicit server configuration and restart; email off does not imply signup off, and publication off does not hide previously published rows.

Final production webpack build passed, including TypeScript and page generation, with signup/publication/external flags false and database/provider values empty. Generated tsconfig formatting was normalized afterward.
