import { z } from "zod";
import { consume } from "@/lib/newsletter";
import { boundedText } from "@/lib/security";
export async function POST(req: Request) {
  try {
    if ((await boundedText(req, 1024)) !== "List-Unsubscribe=One-Click")
      throw new Error("Invalid action");
    const token = z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(new URL(req.url).searchParams.get("token"));
    await consume(token, "unsubscribe");
    return new Response("Unsubscribed", {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return new Response("Invalid or expired link", { status: 400 });
  }
}
export async function GET() {
  return new Response(
    "To unsubscribe, use the preference link in your email. This endpoint accepts one-click POST requests only.",
    { headers: { "Cache-Control": "no-store" } },
  );
}
