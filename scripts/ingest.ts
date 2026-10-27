import { ingest } from "../src/lib/ingestion";
import { deliver } from "../src/lib/email";
import { db } from "../src/lib/db";
import { operationalLog } from "../src/lib/logging";
try {
  const start = Date.now();
  operationalLog("ingestion", await ingest());
  operationalLog("delivery", await deliver());
  operationalLog("job_complete", {
    durationMs: Date.now() - start,
    success: true,
  });
} catch {
  operationalLog("job_failed", { success: false });
  process.exitCode = 1;
} finally {
  await db().end();
}
