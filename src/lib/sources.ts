import { z } from "zod";
import { publicUrl } from "./security";
import { transaction } from "./db";
import { topics } from "./catalog";
export const sourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/),
  name: z.string().min(1).max(150),
  url: z
    .string()
    .max(2000)
    .refine((v) => {
      try {
        publicUrl(v);
        return true;
      } catch {
        return false;
      }
    }),
  source_type: z.enum(["rss", "atom"]),
  owner_role: z.string().max(150).default(""),
  collection_method: z
    .enum(["unassigned", "manual", "rss", "atom"])
    .default("unassigned"),
  topics: z.array(z.string().refine((t) => topics.includes(t))).max(7),
  importance: z.coerce.number().int().min(1).max(5),
  polling_minutes: z.coerce.number().int().min(15).max(10080),
  permission_note: z.string().max(2000),
  permission_reviewed_at: z.union([z.iso.date(), z.literal("")]),
  permission_reviewer: z.string().max(150),
  access_limitations: z.string().max(2000),
});
export function permissionReady(s: Record<string, any>, now = new Date()) {
  const reviewed = s.permission_reviewed_at
    ? new Date(s.permission_reviewed_at).getTime()
    : NaN;
  return (
    s.permission_note?.trim().length >= 30 &&
    Boolean(s.permission_reviewer?.trim()) &&
    Boolean(s.access_limitations?.trim()) &&
    Number.isFinite(reviewed) &&
    reviewed <= now.getTime() &&
    now.getTime() - reviewed <= 365 * 86400000
  );
}
export function sourceHealth(s: Record<string, any>, now = new Date()) {
  if (!s.enabled) return "disabled";
  if (!permissionReady(s, now)) return "permission-review-required";
  if (s.consecutive_failures > 0) return "failing";
  if (!s.last_attempt_at) return "never-checked";
  if (!s.last_success_at) return "failing";
  if (!s.next_check_at || new Date(s.next_check_at).getTime() <= now.getTime())
    return "overdue";
  return "healthy";
}
export async function saveSource(value: unknown, actor: string) {
  const s = sourceSchema.parse(value);
  if (
    s.permission_reviewed_at &&
    new Date(s.permission_reviewed_at).getTime() > Date.now()
  )
    throw new Error("Future permission review");
  await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      "monitor:" + s.id,
    ]);
    // Any configuration edit disables the source and invalidates conditional metadata.
    await c.query(
      `INSERT INTO sources(id,url,enabled,permission_note,name,source_type,topics,importance,polling_minutes,permission_reviewed_at,permission_reviewer,access_limitations,owner_role,collection_method)
      VALUES($1,$2,false,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT(id) DO UPDATE SET url=$2,enabled=false,permission_note=$3,name=$4,source_type=$5,topics=$6,importance=$7,polling_minutes=$8,permission_reviewed_at=$9,permission_reviewer=$10,access_limitations=$11,owner_role=$12,collection_method=$13,etag=null,last_modified=null,next_check_at=null,last_attempt_at=null,last_success_at=null,consecutive_failures=0`,
      [
        s.id,
        s.url,
        s.permission_note,
        s.name,
        s.source_type,
        s.topics,
        s.importance,
        s.polling_minutes,
        s.permission_reviewed_at || null,
        s.permission_reviewer,
        s.access_limitations,
        s.owner_role,
        s.collection_method,
      ],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,'configure_source',$2,$3)",
      [actor, s.id, JSON.stringify({ enabled: false, configuration: s })],
    );
  });
}
