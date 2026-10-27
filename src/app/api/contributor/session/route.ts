import { cookies } from "next/headers";
import { origin, formBody, hash } from "@/lib/security";
import { contributorLogin } from "@/lib/contributions/auth";
import { contributorAccessEnabled } from "@/lib/contributions/policy";
import { db } from "@/lib/db";
export async function POST(req: Request) {
  if (!contributorAccessEnabled())
    return new Response("Contributor access is closed.", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  try {
    origin(req);
    const f = await formBody(req, 4096);
    const raw = await contributorLogin(
      String(f.get("username") || "").slice(0, 100),
      String(f.get("password") || ""),
    );
    (await cookies()).set("contributor", raw, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 28800,
    });
    return Response.redirect(
      new URL(
        "/contribute/workspace",
        process.env.APP_URL || "http://localhost:3000",
      ),
      303,
    );
  } catch {
    return new Response("Sign-in unavailable or invalid credentials.", {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
export async function DELETE(req: Request) {
  if (!contributorAccessEnabled()) return new Response(null, { status: 503 });
  try {
    origin(req);
    const jar = await cookies();
    const raw = jar.get("contributor")?.value;
    if (raw)
      await db().query("DELETE FROM contributor_sessions WHERE digest=$1", [
        hash(raw),
      ]);
    jar.delete("contributor");
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 403 });
  }
}
