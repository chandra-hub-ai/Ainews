// Review mode is a separate read-only environment, never a public-launch flag.
export const REVIEW_OFF = [
  "SIGNUP_ENABLED",
  "PUBLICATION_ENABLED",
  "INGEST_ENABLED",
  "LLM_ENABLED",
  "EMAIL_ENABLED",
  "CAMPAIGNS_ENABLED",
  "PUBLIC_INDEXING_ENABLED",
  "POLICIES_APPROVED",
  "CONTRIBUTOR_ACCESS_ENABLED",
  "CONTRIBUTOR_SUBMISSIONS_ENABLED",
  "CONTRIBUTOR_TERMS_APPROVED",
  "READERS_ENABLED",
  "READER_POLICIES_APPROVED",
  "ANALYTICS_ENABLED",
  "EXTERNAL_REDIRECTS_ENABLED",
  "PRODUCT_LOCAL_PREVIEW",
  "DATA_LOCAL_PREVIEW",
] as const;
export function reviewRequested(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.REVIEW_MODE !== undefined &&
    env.REVIEW_MODE !== "false" &&
    env.REVIEW_MODE !== ""
  );
}
export function reviewReady(env: NodeJS.ProcessEnv = process.env) {
  try {
    if (
      env.REVIEW_MODE !== "true" ||
      env.REVIEW_DATABASE_ISOLATED !== "true" ||
      env.REVIEW_READ_ONLY_DB !== "true"
    )
      return false;
    if (
      !/^[a-zA-Z0-9._-]{3,64}$/.test(env.REVIEW_USERNAME || "") ||
      !/^[\x21-\x7e]{32,128}$/.test(env.REVIEW_PASSWORD || "")
    )
      return false;
    if (
      REVIEW_OFF.some((key) => env[key] !== "false") ||
      env.EMAIL_TRANSPORT !== "capture"
    )
      return false;
    if (
      ["RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "LLM_API_KEY"].some((key) =>
        Boolean(env[key]),
      )
    )
      return false;
    const app = new URL(env.APP_URL || ""),
      database = new URL(env.DATABASE_URL || "");
    if (
      app.username ||
      app.password ||
      app.search ||
      app.hash ||
      app.pathname !== "/"
    )
      return false;
    if (
      app.protocol !== "https:" &&
      !(
        app.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(app.hostname)
      )
    )
      return false;
    return (
      ["postgres:", "postgresql:"].includes(database.protocol) &&
      ["127.0.0.1", "localhost"].includes(database.hostname) &&
      database.username === "review_reader" &&
      ["/discovery_review", "/discovery_review_test"].includes(
        database.pathname,
      ) &&
      Boolean(database.password)
    );
  } catch {
    return false;
  }
}
export function reviewReaderPath(pathname: string) {
  return (
    pathname === "/" ||
    /^\/(?:search|products|compare|pricing|releases|topics|analysis|learn|policies|research|decide|decisions)(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(
      pathname,
    ) ||
    /^\/demo\/sources\/[a-zA-Z0-9_-]+$/.test(pathname) ||
    pathname.startsWith("/_next/static/") ||
    ["/robots.txt", "/sitemap.xml"].includes(pathname)
  );
}
