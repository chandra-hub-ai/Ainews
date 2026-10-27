import { randomUUID, randomBytes } from "node:crypto";
import { readFile, writeFile, stat } from "node:fs/promises";
import { db } from "../src/lib/db";
import { passwordHash, base32, seal } from "../src/lib/auth";
const [action, username, inputPath] = process.argv.slice(2);
if (!username || !["create", "disable", "revoke"].includes(action))
  throw new Error(
    "Usage: admin create USER /absolute/private/input.json | admin disable USER | admin revoke USER",
  );
if (action === "create") {
  if (!inputPath?.startsWith("/"))
    throw new Error(
      "Provide an absolute private JSON input path containing password; it is never logged",
    );
  if (((await stat(inputPath)).mode & 0o077) !== 0)
    throw new Error("Private input file must have mode 600");
  const { password } = JSON.parse(await readFile(inputPath, "utf8"));
  const seed = base32(randomBytes(20));
  await db().query(
    "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
    [randomUUID(), username, passwordHash(password), seal(seed)],
  );
  await writeFile(
    inputPath + ".enrollment.json",
    JSON.stringify({
      username,
      totpSecret: seed,
      uri: `otpauth://totp/SavanDiscovery:${encodeURIComponent(username)}?secret=${seed}&issuer=SavanDiscovery`,
    }),
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    "Admin created. Import the adjacent private enrollment file into an authenticator, then securely remove both private files.",
  );
} else {
  const user = (
    await db().query("SELECT id FROM admins WHERE username=$1", [username])
  ).rows[0];
  if (!user) throw new Error("Unknown admin");
  await db().query("DELETE FROM admin_sessions WHERE admin_id=$1", [user.id]);
  if (action === "disable")
    await db().query("UPDATE admins SET disabled=true WHERE id=$1", [user.id]);
  console.log("Sessions revoked.");
}
await db().end();
