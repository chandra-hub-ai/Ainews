import { saveSource } from "@/lib/sources";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { admin, origin, formBody, hash, publicUrl } from "@/lib/security";
import { db, transaction } from "@/lib/db";
import { saveProduct, archiveProduct } from "@/lib/products";
import { recordPrice, resolvePrice } from "@/lib/pricing";
import { saveAffiliate } from "@/lib/affiliates";
import { createCampaign, campaignAction } from "@/lib/campaigns";
import { recordFinance } from "@/lib/finance";
import { deliver } from "@/lib/email";
import { topics } from "@/lib/catalog";
export async function POST(req: Request) {
  try {
    origin(req);
    const actor = await admin();
    const f = await formBody(req);
    const action = f.get("action");
    const fields = Object.fromEntries(f);
    const id = () => z.uuid().parse(f.get("id"));
    switch (action) {
      case "product":
        await saveProduct(
          JSON.parse(String(f.get("record"))),
          actor.username,
          f.get("verified") === "on",
        );
        break;
      case "archive_product":
        await archiveProduct(
          z.string().min(1).parse(f.get("slug")),
          actor.username,
        );
        break;
      case "price":
        await recordPrice(
          { ...fields, verified: f.get("verified") === "on" },
          actor.username,
        );
        break;
      case "resolve_price":
        if (f.get("reviewed") !== "on") throw new Error("Review required");
        await resolvePrice(id(), actor.username);
        break;
      case "affiliate":
        await saveAffiliate(
          {
            ...fields,
            id: f.get("id") || undefined,
            affiliate_url: f.get("affiliate_url") || undefined,
            approved: f.get("approved") === "on",
            active: f.get("active") === "on",
            verified: f.get("verified") === "on",
          },
          actor.username,
        );
        break;
      case "campaign":
        await createCampaign(
          {
            ...fields,
            topics: f.getAll("topics"),
            content_ids: f.getAll("content_ids"),
            price_ids: f.getAll("price_ids"),
            scheduled_at: z.iso
              .datetime({ offset: true })
              .parse(f.get("scheduled_at")),
          },
          actor.username,
        );
        break;
      case "campaign_action":
        await campaignAction(
          id(),
          z.enum(["approve", "queue", "cancel"]).parse(f.get("operation")),
          actor.username,
          f.get("reviewed") === "on",
          f.get("operation") === "approve"
            ? z
                .string()
                .regex(/^[a-f0-9]{64}$/)
                .parse(f.get("review_hash"))
            : undefined,
        );
        break;
      case "finance":
        await recordFinance(
          { ...fields, observed: f.get("observed") === "on" },
          actor.username,
        );
        break;
      case "capture":
        if (
          process.env.EMAIL_TRANSPORT !== "capture" ||
          process.env.NODE_ENV === "production"
        )
          throw new Error("Local capture only");
        await deliver();
        break;
      case "source": {
        await saveSource(
          { ...fields, id: f.get("source_id"), topics: f.getAll("topics") },
          actor.username,
        );
        break;
      }
      case "ingest":
        return new Response(
          "Source collection is unavailable from website requests. Use the independent offline worker.",
          { status: 503 },
        );
      case "create_content": {
        const title = z.string().min(10).max(300).parse(f.get("title"));
        const url = publicUrl(String(f.get("source_url"))).href;
        const excerpt = z
          .string()
          .min(30)
          .max(8000)
          .parse(f.get("source_excerpt"));
        const category = z
          .string()
          .refine((t) => topics.includes(t))
          .parse(f.get("category"));
        const contentId = randomUUID();
        const slug =
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 90) +
          "-" +
          hash(url).slice(0, 8);
        await transaction(async (c) => {
          await c.query(
            "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
            [
              contentId,
              slug,
              title,
              category,
              url,
              hash(excerpt),
              excerpt,
              excerpt.slice(0, 600),
            ],
          );
          await c.query(
            "INSERT INTO audit(actor,action,entity) VALUES($1,'create_content',$2)",
            [actor.username, contentId],
          );
        });
        break;
      }
      case "revoke_sessions":
        await db().query("DELETE FROM admin_sessions WHERE admin_id=$1", [
          actor.id,
        ]);
        break;
      default:
        throw new Error("Unknown operation");
    }
    return Response.redirect(
      new URL(
        "/admin/operations",
        process.env.APP_URL || "http://localhost:3000",
      ),
      303,
    );
  } catch {
    return new Response(
      "Operation blocked. Check required fields, permissions and review requirements.",
      { status: 400 },
    );
  }
}
