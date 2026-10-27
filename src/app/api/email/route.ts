import { Webhook } from "svix";
import { z } from "zod";
import { transaction } from "@/lib/db";
import { emailHash, boundedText } from "@/lib/security";
const payload = z.object({
  type: z.enum([
    "email.sent",
    "email.delivered",
    "email.delivery_delayed",
    "email.bounced",
    "email.complained",
    "email.opened",
    "email.clicked",
  ]),
  data: z.object({ email_id: z.string().min(1).max(200) }),
});
export async function POST(req: Request) {
  if (!process.env.RESEND_WEBHOOK_SECRET)
    return new Response("Unavailable", { status: 503 });
  try {
    const body = await boundedText(req, 100000),
      id = z.string().min(1).max(200).parse(req.headers.get("svix-id"));
    const event = payload.parse(
      new Webhook(process.env.RESEND_WEBHOOK_SECRET).verify(body, {
        "svix-id": id,
        "svix-timestamp": req.headers.get("svix-timestamp") || "",
        "svix-signature": req.headers.get("svix-signature") || "",
      }),
    );
    await transaction(async (c) => {
      if (
        !(
          await c.query(
            "INSERT INTO webhook_receipts(id) VALUES($1) ON CONFLICT DO NOTHING RETURNING id",
            [id],
          )
        ).rowCount
      )
        return;
      const row = (
        await c.query(
          "SELECT s.*,o.campaign_id FROM outbox o JOIN subscribers s ON s.id=o.subscriber_id WHERE o.provider_id=$1 FOR UPDATE OF s",
          [event.data.email_id],
        )
      ).rows[0];
      if (!row) return;
      if (["email.bounced", "email.complained"].includes(event.type)) {
        await c.query(
          "INSERT INTO suppressions(email_hash,reason) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [emailHash(row.email), event.type],
        );
        await c.query(
          "UPDATE subscribers SET status='suppressed',marketing=false WHERE id=$1",
          [row.id],
        );
        await c.query(
          "UPDATE outbox SET state='cancelled',payload='{}' WHERE subscriber_id=$1 AND state='pending'",
          [row.id],
        );
      }
      await c.query(
        "INSERT INTO metrics(event,path,count) VALUES($1,$2,1) ON CONFLICT(day,event,path,topic,channel,traffic_class) DO UPDATE SET count=metrics.count+1",
        [
          event.type,
          row.campaign_id ? "/campaign/" + row.campaign_id : "email",
        ],
      );
    });
    return Response.json({ ok: true });
  } catch {
    return new Response("Invalid webhook", { status: 400 });
  }
}
