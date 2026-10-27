import { saveSubject } from "@/lib/data/subjects";
import { admin, origin, boundedText, limit } from "@/lib/security";
import { z } from "zod";
import { previewImport, applyImport, reviewData } from "@/lib/data/store";
export async function POST(req: Request) {
  try {
    origin(req);
    const actor = await admin();
    await limit("data-editor:" + actor.id, 40);
    if (req.headers.get("content-type") !== "application/json")
      throw Error("JSON only");
    const input = JSON.parse(await boundedText(req, 280000));
    const action = z
      .enum(["preview", "apply", "review", "subject"])
      .parse(input.action);
    let result: unknown;
    if (action === "subject")
      result = await saveSubject(
        input.record,
        actor.username,
        input.version ?? null,
      );
    else if (action === "preview")
      result = await previewImport(input.records, actor.username);
    else if (action === "apply")
      result = await applyImport(
        z.uuid().parse(input.id),
        actor.username,
        input.acknowledgeDistinct === true,
        input.acknowledgeLegacy === true,
      );
    else {
      await reviewData(
        z.enum(["entity", "observation", "subject"]).parse(input.kind),
        z.string().max(150).parse(input.id),
        z.string().length(64).parse(input.expected),
        input.review,
        actor.username,
      );
      result = { ok: true };
    }
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Action unavailable" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
