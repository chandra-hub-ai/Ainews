import { reviewRequested } from "../review-policy";
export const TERMS_VERSION = "contributor-draft-v1";
export function contributorFixtures() {
  try {
    const u = new URL(process.env.DATABASE_URL || "");
    return (
      process.env.CONTRIBUTOR_LOCAL_FIXTURES === "true" &&
      process.env.NODE_ENV !== "production" &&
      ["127.0.0.1", "localhost"].includes(u.hostname) &&
      ["/discovery_test", "/discovery_contributor_test"].includes(u.pathname)
    );
  } catch {
    return false;
  }
}
export function contributorAccessEnabled() {
  return (
    !reviewRequested() &&
    process.env.CONTRIBUTOR_ACCESS_ENABLED === "true" &&
    (process.env.CONTRIBUTOR_TERMS_APPROVED === "true" || contributorFixtures())
  );
}
export function contributorSubmissionsEnabled() {
  return (
    contributorAccessEnabled() &&
    process.env.CONTRIBUTOR_SUBMISSIONS_ENABLED === "true"
  );
}
export function requireContributorAccess() {
  if (!contributorAccessEnabled()) throw Error("Contributor access is closed.");
}
export function requireContributorSubmissions() {
  if (!contributorSubmissionsEnabled())
    throw Error("Submission collection is closed.");
}
