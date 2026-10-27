import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
test(
  "double opt-in, single-use confirmation, separate consent and suppression",
  { skip: !enabled },
  async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.TOKEN_SECRET = "t".repeat(64);
    const { subscribe, consume } = await import("../src/lib/newsletter");
    const { db } = await import("../src/lib/db");
    const email = `test-${randomUUID()}@example.invalid`;
    await subscribe(email, ["AI News"], false);
    let s = (
      await db().query("SELECT * FROM subscribers WHERE email=$1", [email])
    ).rows[0];
    assert.equal(s.status, "pending");
    assert.equal(s.marketing, false);
    const q = (
      await db().query("SELECT * FROM outbox WHERE subscriber_id=$1", [s.id])
    ).rows[0];
    await consume(q.payload.token, "confirm");
    await assert.rejects(consume(q.payload.token, "confirm"));
    const m = (
      await db().query(
        "SELECT * FROM outbox WHERE subscriber_id=$1 AND kind='welcome'",
        [s.id],
      )
    ).rows[0];
    await consume(m.payload.token, "unsubscribe");
    s = (await db().query("SELECT * FROM subscribers WHERE id=$1", [s.id]))
      .rows[0];
    assert.equal(s.status, "unsubscribed");
    await subscribe(email, ["AI Models"], true);
    assert.equal(
      (await db().query("SELECT status FROM subscribers WHERE id=$1", [s.id]))
        .rows[0].status,
      "unsubscribed",
    );
    await consume(m.payload.token, "delete");
    assert.equal(
      (await db().query("SELECT * FROM subscribers WHERE id=$1", [s.id]))
        .rowCount,
      0,
    );
    await db().end();
  },
);
