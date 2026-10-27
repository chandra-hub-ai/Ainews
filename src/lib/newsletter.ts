import { randomUUID } from "node:crypto";
import { transaction, db } from "./db";
import { hash, token, emailHash } from "./security";
import { requireSignupEnabled } from "./release-controls";
export const POLICY = process.env.POLICY_VERSION || "draft-2026-10-19";
export async function subscribe(
  email: string,
  topics: string[],
  marketing: boolean,
  acquisition = "direct",
  campaign = "",
  alerts = { release: false, pricing: false },
) {
  requireSignupEnabled();
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [email]);
    if (
      campaign &&
      !(
        await c.query(
          "SELECT 1 FROM campaigns WHERE id=$1 AND status='queued'",
          [campaign],
        )
      ).rowCount
    )
      campaign = "";
    if (
      (
        await c.query("SELECT 1 FROM suppressions WHERE email_hash=$1", [
          emailHash(email),
        ])
      ).rowCount
    )
      return;
    let sub = (
      await c.query("SELECT * FROM subscribers WHERE email=$1 FOR UPDATE", [
        email,
      ])
    ).rows[0];
    if (sub?.status === "active") return;
    if (!sub)
      sub = (
        await c.query(
          "INSERT INTO subscribers(id,email,status,topics,marketing) VALUES($1,$2,'pending',$3,$4) RETURNING *",
          [randomUUID(), email, topics, marketing],
        )
      ).rows[0];
    await c.query(
      "UPDATE subscribers SET status='pending',topics=$2,marketing=$3,acquisition=$4,campaign=$5,release_alerts=$6,pricing_alerts=$7 WHERE id=$1",
      [
        sub.id,
        topics,
        marketing,
        acquisition,
        campaign,
        alerts.release,
        alerts.pricing,
      ],
    );
    await c.query(
      "UPDATE tokens SET used_at=now() WHERE subscriber_id=$1 AND purpose='confirm'",
      [sub.id],
    );
    await c.query(
      "UPDATE outbox SET state='cancelled',payload='{}' WHERE subscriber_id=$1 AND kind='confirm' AND state='pending'",
      [sub.id],
    );
    await c.query(
      "INSERT INTO consent(subscriber_id,action,policy,details,is_demo) VALUES($1,$2,$3,$4,$5)",
      [
        sub.id,
        "requested",
        sub.is_demo ? "demo-policy-not-real-consent" : POLICY,
        JSON.stringify({
          topics,
          newsletter: true,
          productMarketing: marketing,
          releaseAlerts: alerts.release,
          pricingAlerts: alerts.pricing,
        }),
        Boolean(sub.is_demo),
      ],
    );
    const raw = token();
    await c.query(
      "INSERT INTO tokens VALUES($1,$2,'confirm',now()+interval '24 hours',null)",
      [hash(raw), sub.id],
    );
    await c.query(
      "INSERT INTO outbox(id,subscriber_id,kind,payload,is_demo) VALUES($1,$2,$3,$4,$5)",
      [
        randomUUID(),
        sub.id,
        "confirm",
        JSON.stringify({ token: raw }),
        Boolean(sub.is_demo),
      ],
    );
  });
}
export async function consume(
  raw: string,
  action: string,
  preferences?: {
    topics: string[];
    marketing: boolean;
    release?: boolean;
    pricing?: boolean;
  },
) {
  return transaction(async (c) => {
    const t = (
      await c.query(
        "SELECT * FROM tokens WHERE digest=$1 AND expires_at>now() AND used_at IS NULL FOR UPDATE",
        [hash(raw)],
      )
    ).rows[0];
    if (!["confirm", "unsubscribe", "preferences", "delete"].includes(action))
      throw new Error("Invalid action");
    if (
      !t ||
      (action === "confirm" ? t.purpose !== "confirm" : t.purpose !== "manage")
    )
      throw new Error("Invalid or expired link");
    const sub = (
      await c.query("SELECT * FROM subscribers WHERE id=$1 FOR UPDATE", [
        t.subscriber_id,
      ])
    ).rows[0];
    if (action === "confirm") {
      if (sub.status !== "pending") throw new Error("Not pending");
      if (
        (
          await c.query("SELECT 1 FROM suppressions WHERE email_hash=$1", [
            emailHash(sub.email),
          ])
        ).rowCount
      )
        throw new Error("Suppressed");
      await c.query(
        "UPDATE subscribers SET status='active',confirmed_at=now() WHERE id=$1",
        [sub.id],
      );
      await c.query(
        "UPDATE tokens SET used_at=now() WHERE subscriber_id=$1 AND purpose='confirm'",
        [sub.id],
      );
    }
    if (action === "unsubscribe") {
      await c.query(
        "UPDATE subscribers SET status='unsubscribed',marketing=false WHERE id=$1",
        [sub.id],
      );
      await c.query(
        "INSERT INTO suppressions(email_hash,reason,is_demo) VALUES($1,'unsubscribe',$2) ON CONFLICT DO NOTHING",
        [emailHash(sub.email), Boolean(sub.is_demo)],
      );
      await c.query(
        "UPDATE outbox SET state='cancelled' WHERE subscriber_id=$1 AND state='pending'",
        [sub.id],
      );
    }
    if (action === "preferences") {
      if (sub.status !== "active") throw new Error("Subscription inactive");
      await c.query(
        "UPDATE subscribers SET topics=$2,marketing=$3,release_alerts=$4,pricing_alerts=$5 WHERE id=$1",
        [
          sub.id,
          preferences!.topics,
          preferences!.marketing,
          preferences!.release || false,
          preferences!.pricing || false,
        ],
      );
    }
    if (action === "delete") {
      await c.query(
        "INSERT INTO suppressions(email_hash,reason,is_demo) VALUES($1,'deletion',$2) ON CONFLICT DO NOTHING",
        [emailHash(sub.email), Boolean(sub.is_demo)],
      );
      await c.query("DELETE FROM consent WHERE subscriber_id=$1", [sub.id]);
      await c.query("DELETE FROM subscribers WHERE id=$1", [sub.id]);
      return;
    }
    await c.query(
      "INSERT INTO consent(subscriber_id,action,policy,details,is_demo) VALUES($1,$2,$3,$4,$5)",
      [
        sub.id,
        action,
        sub.is_demo ? "demo-policy-not-real-consent" : POLICY,
        JSON.stringify(preferences || {}),
        Boolean(sub.is_demo),
      ],
    );
    if (action === "confirm") {
      await c.query(
        "INSERT INTO metrics(event,path,channel,count) SELECT 'confirmed_signup','/newsletter',$1,1 WHERE $2=false ON CONFLICT(day,event,path,topic,channel,traffic_class) DO UPDATE SET count=metrics.count+1",
        [sub.acquisition, Boolean(sub.is_demo)],
      );
      if (sub.campaign && !sub.is_demo)
        await c.query(
          "INSERT INTO campaign_metrics(campaign_id,event,count) VALUES($1,'confirmed_signup',1) ON CONFLICT(day,campaign_id,event) DO UPDATE SET count=campaign_metrics.count+1",
          [sub.campaign],
        );
      const management = token();
      await c.query(
        "INSERT INTO tokens VALUES($1,$2,'manage',now()+interval '90 days',null)",
        [hash(management), sub.id],
      );
      await c.query(
        "INSERT INTO outbox(id,subscriber_id,kind,payload,is_demo) VALUES($1,$2,$3,$4,$5)",
        [
          randomUUID(),
          sub.id,
          "welcome",
          JSON.stringify({ token: management }),
          Boolean(sub.is_demo),
        ],
      );
    }
  });
}
export { deliver } from "./email";
export async function requestManagement(email: string) {
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [email]);
    const sub = (
      await c.query(
        "SELECT * FROM subscribers WHERE email=$1 AND status='active' FOR UPDATE",
        [email],
      )
    ).rows[0];
    if (!sub) return;
    const raw = token();
    await c.query(
      "INSERT INTO tokens VALUES($1,$2,'manage',now()+interval '90 days',null)",
      [hash(raw), sub.id],
    );
    await c.query(
      "INSERT INTO outbox(id,subscriber_id,kind,payload,is_demo) VALUES($1,$2,$3,$4,$5)",
      [
        randomUUID(),
        sub.id,
        "manage",
        JSON.stringify({ token: raw }),
        Boolean(sub.is_demo),
      ],
    );
  });
}
