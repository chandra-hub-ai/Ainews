import { productPreviewAllowed } from "../decisions/engine";
import { demoAllowed } from "../demo";

// Draft reading only: never a production feature or an editorial publish action.
// The existing explicit loopback demo switch enables preview discovery; false
// can additionally disable it. No new integration flag is enabled by this gate.
export function learningPreviewAllowed(env: NodeJS.ProcessEnv = process.env) {
  return (
    (demoAllowed(env) || (env === process.env && productPreviewAllowed())) &&
    env.LEARN_PREVIEW_ENABLED !== "false" &&
    [
      "INGEST_ENABLED",
      "LLM_ENABLED",
      "EMAIL_ENABLED",
      "CAMPAIGNS_ENABLED",
      "PUBLIC_INDEXING_ENABLED",
      "PUBLICATION_ENABLED",
    ].every((key) => env[key] !== "true")
  );
}
