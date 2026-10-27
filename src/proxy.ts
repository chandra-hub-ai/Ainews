import { NextRequest, NextResponse } from "next/server";
import {
  reviewRequested,
  reviewReady,
  reviewReaderPath,
} from "./lib/review-policy";
import { reviewAuthorized } from "./lib/review-auth";
function protect(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("Vary", "Authorization");
  return response;
}
export function proxy(req: NextRequest) {
  if (!reviewRequested()) return NextResponse.next();
  if (!reviewReady())
    return protect(
      new NextResponse("Protected review is unavailable.", { status: 503 }),
    );
  const host = new URL(process.env.APP_URL!).host;
  if (
    req.headers.get("host") !== host ||
    (req.headers.has("x-forwarded-host") &&
      req.headers.get("x-forwarded-host") !== host)
  )
    return protect(
      new NextResponse("Unexpected review host.", { status: 421 }),
    );
  if (!reviewAuthorized(req.headers.get("authorization"))) {
    const response = new NextResponse(
      "Private review. Access credentials required.",
      { status: 401 },
    );
    response.headers.set(
      "WWW-Authenticate",
      'Basic realm="Private review", charset="UTF-8"',
    );
    return protect(response);
  }
  if (!["GET", "HEAD"].includes(req.method) || req.headers.has("next-action"))
    return protect(
      new NextResponse("Review mode is read-only.", { status: 403 }),
    );
  if (!reviewReaderPath(req.nextUrl.pathname))
    return protect(
      new NextResponse("Not available in review mode.", { status: 404 }),
    );
  if (req.nextUrl.pathname === "/robots.txt")
    return protect(
      new NextResponse("User-agent: *\nDisallow: /\n", {
        headers: { "Content-Type": "text/plain" },
      }),
    );
  if (req.nextUrl.pathname === "/sitemap.xml")
    return protect(
      new NextResponse(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
        { headers: { "Content-Type": "application/xml" } },
      ),
    );
  return protect(NextResponse.next());
}
// No matcher exclusions: pages, RSC requests and assets all require review access.
