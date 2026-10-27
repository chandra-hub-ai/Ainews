import { createHash, timingSafeEqual } from "node:crypto";
import { reviewReady } from "./review-policy";
const digest = (value: string) => createHash("sha256").update(value).digest();
export function reviewAuthorized(
  authorization: string | null,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    !reviewReady(env) ||
    !authorization ||
    authorization.length > 2048 ||
    !/^Basic [A-Za-z0-9+/]+={0,2}$/.test(authorization)
  )
    return false;
  const raw = Buffer.from(authorization.slice(6), "base64").toString("utf8");
  return timingSafeEqual(
    digest(raw),
    digest(env.REVIEW_USERNAME + ":" + env.REVIEW_PASSWORD),
  );
}
