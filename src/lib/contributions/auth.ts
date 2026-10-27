import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { db, transaction } from "../db";
import { passwordHash, passwordValid } from "../auth";
import { hash, token, limit } from "../security";
import { contributorFixtures, requireContributorAccess } from "./policy";
import { profileSchema } from "./schema";
export async function createFixtureContributor(
  username: string,
  display_name: string,
  password: string,
) {
  requireContributorAccess();
  if (!contributorFixtures())
    throw Error(
      "Only disposable synthetic invitation accounts are supported by this local provisioning command.",
    );
  if (
    !/^fixture-[a-z0-9-]{3,60}$/.test(username) ||
    !display_name.startsWith("Synthetic ")
  )
    throw Error("Clearly labeled synthetic identity required");
  if (
    (await db().query("SELECT 1 FROM admins WHERE username=$1", [username]))
      .rowCount
  )
    throw Error("Separate contributor credentials are required");
  const id = randomUUID();
  await db().query(
    "INSERT INTO contributors(id,username,slug,password_hash,display_name,is_demo) VALUES($1,$2,$2,$3,$4,true)",
    [id, username, passwordHash(password), display_name],
  );
  return id;
}
export async function contributorLogin(username: string, password: string) {
  requireContributorAccess();
  await limit("contributor-login-global", 100);
  await limit("contributor-login:" + hash(username), 10);
  return transaction(async (c) => {
    const row = (
      await c.query(
        "SELECT * FROM contributors WHERE username=$1 AND disabled=false FOR UPDATE",
        [username],
      )
    ).rows[0];
    const fallback = passwordHash("synthetic-fallback-password");
    const good = passwordValid(password, row?.password_hash || fallback);
    if (!row || !good) throw Error("Invalid credentials");
    const raw = token();
    await c.query(
      "INSERT INTO contributor_sessions(digest,contributor_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",
      [hash(raw), row.id],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'contributor_login',$2)",
      [row.id, row.id],
    );
    return raw;
  });
}
export async function contributorSession(raw: string) {
  requireContributorAccess();
  if (!/^[a-f0-9]{64}$/.test(raw)) throw Error("Unauthorized");
  const row = (
    await db().query(
      "SELECT c.id,c.display_name,c.bio,c.affiliation,c.links,c.slug,c.is_demo FROM contributor_sessions s JOIN contributors c ON c.id=s.contributor_id WHERE s.digest=$1 AND s.expires_at>now() AND c.disabled=false",
      [hash(raw)],
    )
  ).rows[0];
  if (!row) throw Error("Unauthorized");
  return row;
}
export async function contributor() {
  return contributorSession((await cookies()).get("contributor")?.value || "");
}
export async function saveContributorProfile(raw: string, value: unknown) {
  const user = await contributorSession(raw);
  const p = profileSchema.parse(value);
  await limit("contributor-profile:" + user.id, 10);
  await transaction(async (c) => {
    await c.query(
      "UPDATE contributors SET display_name=$2,bio=$3,affiliation=$4,links=$5 WHERE id=$1",
      [user.id, p.display_name, p.bio, p.affiliation, JSON.stringify(p.links)],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'contributor_profile_saved',$1)",
      [user.id],
    );
  });
}
