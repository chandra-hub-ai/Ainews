import { z } from "zod";
import { origin, boundedText, hash, limit } from "@/lib/security";
import { requestManagement } from "@/lib/newsletter";
export async function POST(req: Request) {
  try {
    origin(req);
    const { email } = z
      .object({ email: z.email().max(254) })
      .parse(JSON.parse(await boundedText(req, 1024)));
    const normal = email.trim().toLowerCase();
    await limit("management-global", 100);
    await limit("management:" + hash(normal), 3);
    await requestManagement(normal);
    return Response.json({
      message:
        "If an active subscription exists, a management link will be queued.",
    });
  } catch {
    return Response.json(
      { error: "Request unavailable. Try again later." },
      { status: 400 },
    );
  }
}
