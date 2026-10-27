import {
  scryptSync,
  randomBytes,
  createHmac,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { db, transaction } from "./db";
import { secret, equal, hash, token } from "./security";
export function passwordHash(password: string) {
  if (password.length < 16 || password.length > 256)
    throw new Error("Password must be 16–256 characters");
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function passwordValid(password: string, stored: string) {
  if (password.length > 256) return false;
  const [salt, digest] = stored.split(":");
  return (
    Boolean(salt && digest) &&
    equal(scryptSync(password, salt, 64).toString("hex"), digest)
  );
}
export function seal(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv(
      "aes-256-gcm",
      Buffer.from(hash(secret("SESSION_SECRET")), "hex"),
      iv,
    );
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}
export function unseal(value: string) {
  const b = Buffer.from(value, "base64url");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(hash(secret("SESSION_SECRET")), "hex"),
    b.subarray(0, 12),
  );
  decipher.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([
    decipher.update(b.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
}
export function base32(b: Buffer) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const byte of b) bits += byte.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5)
    out += alphabet[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
function decode32(s: string) {
  let bits = "";
  for (const c of s.replace(/=+$/, "").toUpperCase()) {
    const i = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);
    if (i < 0) throw new Error("Invalid TOTP secret");
    bits += i.toString(2).padStart(5, "0");
  }
  return Buffer.from((bits.match(/.{8}/g) || []).map((x) => parseInt(x, 2)));
}
export function totp(secretValue: string, step: number, digits = 6) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(step));
  const d = createHmac("sha1", decode32(secretValue)).update(b).digest();
  const offset = d[d.length - 1] & 15;
  return String((d.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(
    digits,
    "0",
  );
}
export function matchingStep(
  secretValue: string,
  code: string,
  now = Date.now(),
) {
  if (!/^\d{6}$/.test(code)) return -1;
  const step = Math.floor(now / 30000);
  for (const candidate of [step, step - 1, step + 1])
    if (equal(totp(secretValue, candidate), code)) return candidate;
  return -1;
}
export async function login(username: string, password: string, code: string) {
  return transaction(async (c) => {
    const user = (
      await c.query(
        "SELECT * FROM admins WHERE username=$1 AND disabled=false FOR UPDATE",
        [username],
      )
    ).rows[0];
    const fallback =
      "00".repeat(16) +
      ":" +
      scryptSync("dummy-password-not-used", "00".repeat(16), 64).toString(
        "hex",
      );
    const good = passwordValid(password, user?.password_hash || fallback);
    if (!user || !good) throw new Error("Invalid credentials");
    const step = matchingStep(unseal(user.totp_secret), code);
    if (step < 0 || step <= Number(user.last_totp_step))
      throw new Error("Invalid credentials");
    await c.query("UPDATE admins SET last_totp_step=$2 WHERE id=$1", [
      user.id,
      step,
    ]);
    const raw = token();
    await c.query(
      "INSERT INTO admin_sessions(digest,admin_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",
      [hash(raw), user.id],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'login',$2)",
      [user.username, user.id],
    );
    return raw;
  });
}
export async function session(raw: string) {
  if (!/^[a-f0-9]{64}$/.test(raw)) throw new Error("Unauthorized");
  const user = (
    await db().query(
      "SELECT a.id,a.username FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.digest=$1 AND s.expires_at>now() AND a.disabled=false",
      [hash(raw)],
    )
  ).rows[0];
  if (!user) throw new Error("Unauthorized");
  return user as { id: string; username: string };
}
