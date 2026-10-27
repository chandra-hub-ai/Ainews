import { readFile, readdir } from "node:fs/promises";
import { db, transaction } from "../src/lib/db";
await db().query(
  "CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY)",
);
for (const name of (await readdir("migrations"))
  .filter((x) => x.endsWith(".sql"))
  .sort()) {
  await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(584139)");
    if (
      (await c.query("SELECT 1 FROM schema_migrations WHERE name=$1", [name]))
        .rowCount
    )
      return;
    await c.query(await readFile(`migrations/${name}`, "utf8"));
    await c.query("INSERT INTO schema_migrations VALUES($1)", [name]);
  });
}
await db().end();
