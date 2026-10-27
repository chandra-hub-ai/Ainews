import { reviewRequested, reviewReady } from "./review-policy";
import { db, configured } from "./db";
export function demoAllowed(env: NodeJS.ProcessEnv = process.env) {
  if (reviewRequested(env)) return reviewReady(env);
  try {
    return (
      env.LOCAL_DEMO_MODE === "true" &&
      env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(new URL(env.APP_URL || "").hostname)
    );
  } catch {
    return false;
  }
}
export async function demoInstalled() {
  return (
    configured() &&
    demoAllowed() &&
    Boolean(
      (
        await db().query(
          "SELECT 1 FROM demo_datasets WHERE name='local-review-v1'",
        )
      ).rowCount,
    )
  );
}
