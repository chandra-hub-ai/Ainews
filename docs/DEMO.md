# Local demo dataset

Start `pnpm dev:local`, then run `pnpm demo` in another terminal. The seed uses only `.local/config.json` and the launcher-owned loopback `discovery_local` database; caller-supplied database/provider credentials are ignored. It requires local demo mode, capture transport and every external-service flag explicitly false. No provider/LLM/ingestion requests are made.

Included: three fictional products; six releases (three published, one verified, two drafts); seven pricing snapshots (current, stale, unverified and conflicting); eight fictional subscriber records (five active, one pending, one unsubscribed, one suppressed); seven campaigns across draft/approved/queued/cancelled and review-held examples. One campaign preview is pre-captured locally and one pending delivery can be processed through capture. Lifecycle captures contain usable local confirmation/preference links. Every address ends in `@example.invalid`.

Open `/admin/demo` for the subscriber list and suggested exercises. Public samples are at `/releases` and `/pricing/demo-coding-agent`. Fictional source references render offline under `/demo/sources/[slug]`; no external page is fetched. No pricing or release claims are attributed to real vendors.

Rows carry `is_demo` markers. Titles, plans, consent policy and captures are labeled as fictional; a global local-demo notice explains that seeded states and derived cohort counts are not actual customers or consent. No traffic, conversion, revenue, sponsorship or affiliate data is fabricated. Analytics event collection pauses while this local fixture dataset is active.

Live email delivery refuses demo subscribers/outbox/campaigns even if a live provider is later configured. Queueing keeps demo and non-demo recipients separate. Demo content/products/prices and offline source pages are hidden when local demo mode is off or NODE_ENV is production. Demo releases do not emit NewsArticle structured data; local launcher pages are noindex. External generation is refused for demo drafts.

The seed is atomic and idempotent. Rerunning it reports `created:false` and preserves your edits, publications, withdrawals, deletions and captures. Existing non-demo records and accounts are untouched. There is intentionally no destructive reset command. Demo consent rows are fixture state, not evidence that any person opted in.

Review dataset loaded locally on October 19, 2026. Browser automation observation was blocked by the browser URL policy; application/database checks are recorded in the verification report. Refresh the already-open local tab to inspect the examples.
