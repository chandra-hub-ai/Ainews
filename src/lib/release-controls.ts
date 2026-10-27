import { reviewRequested } from "./review-policy";
// Independent, fail-closed controls; evaluated per operation, never at import time.
export function signupEnabled() {
  return !reviewRequested() && process.env.SIGNUP_ENABLED === "true";
}
export function publicationEnabled() {
  return !reviewRequested() && process.env.PUBLICATION_ENABLED === "true";
}
export function requireSignupEnabled() {
  if (!signupEnabled()) throw new Error("Signup collection is disabled");
}
export function requirePublicationEnabled() {
  if (!publicationEnabled()) throw new Error("Publication is disabled");
}
