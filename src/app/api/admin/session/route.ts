import { origin, limit, hash, formBody } from "@/lib/security";
import { cookies } from "next/headers";
import { login } from "@/lib/auth";
import { db } from "@/lib/db";
export async function POST(req: Request) {
  try {
    origin(req);
    const f = await formBody(req, 4096);
    const username = String(f.get("username") || "").slice(0, 100);
    await limit("admin-global", 100);
    await limit("admin-login:" + hash(username), 10);
    const raw = await login(
      username,
      String(f.get("password") || ""),
      String(f.get("code") || ""),
    );
    (await cookies()).set("admin", raw, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });
    return Response.redirect(
      new URL("/admin", process.env.APP_URL || "http://localhost:3000"),
      303,
    );
  } catch {
    return new Response(
      "Sign-in unavailable or invalid credentials. Try again later.",
      { status: 401 },
    );
  }
}
export async function DELETE(req: Request) {
  try {
    origin(req);
    const raw = (await cookies()).get("admin")?.value;
    if (raw)
      await db().query("DELETE FROM admin_sessions WHERE digest=$1", [
        hash(raw),
      ]);
    (await cookies()).delete("admin");
    return Response.json({ ok: true });
  } catch {
    return new Response(null, { status: 403 });
  }
}
