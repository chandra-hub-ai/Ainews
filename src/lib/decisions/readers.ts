import { reviewRequested } from "../review-policy";
import { randomUUID } from "node:crypto";
import { db } from "../db";
import { hash, token, limit } from "../security";
import { passwordHash, passwordValid } from "../auth";
import { productPreviewAllowed } from "./engine";
export function readerAccessEnabled() {
  return (
    !reviewRequested() &&
    process.env.READERS_ENABLED === "true" &&
    (process.env.READER_POLICIES_APPROVED === "true" || productPreviewAllowed())
  );
}
export type Reader = {
  id: string;
  username: string;
  plan: "free" | "projects_preview";
  is_demo: boolean;
};
export async function createFixtureReader(
  username: string,
  password: string,
  plan: Reader["plan"],
) {
  if (!productPreviewAllowed() || !/^reader-[a-z-]{2,40}$/.test(username))
    throw Error("Only synthetic disposable readers can be provisioned");
  const id = randomUUID();
  await db().query(
    "INSERT INTO reader_accounts(id,username,password_hash,plan,is_demo) VALUES($1,$2,$3,$4,true)",
    [id, username, passwordHash(password), plan],
  );
  return id;
}
export async function readerLogin(username: string, password: string) {
  if (!readerAccessEnabled()) throw Error("Reader access is closed");
  await limit("reader-login-global", 100);
  await limit("reader-login:" + hash(username), 10);
  const r = (
    await db().query("SELECT * FROM reader_accounts WHERE username=$1", [
      username,
    ])
  ).rows[0];
  if (!r || r.disabled || !passwordValid(password, r.password_hash))
    throw Error("Invalid reader credentials");
  const raw = token();
  await db().query(
    "INSERT INTO reader_sessions(digest,reader_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",
    [hash(raw), r.id],
  );
  return raw;
}
export async function readerSession(raw: string): Promise<Reader> {
  if (!readerAccessEnabled() || !raw || raw.length > 128)
    throw Error("Reader sign-in required");
  const r = (
    await db().query(
      "SELECT a.id,a.username,a.plan,a.is_demo FROM reader_accounts a JOIN reader_sessions s ON s.reader_id=a.id WHERE s.digest=$1 AND s.expires_at>now() AND a.disabled=false",
      [hash(raw)],
    )
  ).rows[0];
  if (!r) throw Error("Reader sign-in required");
  return r;
}
export function requireProjectEntitlement(reader: Reader) {
  if (reader.plan !== "projects_preview")
    throw Error(
      "Private project persistence requires the projects preview entitlement. Anonymous exploration and export remain free.",
    );
}
export function checkout() {
  throw Error("Checkout and payment-provider calls are disabled");
}
