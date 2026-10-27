# Protected local review

October 19, 2026. Prepared for private friend review later; no deployment or publication is authorized or performed.

## Start and verify

From /Users/pavan/Documents/ChatGPT/savan-ai-intelligence, use the installed Node runtime and pnpm. Do not install services or change the existing owner's local environment.

Build a fresh local production artifact with all services disabled:

```sh
REVIEW_MODE=false LOCAL_DEMO_MODE=false LEARN_PREVIEW_ENABLED=false SIGNUP_ENABLED=false PUBLICATION_ENABLED=false INGEST_ENABLED=false LLM_ENABLED=false EMAIL_ENABLED=false CAMPAIGNS_ENABLED=false PUBLIC_INDEXING_ENABLED=false POLICIES_APPROVED=false EMAIL_TRANSPORT=capture RESEND_API_KEY= RESEND_WEBHOOK_SECRET= LLM_API_KEY= DATABASE_URL= NEXT_TELEMETRY_DISABLED=1 pnpm build
pnpm verify:review
pnpm review:local
```

The review launcher uses http://127.0.0.1:3001 by default. REVIEW_APP_PORT may choose another free port, except 3000. It creates a fresh temporary database and random review password, and prints the path of a private access.json file (permissions 0600). Open that file locally to obtain the username/password; never put them in a URL or commit/share the file. The existing owner app and database on port 3000 are not copied, reset or modified.

Open the review URL in a Chrome Guest window and enter the review credentials when prompted. Review /, /products, /compare, /pricing, /releases, /learn, /learn/paths and /search?q=MCP&scope=preview. Check that the PRIVATE REVIEW notice is visible. Close the Guest window to discard its browser credentials. Native browser authentication, mobile rendering and keyboard acceptance still need manual testing.

Keep the launcher running while reviewing. Ctrl-C shuts down this review instance and removes its temporary data and access file; a new run generates new credentials and fixtures. Access is shared read-only reviewer access, without an admin account. This loopback URL cannot be used by friends on another device.

## Scope and safeguards

Includes clearly labeled fictional releases, products and pricing, existing static real catalog profiles, and unreviewed local Learn drafts. It excludes non-demo database content and product overrides. The seeded subscriber/campaign fixtures remain inaccessible: the runtime database role can select only reader tables and has no subscriber, captured email or admin table access. It cannot write, even after attempting to disable its read-only transaction default.

The gate protects pages, RSC/prefetch requests and static assets. Missing/wrong credentials return 401; incomplete or unsafe review configuration returns 503. Unexpected hosts are rejected. Only allowlisted reader GET/HEAD requests are accepted; admin, APIs, newsletter/preferences and affiliate redirects are blocked. Mutations and server actions are blocked. HTML responses use private/no-store; responses carry noindex/nofollow/noarchive and no-referrer. Robots disallows all and the sitemap is empty. Static asset cache behavior still requires hosted-edge review before any deployment.

Signup, publication, ingestion, AI, email, campaigns and indexing are forced off. Provider secrets are cleared. Local capture is configured but sending/capture services are disabled in review mode. A local launcher fetch guard rejects non-loopback HTTP. Runtime policy accepts only an isolated loopback PostgreSQL database and restricted review_reader role; a remote database is currently unsupported.

## Verification

The local production build passed. Thirteen focused tests passed without failures/skips. The protected production-server harness passed 51 HTTP checks, including incorrect/missing authentication, assets, spoofed hosts, Learn/aliases, blocked private routes and actions, robots/sitemap, and missing-secret failure. Non-demo synthetic canaries were excluded. All fixture tables were unchanged. Separate SQL assertions verified private-table denial and write denial with the transaction default both on and off.

These are local HTTP, source and database assertions, not a hosted security audit or browser acceptance. The first harness attempts exposed a fixture foreign-key mistake and a fetch Host-header rewriting issue; both test harness issues were corrected before the successful run.

The complete strict compatibility run also passed: 41 tests without failures/skips, standard and demo HTTP workflows, signup-disabled checks and encrypted backup/restore of 67 records across 26 tables. All testing used disposable data; the owner workspace was not reseeded or reset. TypeScript and repository formatting passed.

## Before sharing outside this machine

An explicit later deployment decision is required. Choose a host, budget and access owner; validate trusted HTTPS and canonical host forwarding, authentication on every request including assets/RSC, cache separation, rate limiting, password rotation/revocation, secret management and logs. Use disposable reader-only fixtures and preserve disabled-service controls. Validate the deployed boundary and manual browser/mobile/keyboard behavior before inviting anyone. No hosting account or external service has been configured here.

## Adding real content now

Real draft content can be added in the original admin workspace using source material supplied by the owner. External source checking requires separate authorization under the current no-fetch instruction. Keep source URLs, source date/review date and evidence gaps; do not invent prices, model versions or benchmark results. Drafting does not authorize publication, signup, email or AI calls.

The protected fixture review intentionally does not copy the owner's database or automatically include real database drafts. A later reviewed export should explicitly select safe content; never copy subscriber records, captured email, credentials or admin state into a hosted review database.
