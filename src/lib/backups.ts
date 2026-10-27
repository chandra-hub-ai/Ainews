import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { Pool, types } from "pg";
export const backupTables = [
  "admins",
  "admin_sessions",
  "contributors",
  "contributor_sessions",
  "contributor_submissions",
  "contribution_revisions",
  "contribution_decisions",
  "contribution_requests",
  "reader_accounts",
  "reader_sessions",
  "decision_projects",
  "decision_revisions",
  "decision_change_events",
  "decision_review_tasks",
  "commercial_campaigns",
  "business_models",
  "offline_imports",
  "offline_documents",
  "offline_revisions",
  "search_documents",
  "products",
  "affiliates",
  "data_subjects",
  "pricing_snapshots",
  "data_imports",
  "data_observations",
  "sources",
  "content",
  "content_evidence",
  "editorial_change_tasks",
  "revisions",
  "audit",
  "subscribers",
  "consent",
  "tokens",
  "suppressions",
  "campaigns",
  "outbox",
  "email_previews",
  "webhook_receipts",
  "ingestion_runs",
  "metrics",
  "rate_limits",
  "analytics_receipts",
  "llm_usage",
  "delivery_usage",
  "finance_entries",
  "campaign_metrics",
  "demo_datasets",
] as const;
function key(secret: string) {
  if (secret.length < 32)
    throw new Error("Backup secret needs at least 32 characters");
  return createHash("sha256").update(secret).digest();
}
export function encryptBackup(value: unknown, secret: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const data = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([Buffer.from("SAVAN1"), iv, cipher.getAuthTag(), data]);
}
export function decryptBackup(bytes: Buffer, secret: string) {
  if (bytes.subarray(0, 6).toString() !== "SAVAN1" || bytes.length > 100000000)
    throw new Error("Invalid backup");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(secret),
    bytes.subarray(6, 18),
  );
  decipher.setAuthTag(bytes.subarray(18, 34));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(34)),
      decipher.final(),
    ]).toString("utf8"),
  );
}
export async function exportBackup(url: string, secret: string) {
  const pool = new Pool({
    connectionString: url,
    max: 1,
    options: "-c timezone=UTC",
    types: {
      getTypeParser: (oid: number, format?: string) =>
        [1082, 1114, 1184].includes(oid) && format !== "binary"
          ? (value: string) => value
          : types.getTypeParser(oid, format as "text"),
    },
  });
  const c = await pool.connect();
  try {
    await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const tables: Record<string, unknown[]> = Object.create(null);
    for (const table of backupTables)
      tables[table] = (await c.query(`SELECT * FROM "${table}"`)).rows;
    await c.query("COMMIT");
    return encryptBackup(
      { format: 1, createdAt: new Date().toISOString(), tables },
      secret,
    );
  } finally {
    c.release();
    await pool.end();
  }
}
export async function restoreBackup(
  url: string,
  bytes: Buffer,
  secret: string,
) {
  const data = decryptBackup(bytes, secret);
  if (
    data.format === 1 &&
    data.tables &&
    ["data_imports", "data_observations"].every(
      (t) => !Object.hasOwn(data.tables, t),
    )
  ) {
    data.tables.data_imports = [];
    data.tables.data_observations = [];
  }
  const offlineTables = [
    "offline_imports",
    "offline_documents",
    "offline_revisions",
    "search_documents",
  ];
  if (
    data.format === 1 &&
    data.tables &&
    offlineTables.every((t) => !Object.hasOwn(data.tables, t))
  )
    for (const t of offlineTables) data.tables[t] = [];
  const platformTables = [
    "reader_accounts",
    "reader_sessions",
    "decision_projects",
    "decision_revisions",
    "decision_change_events",
    "decision_review_tasks",
    "commercial_campaigns",
    "business_models",
    "data_subjects",
    "editorial_change_tasks",
  ];
  if (
    data.format === 1 &&
    data.tables &&
    platformTables.every((t) => !Object.hasOwn(data.tables, t))
  )
    for (const t of platformTables) data.tables[t] = [];
  if (
    data.format === 1 &&
    data.tables &&
    !Object.hasOwn(data.tables, "affiliates")
  )
    data.tables.affiliates = [];
  const contributionTables = [
    "contributors",
    "contributor_sessions",
    "contributor_submissions",
    "contribution_revisions",
    "contribution_decisions",
    "contribution_requests",
  ];
  if (
    data.format === 1 &&
    data.tables &&
    contributionTables.every((t) => !Object.hasOwn(data.tables, t))
  )
    for (const t of contributionTables) data.tables[t] = [];
  if (
    data.format !== 1 ||
    !data.tables ||
    backupTables.some((t) => !Array.isArray(data.tables[t]))
  )
    throw new Error("Unsupported backup shape");
  const pool = new Pool({ connectionString: url, max: 1 });
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    for (const table of backupTables)
      if ((await c.query(`SELECT 1 FROM "${table}" LIMIT 1`)).rowCount)
        throw new Error("Restore target must be empty and migrated");
    let restored = 0;
    for (const table of backupTables) {
      const columns = (
        await c.query(
          "SELECT column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
          [table],
        )
      ).rows;
      const names = columns.map((c) => c.column_name);
      const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
      for (const row of data.tables[table]) {
        if (Object.keys(row).some((k) => !names.includes(k)))
          throw new Error("Unexpected backup column");
        const keys = names.filter((n) => Object.hasOwn(row, n));
        const values = keys.map((k) => {
          const value = row[k];
          return columns.find((c) => c.column_name === k)?.data_type === "jsonb"
            ? JSON.stringify(value)
            : value;
        });
        await c.query(
          `INSERT INTO "${table}" (${keys.map(quote).join(",")}) VALUES (${keys.map((_, i) => "$" + (i + 1)).join(",")})`,
          values,
        );
        restored++;
      }
      for (const col of columns) {
        const seq = (
          await c.query("SELECT pg_get_serial_sequence($1,$2) AS name", [
            table,
            col.column_name,
          ])
        ).rows[0]?.name;
        if (seq) {
          const max = (
            await c.query(
              `SELECT max(${quote(col.column_name)}) AS maximum FROM "${table}"`,
            )
          ).rows[0].maximum;
          await c.query("SELECT setval($1,$2,$3)", [
            seq,
            max || 1,
            Boolean(max),
          ]);
        }
      }
    }
    await c.query("DELETE FROM admin_sessions");
    await c.query("DELETE FROM contributor_sessions");
    await c.query("DELETE FROM reader_sessions");
    await c.query("UPDATE reader_accounts SET disabled=true");
    await c.query("UPDATE contributors SET disabled=true");
    await c.query("UPDATE admins SET disabled=true");
    await c.query("UPDATE sources SET enabled=false");
    await c.query(
      "UPDATE outbox SET state='needs_review' WHERE state IN ('pending','failed')",
    );
    await c.query("COMMIT");
    return restored;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
    await pool.end();
  }
}
