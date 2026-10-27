import { hash } from "@/lib/security";
import { db } from "@/lib/db";
export async function GET(req: Request) {
  const headers = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  };
  try {
    const raw = (req.headers.get("authorization") || "").replace(
      /^Bearer /,
      "",
    );
    if (!/^[a-f0-9]{64}$/.test(raw)) throw new Error("Invalid token");
    const row = (
      await db().query(
        "SELECT s.status,s.topics,s.marketing,s.release_alerts,s.pricing_alerts FROM tokens t JOIN subscribers s ON s.id=t.subscriber_id WHERE t.digest=$1 AND t.purpose='manage' AND t.expires_at>now() AND t.used_at IS NULL",
        [hash(raw)],
      )
    ).rows[0];
    if (!row) throw new Error("Invalid token");
    return Response.json(row, { headers });
  } catch {
    return Response.json(
      { error: "Invalid or expired link" },
      { status: 400, headers },
    );
  }
}
