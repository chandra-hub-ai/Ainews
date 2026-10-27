export const topics = [
  "AI News",
  "AI Coding Tools",
  "AI Models",
  "AI Security",
  "AI Infrastructure",
  "AI Automation",
  "AI Business Tools",
];
export const topicSlug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
export const products = [
  {
    slug: "claude-code",
    name: "Claude Code",
    vendor: "Anthropic",
    symbol: "✳",
    category: "AI Coding Tools",
    url: "https://claude.com/product/claude-code",
    pricing: "Check current vendor plans and usage limits",
    capabilities:
      "Agentic coding from a terminal or supported editor; repository exploration and code changes.",
    limitations:
      "Review generated changes and command permissions. Usage depends on the selected plan.",
    fit: "Teams evaluating terminal-centered coding workflows.",
    checked: "2026-10-19",
  },
  {
    slug: "github-copilot",
    name: "GitHub Copilot",
    vendor: "GitHub",
    symbol: "⌘",
    category: "AI Coding Tools",
    url: "https://github.com/features/copilot",
    pricing: "Check current vendor plans and premium request allowances",
    capabilities:
      "AI assistance integrated into GitHub and supported development environments.",
    limitations:
      "Feature availability and usage allowances vary by plan. Review repository access and data settings.",
    fit: "Teams centered on GitHub and editor workflows.",
    checked: "2026-10-19",
  },
];
export const guides = [
  {
    slug: "choose-a-coding-assistant",
    category: "AI Coding Tools",
    title: "Choose the workflow before you choose the coding assistant.",
    description:
      "A practical evaluation framework for teams comparing editor assistance and terminal agents.",
    body: "Start with a representative repository and three tasks: a small bug fix, a cross-file change, and a test failure. Record time to a reviewed change, required corrections, and total billed usage. Use the same acceptance criteria for each tool. Evaluate permission boundaries, repository access, secret exposure, and retention terms before enabling organization-wide access. These are evaluation criteria, not measured benchmark results.",
  },
  {
    slug: "read-ai-pricing",
    category: "AI Business Tools",
    title: "The price on the plan is only the beginning.",
    description:
      "Build a cost model around usage limits, integrations, and the time spent reviewing output.",
    body: "Estimate monthly spend using the number of active seats, expected requests, overage rules, and integration costs. Separate subscription fees from metered usage. Run a capped pilot and compare invoices with your estimate. Verify the vendor pricing page and contract terms before purchase; this guide makes no current numerical pricing claims.",
  },
];
