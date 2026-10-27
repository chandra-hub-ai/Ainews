import { linkArticleEntities } from "@/lib/decisions/editorial";
import { db } from "@/lib/db";
import { z } from "zod";
import { admin, origin, boundedText, limit } from "@/lib/security";
import { saveBusiness, saveCommercial } from "@/lib/commercial/business";
export async function POST(req: Request) {
  try {
    origin(req);
    const actor = await admin();
    await limit("business-write:" + actor.id, 40);
    if (req.headers.get("content-type") !== "application/json")
      throw Error("JSON only");
    const b = JSON.parse(await boundedText(req, 40000));
    if (b.action === "signal") {
      const id = z.uuid().parse(b.id),
        state = z.enum(["triaged", "reviewed"]).parse(b.state),
        note = z.string().min(10).max(1500).parse(b.note);
      const result = await db().query(
        "UPDATE editorial_change_tasks SET state=$2,triaged_at=COALESCE(triaged_at,now()),reviewed_at=CASE WHEN $2='reviewed' THEN now() ELSE null END,draft_fields=draft_fields||jsonb_build_object('reviewer',$3::text,'review_note',$4::text) WHERE id=$1 AND state<>'reviewed' RETURNING id",
        [id, state, actor.username, note],
      );
      if (!result.rowCount) throw Error("Task already resolved or unavailable");
      return Response.json({ ok: true });
    }
    const result =
      b.action === "evidence_link"
        ? await linkArticleEntities(b.record, actor.username)
        : b.action === "model"
          ? await saveBusiness(b.record, actor.username)
          : b.action === "commercial"
            ? await saveCommercial(b.record, actor.username, b.version ?? null)
            : (() => {
                throw Error("Unknown business action");
              })();
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return Response.json(
      {
        error: e instanceof Error ? e.message : "Business preview unavailable",
      },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
