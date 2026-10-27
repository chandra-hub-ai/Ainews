import { recordEvent, analyticsEnabled } from "@/lib/analytics";
import { origin, limit, boundedText } from "@/lib/security";
export async function POST(req: Request) {
  if (!analyticsEnabled()) return new Response(null, { status: 503 });
  if (/bot|crawler|spider|headless/i.test(req.headers.get("user-agent") || ""))
    return new Response(null, { status: 400 });
  try {
    origin(req);
    await limit("metrics-global", 10000);
    await recordEvent(JSON.parse(await boundedText(req, 2048)));
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
