import { cookies } from "next/headers";
import { z } from "zod";
import { origin, boundedText } from "@/lib/security";
import {
  ownSubmission,
  ownSubmissions,
  writeSubmission,
  contributionRequest,
  ContributionConflict,
} from "@/lib/contributions/workflow";
import { saveContributorProfile } from "@/lib/contributions/auth";
import {
  contributorAccessEnabled,
  contributorSubmissionsEnabled,
} from "@/lib/contributions/policy";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(req: Request) {
  if (!contributorAccessEnabled())
    return Response.json(
      { error: "Contributor access is closed." },
      { status: 503, headers },
    );
  try {
    const raw = (await cookies()).get("contributor")?.value || "";
    const id = new URL(req.url).searchParams.get("id");
    return Response.json(
      id ? await ownSubmission(raw, id) : await ownSubmissions(raw),
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Document unavailable." },
      { status: 404, headers },
    );
  }
}
export async function POST(req: Request) {
  if (!contributorSubmissionsEnabled())
    return Response.json(
      { error: "Submission collection is closed." },
      { status: 503, headers },
    );
  try {
    origin(req);
    if (req.headers.get("content-type") !== "application/json")
      throw Error(
        "Text-based JSON submissions only; file uploads are unsupported.",
      );
    const body = JSON.parse(await boundedText(req, 262144));
    const raw = (await cookies()).get("contributor")?.value || "";
    const action = z
      .enum(["save", "submit", "withdraw", "profile", "request"])
      .parse(body.action);
    if (action === "profile") {
      await saveContributorProfile(raw, body.document);
      return Response.json({ ok: true }, { headers });
    }
    if (action === "request") {
      await contributionRequest(
        raw,
        z.uuid().parse(body.id),
        body.kind,
        body.message,
      );
      return Response.json({ ok: true }, { headers });
    }
    return Response.json(
      await writeSubmission(
        raw,
        action,
        body.id ? z.uuid().parse(body.id) : null,
        body.id ? z.number().int().positive().parse(body.version) : null,
        body.document,
      ),
      { headers },
    );
  } catch (e) {
    const error =
      e instanceof z.ZodError
        ? "Check required fields, length limits and reference URLs."
        : e instanceof Error
          ? e.message
          : "Action unavailable";
    return Response.json(
      { error },
      { status: e instanceof ContributionConflict ? 409 : 400, headers },
    );
  }
}
