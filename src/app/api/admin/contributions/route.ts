import { cookies } from "next/headers";
import { z } from "zod";
import { origin, formBody, admin, limit } from "@/lib/security";
import {
  reviewSubmission,
  ContributionConflict,
} from "@/lib/contributions/workflow";
import { contributorAccessEnabled } from "@/lib/contributions/policy";
import { transaction } from "@/lib/db";
export async function POST(req: Request) {
  if (!contributorAccessEnabled())
    return new Response("Contributor workflow is closed.", { status: 503 });
  try {
    origin(req);
    const editor = await admin();
    const f = await formBody(req, 32768);
    if (f.get("action") === "close_request") {
      await limit("contribution-editor-requests:" + editor.id, 40);
      await transaction(async (c) => {
        const id = z.uuid().parse(f.get("id")),
          feedback = z.string().min(10).max(2000).parse(f.get("feedback"));
        const changed = await c.query(
          "UPDATE contribution_requests SET state='closed',response=$2 WHERE id=$1 AND state='open' RETURNING id",
          [id, feedback],
        );
        if (!changed.rowCount)
          throw new ContributionConflict(
            "Request already changed; reload before recording a resolution.",
          );
        await c.query(
          "INSERT INTO audit(actor,action,entity) VALUES($1,'contribution_request_resolved',$2)",
          [editor.username, id],
        );
      });
      return Response.redirect(
        new URL(
          "/admin/contributions",
          process.env.APP_URL || "http://localhost:3000",
        ),
        303,
      );
    }
    await reviewSubmission((await cookies()).get("admin")?.value || "", {
      id: z.uuid().parse(f.get("id")),
      version: z.coerce.number().int().positive().parse(f.get("version")),
      revision: z.uuid().parse(f.get("revision")),
      action: z
        .enum(["review", "changes", "reject", "approve"])
        .parse(f.get("action")),
      feedback: String(f.get("feedback") || ""),
      internal: String(f.get("internal") || ""),
      checklist: f.getAll("checklist"),
      profileHash: String(f.get("profile_hash") || ""),
    });
    return Response.redirect(
      new URL(
        "/admin/contributions",
        process.env.APP_URL || "http://localhost:3000",
      ),
      303,
    );
  } catch (e) {
    return new Response(
      e instanceof ContributionConflict
        ? e.message
        : "Review blocked. Check authorization, revision, feedback and checklist. Reload to review the latest version.",
      {
        status: e instanceof ContributionConflict ? 409 : 400,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
