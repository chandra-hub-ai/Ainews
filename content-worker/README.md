# Offline content production

This is an independent command-line module in the existing repository. It does not start Next.js, listen on a port, collect sources, contact providers or publish. Website requests never invoke this worker. The web app and worker import the same schema and editorial import functions from `src/lib/offline`; the database remains the authoritative editorial store. Files are transport artifacts, not another CMS.

## Local commands

Run from the repository root with the existing dependencies installed. No provider credentials are needed. These commands are offline by default; the command wrapper refuses non-loopback HTTP. Validation, dry runs and preparation need neither a database nor a web server.

```sh
pnpm content-worker validate content-worker/fixtures/permitted-synthetic.json
pnpm content-worker dry-run content-worker/fixtures/permitted-synthetic.json
pnpm content-worker prepare content-worker/fixtures/permitted-synthetic.json
```

`prepare` prints the output path and hash. Inspect that JSON before importing. `dry-run` validates/normalizes and reports gaps and priority factors without writing a bundle or changing editorial storage; it does persist its operational run record. The fixture is explicitly fictional, uses example.invalid, and never represents real news.

To adapt the already retained official starter and locally authored Learn material, without revisiting any linked source:

```sh
pnpm content:starter
pnpm content-worker validate .local/content-worker/retained-starter-v1.json
pnpm content-worker prepare .local/content-worker/retained-starter-v1.json
```

This produces 66 genuine **drafts**, distinct from synthetic fixtures. Original observation/publication dates remain unchanged. Claims are unverified and rights/content gaps remain open. This does not discover current news or freshly verify URLs.

The following commands explicitly connect to the existing local database; the web server can remain stopped. The database must already be running and migrated. `--local-owner` reads the existing private `.local/config.json` locally and uses port 55439 (override with CONTENT_WORKER_DB_PORT). It does not start any server or change web configuration. Alternatively provide CONTENT_WORKER_DATABASE_URL privately: only loopback databases discovery_local, discovery_product_test or discovery_offline_test are accepted. Never commit connection strings.

```sh
pnpm content-worker import-preview PATH_FROM_PREPARE --local-owner
# Inspect every diff, relationship, conflict, gap and released pointer.
pnpm content-worker apply-drafts DRY_RUN_ID --local-owner
# Explicit recovery, only if no later candidate edit or release intervened:
pnpm content-worker rollback-drafts DRY_RUN_ID --local-owner
```

`import-preview` persists an actor-bound inspection record, but no draft revision. `apply-drafts` atomically applies that inspected payload to private candidates only. State drift, slug/revision collisions and missing relationships refuse the entire batch. Same applied ID is a no-op; an unchanged new preview creates no duplicate revisions. Changed candidates must declare `previous_revision` equal to the current candidate ID and use a new revision ID. Evidence inputs support optional previous_revision; already normalized editorial bundles use the shared explicit revision fields. A conflicted update requires a new inspected preview, never a silent overwrite. Rollback restores candidate pointers and retains immutable revision/audit history.

Sign in with the existing editor account and authenticator at `/admin`, then open `/admin/offline` and `/admin/preview/home`. Owner preview requires authenticated editor access in the page and underlying read functions. It is not enabled by a URL parameter, localhost status or a synthetic fixture flag. Preview navigation covers tools/models, side-by-side comparison, Learn, full-corpus search and readable drafts. Public `/library/...` and public search cannot read candidate pointers. Approval and permission review are separate from release; publication remains disabled.

## Input contract and limits

`schema.ts` accepts local evidence records: schema_version, synthetic, sources and candidates. The checked-in fixture gives an exact minimal example. Supply publisher, safe source URL, publication/observation dates or explicit null, attribution, limitations, usage permission and retained text. Candidate material must be locally authored and include stable key, type, title, summary, body, topics, aliases, relationships and claim/source/quotation mappings. The worker also accepts existing schema-version-1 editorial bundles directly.

Restricted source text is refused. Unknown-permission source excerpts are omitted from generated bundles and flagged. Missing quotes, unsupported claims, unverified dates/claims and unresolved rights remain visible human-review gaps. Source existence, quotation consistency and schema validity **do not establish factual accuracy**. No claim becomes verified automatically. No remote media, scripts or HTML embeds execute in draft rendering.

Limits: input 2 MB; output 4 MB; evidence input 50 sources/200 candidates; normalized bundle 500 documents; three attempts per command/input hash. Priority reports explicit relevance, significance, source-quality, source-publication freshness and duplication factors. These are editorial heuristics, not audience demand, measured quality or verified facts.

## Run records and recovery

`.local/content-worker/runs` stores input hashes, command, stages, attempts/history, outcome, redacted error codes, priorities, output location and output hash. Bundles are hash-addressed in `.local/content-worker/bundles`. Local files use private permissions. Completed reruns verify the stored output hash before reuse. Failed input requires inspection and `--retry`; three attempts exhaust its retry budget. Corrected input produces a new hash/run. Exclusive command locks serialize each command within its run directory, including identical inputs supplied under different paths; a stale lock can be recovered with --retry only after its recorded process has exited. Do not remove a live lock.

```sh
pnpm content-worker prepare LOCAL_INPUT --retry
CONTENT_WORKER_STOP=true pnpm content-worker prepare LOCAL_INPUT
pnpm verify:offline
```

The emergency stop refuses processing and import/apply commands. Import/apply outcomes and payloads are persisted in offline_imports and audit in the same database; there is no separate worker editorial state. Filesystem run records are operational metadata only. Backup coverage includes the import/revision/index tables. Existing released article/product/price snapshots remain stable when candidates change.

## Version control

Keep only small, licensed/permission-reviewed, non-personal editorial inputs/bundles in a reviewed content directory. The checked-in synthetic input is original and permitted. Existing retained official excerpts retain their attribution and limitations; their presence does not grant additional reuse rights. `.local`, worker runs/output/archives/private directories, credentials, personal data, restricted archives and bulk captures are ignored. Review diffs before adding any genuine input. Secret-pattern checks are limited defense, not a personal-data or rights classifier.

## Disabled extension points

`extensions.ts` defines collection, optional AI drafting and scheduling boundaries; each currently refuses execution. Reuse the existing source adapters and job infrastructure only after explicit authorization. No provider SDK or second scheduling system is added. This deterministic file job uses its own bounded local run records; it does not enqueue the app's email/job runner.

Before future activation: approve source licenses and permitted destinations; approve provider/model and data handling; cap source count, bytes, tokens and per-run/concurrent work; enforce retry/backoff and daily/per-run currency budgets **before** calls; record estimated/actual spend and stop on unknown cost or quota; provide an independently checked emergency stop and tested cancellation; make scheduling explicitly opt-in with accountable operator, cadence, overlap locks and retention. Test failure recovery with fake transports before authorization. Current spending budget is zero, schedules off, collection/AI/embedding disabled. Future generation must still enter private review and cannot auto-release.

### Owner preview review checks

Draft detail shows claim/source mappings, unverified status, evidence gaps and the last saved editorial review. The review form reopens with saved permission/rationale and refreshes after saving. A nonblank trimmed rationale is required; review and before/after audit history commit together. Missing detail slugs return 404, and detail pages do not paginate away from their draft. `pnpm verify:offline` includes persistence, all permission choices, invalid inputs, CSRF, sign-out revocation, unchanged claim/evidence payloads and publication-blocking checks. This does not replace manual browser acceptance.
