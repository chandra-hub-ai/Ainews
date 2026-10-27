import { z } from "zod";
import { admin, origin, formBody } from "@/lib/security";
import { editorial } from "@/lib/editorial";
import { publicationEnabled } from "@/lib/release-controls";
export async function POST(req: Request) {
  try {
    origin(req);
    const user = await admin();
    const f = await formBody(req);
    if (f.get("action") === "publish" && !publicationEnabled())
      return new Response("Publication is currently disabled.", {
        status: 503,
      });
    const id = z.uuid().parse(f.get("id"));
    if (f.get("action") === "generate")
      return new Response(
        "Content generation is unavailable from website requests. Prepare a local worker bundle for review.",
        { status: 503 },
      );
    else
      await editorial(
        id,
        z
          .enum(["save", "verify", "publish", "rollback"])
          .parse(f.get("action")),
        user.username,
        Object.fromEntries(f),
        f.get("checked") === "on",
        z.coerce.number().int().positive().parse(f.get("version")),
      );
    return Response.redirect(
      new URL("/admin", process.env.APP_URL || "http://localhost:3000"),
      303,
    );
  } catch {
    return new Response(
      "Action blocked. Check authorization, revision, source review and required fields.",
      { status: 400 },
    );
  }
}
