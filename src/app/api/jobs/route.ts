import { equal, secret } from "@/lib/security";
import { deliver } from "@/lib/newsletter";
export async function POST(req: Request) {
  try {
    if (
      !equal(
        req.headers.get("authorization") || "",
        `Bearer ${secret("JOB_SECRET")}`,
      )
    )
      return new Response(null, { status: 401 });
    return Response.json({
      ingestion: {
        disabled: true,
        reason: "Content production runs only through the independent worker",
      },
      delivery:
        process.env.EMAIL_TRANSPORT === "capture"
          ? await deliver()
          : { disabled: true },
    });
  } catch {
    return Response.json({ error: "Job unavailable" }, { status: 503 });
  }
}
