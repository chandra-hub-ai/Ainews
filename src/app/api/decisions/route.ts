import { reviewRequested } from "@/lib/review-policy";
import { origin, boundedText, limit } from "@/lib/security";
import {
  buildDecision,
  verifyDecision,
  productPreviewAllowed,
} from "@/lib/decisions/engine";
export async function POST(req: Request) {
  if (reviewRequested())
    return new Response("Protected review is read-only", { status: 503 });
  try {
    origin(req);
    await limit("decision-build-global", 100);
    if (req.headers.get("content-type") !== "application/json")
      throw Error("JSON only");
    const body = JSON.parse(await boundedText(req, 280000));
    if (body.action === "reopen")
      return Response.json(verifyDecision(body.envelope), {
        headers: { "Cache-Control": "private, no-store" },
      });
    if (body.action !== "build") throw Error("Unsupported action");
    if (body.preview === true && !productPreviewAllowed())
      throw Error("Preview unavailable");
    return Response.json(
      await buildDecision(body.input, body.preview === true),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Decision unavailable" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
