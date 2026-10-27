import { reviewRequested, reviewReady } from "./review-policy";
import { Pool, PoolClient, types } from "pg";
const globalDb = globalThis as unknown as { pool?: Pool; poolUrl?: string };
export function db() {
  if (reviewRequested() && !reviewReady())
    throw new Error("Unsafe review configuration");
  if (!process.env.DATABASE_URL) throw new Error("Database not configured");
  if (
    globalDb.pool &&
    reviewRequested() &&
    globalDb.poolUrl !== process.env.DATABASE_URL
  )
    throw new Error("Restart into the isolated review database");
  if (
    globalDb.pool &&
    globalDb.poolUrl &&
    globalDb.poolUrl !== process.env.DATABASE_URL
  )
    throw new Error("Database changes require a process restart");
  globalDb.poolUrl = process.env.DATABASE_URL;
  return (globalDb.pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    // SQL DATE is a calendar date, not a server-local midnight timestamp.
    types: {
      getTypeParser: (oid: number, format?: string) =>
        oid === 1082 && format !== "binary"
          ? (value: string) => value
          : types.getTypeParser(oid, format as "text"),
    },
    max: 5,
    connectionTimeoutMillis: 5000,
    options:
      "-c timezone=UTC -c statement_timeout=15000 -c idle_in_transaction_session_timeout=60000",
  }));
}
export async function transaction<T>(fn: (c: PoolClient) => Promise<T>) {
  const c = await db().connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export const configured = () => Boolean(process.env.DATABASE_URL);
