import { db, transaction } from "@/lib/db";
import { publicUrl } from "@/lib/security";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (process.env.EXTERNAL_REDIRECTS_ENABLED !== "true")
    return new Response("External referral navigation is disabled", {
      status: 503,
    });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const r = (
    await db().query(
      "SELECT * FROM affiliates WHERE id=$1 AND approved=true AND active=true AND program_status='approved' AND verified_at>now()-interval '30 days'",
      [id],
    )
  ).rows[0];
  if (!r || !r.disclosure || !r.affiliate_url)
    return new Response("Link unavailable", { status: 404 });
  try {
    const url = publicUrl(r.affiliate_url);
    await db().query(
      "INSERT INTO metrics(event,path,count) VALUES('affiliate_click',$1,1) ON CONFLICT(day,event,path,topic,channel,traffic_class) DO UPDATE SET count=metrics.count+1",
      ["/go/" + id],
    );
    return Response.redirect(url.href, 302);
  } catch {
    return new Response("Link unavailable", { status: 503 });
  }
}
