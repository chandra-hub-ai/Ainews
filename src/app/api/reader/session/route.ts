import { cookies } from "next/headers";
import { readerAccessEnabled, readerLogin } from "@/lib/decisions/readers";
import { origin, formBody, hash } from "@/lib/security";
import { db } from "@/lib/db";
export async function POST(req: Request) {
  if (!readerAccessEnabled())
    return new Response("Reader access is closed", { status: 503 });
  try {
    origin(req);
    const f = await formBody(req, 4096);
    const raw = await readerLogin(
      String(f.get("username") || "").slice(0, 100),
      String(f.get("password") || ""),
    );
    (await cookies()).set("reader", raw, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 28800,
    });
    return Response.redirect(
      new URL("/decisions", process.env.APP_URL || "http://localhost:3000"),
      303,
    );
  } catch {
    return new Response("Reader sign-in unavailable or invalid credentials", {
      status: 401,
    });
  }
}
export async function DELETE(req: Request) {
  if (!readerAccessEnabled()) return new Response(null, { status: 503 });
  try {
    origin(req);
    const jar = await cookies(),
      raw = jar.get("reader")?.value;
    if (raw)
      await db().query("DELETE FROM reader_sessions WHERE digest=$1", [
        hash(raw),
      ]);
    jar.delete("reader");
    return Response.json({ ok: true });
  } catch {
    return new Response(null, { status: 403 });
  }
}
