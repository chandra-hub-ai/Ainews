import type { Product } from "./products";
// Shared classification, not a second directory or a claim of product quality.
export const toolTaxonomy = [
  {
    id: "models-inference",
    label: "Models and inference platforms",
    question:
      "What inputs, output behavior, deployment choices and usage limits are supported?",
  },
  {
    id: "coding-assistants",
    label: "Coding assistants",
    question:
      "Which repository/editor workflows and permission boundaries fit the task?",
  },
  {
    id: "agent-frameworks",
    label: "Agent frameworks and orchestration",
    question:
      "How are state, tool permissions, budgets and termination controlled?",
  },
  {
    id: "retrieval-data",
    label: "Retrieval and data infrastructure",
    question: "How are access, relevance, provenance and freshness preserved?",
  },
  {
    id: "tool-integration",
    label: "Tool integration and MCP-related tooling",
    question:
      "Which actual protocol/version and capability boundaries are implemented?",
  },
  {
    id: "evaluations",
    label: "Evaluation and benchmarking",
    question:
      "Can the task, dataset, rubric and method be inspected and reproduced?",
  },
  {
    id: "observability",
    label: "Observability and tracing",
    question:
      "Which failure stages can be diagnosed without retaining unnecessary sensitive data?",
  },
  {
    id: "safety-security",
    label: "Safety and security",
    question: "What threat model and enforceable controls have been evaluated?",
  },
  {
    id: "deployment-operations",
    label: "Deployment and operational tooling",
    question:
      "How are rollout, rollback, recovery and incident ownership handled?",
  },
  {
    id: "tokens-cost",
    label: "Token usage and cost management",
    question:
      "Which billing units, budgets, retries and attribution rules are included?",
  },
] as const;
export function toolCategoryIds(product: Product): string[] {
  // Only classify where the existing record supplies a suitable category.
  if (product.category === "AI Coding Tools") return ["coding-assistants"];
  if (product.category === "AI Security") return ["safety-security"];
  return [];
}
