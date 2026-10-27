import type { DecisionInput } from "./schema";
export function selectDecisionCandidates(
  input: DecisionInput,
  candidates: string[],
): DecisionInput {
  return {
    ...input,
    candidates,
    costs: input.costs.filter((c) => candidates.includes(c.candidate)),
  };
}
