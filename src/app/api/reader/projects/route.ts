import { cookies } from "next/headers";
import { z } from "zod";
import { readerAccessEnabled, readerSession } from "@/lib/decisions/readers";
import {
  ownProjects,
  ownProject,
  saveProject,
  simulateOwnChange,
  reviewOwnTask,
} from "@/lib/decisions/projects";
import { origin, boundedText, limit } from "@/lib/security";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(req: Request) {
  if (!readerAccessEnabled())
    return new Response("Reader access closed", { status: 503, headers });
  try {
    const raw = (await cookies()).get("reader")?.value || "",
      id = new URL(req.url).searchParams.get("id");
    return Response.json(
      id ? await ownProject(raw, id) : await ownProjects(raw),
      { headers },
    );
  } catch {
    return Response.json(
      { error: "Project unavailable" },
      { status: 404, headers },
    );
  }
}
export async function POST(req: Request) {
  if (!readerAccessEnabled())
    return new Response("Reader access closed", { status: 503, headers });
  try {
    origin(req);
    if (req.headers.get("content-type") !== "application/json")
      throw Error("JSON only");
    const raw = (await cookies()).get("reader")?.value || "",
      reader = await readerSession(raw);
    await limit("reader-project-write:" + reader.id, 40);
    const b = JSON.parse(await boundedText(req, 280000));
    let result: unknown;
    if (b.action === "save")
      result = await saveProject(
        raw,
        b.envelope,
        b.id ? z.uuid().parse(b.id) : null,
        b.id ? z.number().int().positive().parse(b.version) : null,
      );
    else if (b.action === "simulate")
      result = await simulateOwnChange(raw, z.uuid().parse(b.id));
    else if (b.action === "review") {
      await reviewOwnTask(
        raw,
        z.uuid().parse(b.id),
        z.uuid().parse(b.task),
        z.enum(["triaged", "reviewed"]).parse(b.state),
        String(b.note || ""),
      );
      result = { ok: true };
    } else throw Error("Unsupported project action");
    return Response.json(result, { headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Project action unavailable" },
      { status: 400, headers },
    );
  }
}
