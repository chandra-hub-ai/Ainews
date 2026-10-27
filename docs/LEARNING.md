# Local learning preview and comparison selection

October 19, 2026. This is an original local draft library, not published or source-verified educational material. All 42 glossary entries and 7 scenario guides need editorial and primary-source review. No external assessment or performance measurement is recorded. No provider, report or protocol specification was fetched.

## Protected review exception

The explicitly enabled [protected review mode](PROTECTED_REVIEW.md) also permits Learn in a password-protected production server with an isolated loopback, read-only fixture database and all services disabled. Ordinary public production mode still hides these drafts. This exception supersedes absolute production-visibility statements below; it does not approve the drafts or authorize deployment.

## Open locally

Use the existing safe launcher (pnpm dev:local) in /Users/pavan/Documents/ChatGPT/savan-ai-intelligence. Dependencies are already installed; no service, credential or account is needed for this preview.

- [Learn](http://127.0.0.1:3000/learn): choose a reading path or a learning area.
- [Learning Paths](http://127.0.0.1:3000/learn/paths): choose an ordered reading sequence.
- [Glossary](http://127.0.0.1:3000/learn/glossary): search terms, acronyms and aliases using a native GET form. The full term index and expanded examples use native details/summary controls.
- [MCP alias example](http://127.0.0.1:3000/learn/glossary/MCP): redirects to the single canonical glossary anchor, not a duplicate definition page.
- [Evidence framework](http://127.0.0.1:3000/learn/evaluate): source categories, missing assessments and structured evaluation requirements.
- [Shared tool taxonomy](http://127.0.0.1:3000/learn/taxonomy): ten capability categories, questions and links into the existing catalog. No profile is invented to fill an empty category.
- [Coverage inventory](http://127.0.0.1:3000/learn/inventory): draft completeness and pending review for every concept.
- [Compare picker](http://127.0.0.1:3000/compare): select two profiles grouped by provider, optionally filter by provider, submit and share the resulting URL.

The safe local primary navigation is Latest, Models & Tools, Compare, Pricing and Learn; Search and Topics are secondary utilities. Learn is withheld outside safe loopback preview. Its secondary navigation is Start Here, Learning Paths, Glossary, Building with AI, Operating and Evaluating AI, and Tooling and Evidence. Existing reader URLs remain available. All Learn pages return 404 outside the preview; public navigation and public sitemap candidates do not include the drafts.

## Draft visibility boundary

The guard requires the existing explicit LOCAL_DEMO_MODE=true setting, a loopback APP_URL, non-production NODE_ENV and disabled ingestion, AI, real email, campaigns, indexing and publication. Setting the optional LEARN_PREVIEW_ENABLED=false can additionally hide the preview; setting it true cannot override the other guards. The safe launcher already supplies the required local-only environment. No integration flag is turned on for Learn. All Learn pages have explicit noindex/nofollow metadata and runtime guards, including alias redirects; the layout is dynamic. No new structured data asserts that these drafts are verified content.

New content lives in versionable source JSON, with no migration, database writes, subscriber changes or backup schema changes. There is no publish action, benchmark runner, model call, progress tracking, new cookie or user account requirement. Reading position is represented by the path query parameter; it never means a completed lesson or stored progress.

## Learning paths

- **Understand AI fundamentals**: Understand an LLM before relying on its answer → Choose a tool by its task and evidence
- **Choose and evaluate AI tools**: Choose a tool by its task and evidence → Operate AI with observable quality and bounded cost
- **Build an AI-assisted application**: Understand an LLM before relying on its answer → Separate prompts, context and orchestration → Understand MCP as an integration boundary → Fit AI-assisted work into your development lifecycle
- **Build and evaluate an agent**: Understand MCP as an integration boundary → Design an agent that knows when to stop → Choose a tool by its task and evidence
- **Operate AI reliably and control costs**: Operate AI with observable quality and bounded cost → Fit AI-assisted work into your development lifecycle

Each guide includes audience/prerequisites, learning outcomes, a realistic scenario, ordered steps, a conceptual worked example, tradeoffs, next actions, glossary links, existing related content and an explicit pending-source-review section. Examples are explanations, not executed results. The cost worksheet uses symbols rather than provider prices or invented usage measurements.

## Requested concept inventory

Complete draft means all template fields are supplied; it does not mean editorial review or source verification passed. The canonical glossary is one collection with stable anchors. Acronyms and aliases redirect to those anchors. Ambiguous terms state their chosen interpretation; Foundational AI is not silently equated to foundation model, and ADLC, loop engineering and harness engineering are not asserted as universal standards.

| Canonical concept               | Acronyms and aliases                 | Contextual guide                                     | Status                                      |
| ------------------------------- | ------------------------------------ | ---------------------------------------------------- | ------------------------------------------- |
| AI literacy                     | None recorded                        | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Artificial intelligence         | AI                                   | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Machine learning                | ML                                   | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Generative AI                   | GenAI, Gen AI                        | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Foundation model                | foundation models                    | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Foundational AI                 | None recorded                        | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Large language model            | LLM, LLMs, large language models     | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Multimodal model                | multimodal models                    | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Training                        | None recorded                        | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Inference                       | None recorded                        | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Model limitations               | limitations                          | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Hallucination                   | hallucinations                       | Understand an LLM before relying on its answer       | Complete local draft; source review pending |
| Agentic AI                      | None recorded                        | Design an agent that knows when to stop              | Complete local draft; source review pending |
| AI agent                        | agent, agents, AI agents             | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Workflow                        | workflows                            | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Model Context Protocol          | MCP                                  | Understand MCP as an integration boundary            | Complete local draft; source review pending |
| Prompt engineering              | prompting                            | Separate prompts, context and orchestration          | Complete local draft; source review pending |
| Context engineering             | context management                   | Separate prompts, context and orchestration          | Complete local draft; source review pending |
| Agent execution loop            | agent loop, execution loop           | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Loop engineering                | None recorded                        | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Harness engineering             | agent harness                        | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Tool use                        | function calling                     | Understand MCP as an integration boundary            | Complete local draft; source review pending |
| Orchestration                   | agent orchestration                  | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Memory                          | agent memory                         | Separate prompts, context and orchestration          | Complete local draft; source review pending |
| Retrieval-augmented generation  | RAG                                  | Separate prompts, context and orchestration          | Complete local draft; source review pending |
| AI observability                | observability                        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Tracing                         | trace, traces                        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Evaluations                     | eval, evals, evaluation              | Choose a tool by its task and evidence               | Complete local draft; source review pending |
| Benchmarks                      | benchmark, benchmarking              | Choose a tool by its task and evidence               | Complete local draft; source review pending |
| Monitoring                      | None recorded                        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Quality                         | None recorded                        | Choose a tool by its task and evidence               | Complete local draft; source review pending |
| Safety                          | None recorded                        | Design an agent that knows when to stop              | Complete local draft; source review pending |
| Latency                         | None recorded                        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Reliability                     | None recorded                        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Failure analysis                | error analysis                       | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Token management                | tokens, token usage                  | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| Context window                  | context limit, context limits        | Separate prompts, context and orchestration          | Complete local draft; source review pending |
| AI cost management              | cost management, cost control        | Operate AI with observable quality and bounded cost  | Complete local draft; source review pending |
| AIOps                           | AI operations for IT                 | Fit AI-assisted work into your development lifecycle | Complete local draft; source review pending |
| LLMOps                          | large language model operations      | Fit AI-assisted work into your development lifecycle | Complete local draft; source review pending |
| Software Development Life Cycle | SDLC, software development lifecycle | Fit AI-assisted work into your development lifecycle | Complete local draft; source review pending |
| AI development lifecycle        | ADLC, AI development life cycle      | Fit AI-assisted work into your development lifecycle | Complete local draft; source review pending |

## Shared taxonomy and evidence model

The shared tool-taxonomy module is consumed by existing tool cards/Tools, Compare and Learn. Categories cover models/inference, coding assistants, agent frameworks, retrieval/data, MCP/tool integration, evaluation/benchmarking, observability/tracing, safety/security, deployment/operations and tokens/cost. Existing AI Coding Tools and AI Security topic records supply classifications where justified; other profiles are left unclassified rather than inferred from unrelated capabilities.

Evidence types are vendor documentation, independent reproducible benchmarks, analyst research, news reporting and Savan-run evaluations. Gartner, Forrester and Reuters are retained only as owner-requested research leads. No actual report, placement, score, endorsement, access, logo or reuse permission is claimed. Their names are not evidence records and do not determine an assessment’s type.

The assessment schema requires title, publisher, author if known, publication date, public HTTPS URL, access restrictions/notes, methodology where available, supported claims, usage decision and review accountability. Evaluation records capture task/dataset/version/digest, tool/model versions, evaluation date, configuration/environment, quality metric/method/unit/direction, latency boundary/statistic, throughput/load, cost/currency/basis/evidence, token/tokenizer information, run count/variability, evaluator/conflicts, limitations and reproducibility artifacts. No numerical performance records or placeholders are inserted.

The comparison guard rejects incomplete/unreviewed records, unsupported or inaccessible measured evidence, different origins, different task/dataset/protocol/metrics/controlled conditions, insufficient repeated runs and differing run counts. External-reported results stay separate from Savan measurements. A metadata match is necessary, not proof that a protocol represents a reader’s task. There is no universal combined score. No measured comparison is displayed with the current empty assessment/evaluation collections.

## Compare selection behavior

The provider filter and two profile selectors use native GET forms; left/right/provider are shareable URL parameters. Options come only from the existing available catalog, grouped by provider. Removed/unreviewed choices, unknown providers and duplicate selections produce useful states instead of stale columns or fabricated data. A one-profile provider cannot supply a two-profile comparison; choose All providers for cross-provider choices. Synthetic profiles/sources remain labeled and linked only to local fictional references.

The present catalog has tool profiles, not separately reviewed standalone model-version profiles. The picker does not invent model options, treat a coding assistant as a specific underlying model version, or compare entire providers by an unsupported score. Real model-only comparison remains dependent on reviewed model profiles and appropriate evidence.

## Review scenarios and remaining acceptance

1. Begin at Learn, choose fundamentals and open the model guide. Check that unknown facts and model limitations are understandable.
2. Search MCP, LLM and RAG; open aliases and related terms. Try an unknown term and clear the search.
3. Follow the agent path. Check the previous/next steps and final review link; no completion is stored.
4. Use the context and agent guides to distinguish prompts, selected evidence, tool permissions and orchestration.
5. Open the operations guide and evidence framework; distinguish quality, latency, reliability, tokens and cost basis without assuming measured results.
6. Follow an existing tool link from taxonomy, then select two profiles on Compare. Reverse the pair, share the URL, reset the provider, and try duplicate/unavailable choices.
7. At 320/375/768px and 200% zoom, check wrapping and focus. Use Tab/Shift-Tab/Enter on forms and details, then arrows on table regions.

No browser-control tool is available and no restriction was bypassed. Interactive mobile, keyboard, screen-reader, hydration and visual acceptance remain manual. Source/HTTP checks do not establish those outcomes. Primary references, protocol/version review, evidence rights, technical/editorial review and any later production publication decision remain pending. Existing production identity, policy, hosting and operations gates are unchanged.

## Reader discovery integration

Use /learn/paths for the ordered-path index. Secondary Learn navigation includes Learning Paths; guides link to tools, comparisons and recent developments. /search?q=MCP&scope=preview searches aliases in explicitly separate, labeled local drafts. Default /search uses published reading only; outside safe loopback preview the draft scope is unavailable and no learning content is returned. /products?q=terminal filters existing tool workflows. See MVP_REVIEW.md for the connected journey and browser acceptance still outstanding.
