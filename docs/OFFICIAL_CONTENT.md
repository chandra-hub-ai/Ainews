# Official-source starter content — October 19, 2026

Four profiles, two release drafts and four price observations are saved in the original local owner workspace. They are genuine source-backed editorial drafts, without fictional demo labels. None is approved for public availability. Existing records and all unrelated tables were preserved; nothing was deployed or published.

## Review in the admin workspace

Open http://127.0.0.1:3000/admin for the editorial queue. Find “Claude Sonnet 4.6: historical release review” and “GPT-5.4: historical release review.” Their announcement dates remain February 17 and March 5, 2026 respectively. They are retrospective coverage, not current breaking news. Both remain draft, with verification/publication timestamps unset and explicit pending-review flags.

Open http://127.0.0.1:3000/admin/operations. Under Product catalog, expand claude-sonnet-4-6, gpt-5-4, cursor and aider. Every profile is draft, and verified_at is unset. New profiles are hidden from reader pages and comparison choices until separately approved. Existing Claude Code/GitHub Copilot records are untouched.

Under Pricing history & conflicts, review four unverified observations: input and output separately for each model. Amounts have USD currency, explicit per-million token units, observation dates, official source URLs and billing qualifications. No retrospective prices were invented: this is one observation date, not evidence of a price change. Tool subscription prices were deferred pending billing-context review.

The separate protected fixture preview on port 3001 intentionally does not include these owner-database drafts. It remains a disposable reader-only demo. Do not approve these records merely to make them appear there.

## Evidence and editorial limits

The versioned bundle is [content/official/2026-10-19-starter.json](../content/official/2026-10-19-starter.json). It records official URLs, source-check dates, source-to-profile mappings, draft text, price caveats and review gaps. Audit entries retain source references for each inserted item. Full source pages were not archived. Release source_excerpt fields contain only short date quotations; source_hash covers that excerpt, not a complete page. Evidence flags explicitly disclose this limit.

Official pages checked:

- [Sonnet 4.6 announcement](https://www.anthropic.com/news/claude-sonnet-4-6) and [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing).
- [GPT-5.4 announcement](https://openai.com/index/introducing-gpt-5-4/) and [model reference](https://developers.openai.com/api/docs/models/gpt-5.4).
- [Cursor documentation](https://cursor.com/docs) and [pricing](https://cursor.com/pricing).
- [Aider project site](https://aider.chat/) and [usage documentation](https://aider.chat/docs/usage.html).

Provider descriptions are attributed; practical implications are labeled editorial analysis. No model, benchmark or application AI service was executed. These selected versions are not represented as the newest available models. Source checking is distinct from owner approval and future launch readiness.

## Repeatable local import

The importer reads only the named starter bundle and the existing private local database connection file. It connects to loopback PostgreSQL/discovery_local as localdev. It does not print credentials, fetch sources or call external services. The command forces ingestion, AI, email, campaigns, signup, publication, indexing and policy controls off in its own process. The existing safe development launcher also keeps those application integrations disabled; no environment file or running server configuration was changed.

Use pnpm content:local for a transaction that rolls back by default. Use pnpm content:local --apply to insert missing records. Review new or changed bundles separately; this command is intentionally specific to the current starter bundle.

The import is append-only and atomic. Existing conflicting, edited, reviewed, archived or demo records cause refusal rather than overwrite. An identical rerun creates nothing. Before commit, assertions check that every pre-existing row remains unchanged and unrelated tables are identical. No schema migration or application dependency was added.

## Verification

The dry run validated four profiles, two releases and four prices and rolled back. The explicit apply inserted all ten items. A second apply inserted zero records, confirming idempotence. Assertions confirmed existing rows and private tables unchanged, including subscriber/preference, suppression, campaign, outbox and captured-email state. TypeScript passed. The existing reader regression passed 19 page checks. A further 13 read-only HTTP checks plus read-only SQL verified all ten saved drafts, exact pricing units/amounts/source URLs, unpublished states, 404s for new public detail URLs, exclusion from public listings/comparison choices and absence of a signup email form. See [the saved results](audit-evidence/official-content-results.json) and [reusable check](audit-evidence/official-content-check.mjs). Browser interactions were not tested. No production build rerun is needed for this data/CLI-only addition; the previously tested application sources are unchanged.

External official-source retrieval was explicitly authorized for this task. Automatic source fetching remains disabled, as do AI calls, real email, signup and publication. No deployment, purchase or email was performed.
