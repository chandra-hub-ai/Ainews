import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { exportBackup, restoreBackup } from "../src/lib/backups";
const [action, path] = process.argv.slice(2);
if (
  !process.env.DATABASE_URL ||
  !process.env.BACKUP_SECRET ||
  !path ||
  !["export", "restore"].includes(action)
)
  throw new Error(
    "Set DATABASE_URL/BACKUP_SECRET; usage: backup export|restore /absolute/file",
  );
if (action === "export") {
  await writeFile(
    resolve(path),
    await exportBackup(process.env.DATABASE_URL, process.env.BACKUP_SECRET),
    { mode: 0o600, flag: "wx" },
  );
  console.log(
    "Encrypted backup created. Test restore and store the backup secret separately.",
  );
} else {
  if (process.env.RESTORE_EMPTY_TARGET !== "true")
    throw new Error(
      "Explicit RESTORE_EMPTY_TARGET=true required; target must be empty and already migrated",
    );
  console.log(
    "Restored records:",
    await restoreBackup(
      process.env.DATABASE_URL,
      await readFile(resolve(path)),
      process.env.BACKUP_SECRET,
    ),
  );
}
