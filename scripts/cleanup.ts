import { db, transaction } from "../src/lib/db";
if (process.env.RETENTION_APPROVED !== "true")
  throw new Error(
    "Set RETENTION_APPROVED only after approving documented retention periods",
  );
await transaction(async (c) => {
  await c.query("DELETE FROM admin_sessions WHERE expires_at<now()");
  await c.query("DELETE FROM reader_sessions WHERE expires_at<now()");
  await c.query("DELETE FROM analytics_receipts WHERE expires_at<now()");
  await c.query("DELETE FROM rate_limits WHERE reset_at<now()");
  await c.query("DELETE FROM tokens WHERE expires_at<now()");
  await c.query(
    "DELETE FROM email_previews WHERE created_at<now()-interval '1 day'",
  );
  await c.query(
    "DELETE FROM outbox WHERE created_at<now()-interval '30 days' AND state IN ('sent','captured','cancelled')",
  );
  await c.query(
    "DELETE FROM consent WHERE subscriber_id IN (SELECT id FROM subscribers WHERE status='pending' AND created_at<now()-interval '30 days')",
  );
  await c.query(
    "DELETE FROM subscribers WHERE status='pending' AND created_at<now()-interval '30 days'",
  );
  await c.query(
    "DELETE FROM webhook_receipts WHERE created_at<now()-interval '30 days'",
  );
  await c.query(
    "INSERT INTO audit(actor,action,entity) VALUES('retention-job','cleanup','approved-policy')",
  );
});
console.log("Approved retention cleanup complete.");
await db().end();
