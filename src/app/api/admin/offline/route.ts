import { admin, origin, boundedText, limit } from "@/lib/security";
import {
  previewBundle,
  applyBundle,
  rollbackBundle,
  reviewRevision,
  releaseRevision,
  withdrawDocument,
} from "@/lib/offline/store";
import { rebuildSearch } from "@/lib/offline/search";
export async function POST(req: Request) {
  try {
    origin(req);
    const a = await admin();
    await limit("offline:" + a.id, 60);
    if (req.headers.get("content-type") !== "application/json")
      throw Error("JSON required");
    const b = JSON.parse(await boundedText(req, 4000000));
    let result: unknown;
    switch (b.action) {
      case "preview":
        result = await previewBundle(b.bundle, a.username);
        break;
      case "apply":
        result = await applyBundle(b.id, a.username);
        break;
      case "rollback":
        result = await rollbackBundle(b.id, a.username);
        break;
      case "review":
        await reviewRevision(
          b.id,
          a.username,
          b.permission,
          String(b.note || ""),
        );
        result = { reviewed: true, released: false };
        break;
      case "release":
        await releaseRevision(b.id, a.username);
        result = { released: true };
        break;
      case "withdraw":
        await withdrawDocument(b.id, a.username);
        result = { withdrawn: true };
        break;
      case "index":
        result = await rebuildSearch();
        break;
      default:
        throw Error("Unknown action");
    }
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Offline operation refused" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
