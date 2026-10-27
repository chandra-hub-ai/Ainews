import { reviewRequested } from "./review-policy";
import {
  createHash,
  createHmac,
  timingSafeEqual,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function secret(name: string) {
  const s = process.env[name];
  if (!s || s.length < 32)
    throw new Error(`${name} needs at least 32 characters`);
  return s;
}
export const token = () => randomBytes(32).toString("hex");
export const emailHash = (email: string) =>
  createHmac("sha256", secret("TOKEN_SECRET")).update(email).digest("hex");
export async function admin() {
  if (reviewRequested()) throw new Error("Admin unavailable in review mode");
  const value = (await cookies()).get("admin")?.value;
  if (!value) throw new Error("Unauthorized");
  const { session } = await import("./auth");
  return session(value);
}
export async function boundedText(
  req: Pick<Request, "headers" | "body">,
  max = 16384,
) {
  if (Number(req.headers.get("content-length")) > max)
    throw new Error("Request too large");
  if (!req.body) return "";
  const reader = req.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Error("Request too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function formBody(req: Request, max = 65536) {
  const text = await boundedText(req, max);
  if (
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    throw new Error("Unsupported form encoding");
  return new URLSearchParams(text);
}
export function origin(req: Request) {
  if (reviewRequested()) throw new Error("Review mode is read-only");
  if (
    req.headers.get("origin") !==
    new URL(process.env.APP_URL || "http://localhost:3000").origin
  )
    throw new Error("Invalid origin");
}
export async function limit(key: string, max = 10) {
  const r = await db().query(
    `INSERT INTO rate_limits(key,count,reset_at) VALUES($1,1,now()+interval '1 hour') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN rate_limits.reset_at<now() THEN 1 ELSE rate_limits.count+1 END, reset_at=CASE WHEN rate_limits.reset_at<now() THEN now()+interval '1 hour' ELSE rate_limits.reset_at END RETURNING count`,
    [key],
  );
  if (r.rows[0].count > max) throw new Error("Rate limit exceeded");
}
export function publicUrl(value: string) {
  const u = new URL(value);
  if (u.protocol !== "https:" || u.username || u.password || u.port)
    throw new Error("HTTPS public URL required");
  if (
    !/^[a-z0-9.-]+$/i.test(u.hostname) ||
    !u.hostname.includes(".") ||
    /^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(u.hostname)
  )
    throw new Error("Invalid public URL");
  return u;
}
