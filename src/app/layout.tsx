import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { reviewRequested } from "@/lib/review-policy";
import { reviewAuthorized } from "@/lib/review-auth";
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import ReaderNav from "./ReaderNav";
import DemoNotice from "./DemoNotice";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { indexingEnabled } from "@/lib/seo";
const name = process.env.NEXT_PUBLIC_PROJECT_NAME || "AI Discovery";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: {
    default: `${name} — AI developments, tools and pricing`,
    template: `%s | ${name}`,
  },
  robots: !indexingEnabled() ? { index: false, follow: false } : undefined,
  description:
    "Source-backed AI developments, practical comparisons, and purchasing intelligence for technical teams.",
  openGraph: {
    title: name,
    description:
      "AI developments explained, with tool comparisons and dated pricing evidence.",
    type: "website",
  },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    reviewRequested() &&
    !reviewAuthorized((await headers()).get("authorization"))
  )
    notFound();
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name,
              url: process.env.APP_URL || "http://localhost:3000",
              publisher: { "@type": "Organization", name: "Savan LLC" },
            }).replaceAll("<", "\\u003c"),
          }}
        />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <Link className="brand" href="/">
            {name}
            <small>AI developments, tools & pricing</small>
          </Link>
          <ReaderNav showLearn={learningPreviewAllowed()} />
        </header>
        {reviewRequested() && (
          <aside className="demo-notice" aria-label="Private review mode">
            <strong>PRIVATE REVIEW — read-only</strong>
            <span>
              Learn content is unreviewed draft material. Demo releases, prices
              and products are fictional. Signup and all external services are
              disabled.
            </span>
          </aside>
        )}
        {!reviewRequested() && <DemoNotice />}
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div>
            <b>{name}</b>
            <p>AI developments explained for technical decisions.</p>
            <small>Temporary project name · Brand approval pending</small>
          </div>
          <div>
            <b>Explore</b>
            <Link href="/releases">Latest developments</Link>
            <Link href="/products">Models &amp; Tools</Link>
            <Link href="/search">Search</Link>
            <Link href="/compare">Compare coding tools</Link>
            <Link href="/pricing">Pricing observations</Link>
            <Link href="/research">Research</Link>
            <Link href="/decisions">Saved decisions</Link>
            <Link href="/topics">Topics</Link>
          </div>
          <div>
            <b>Information & privacy</b>
            <Link href="/plans">Project offering preview</Link>
            <Link href="/sponsor">Sponsorship and launch information</Link>
            {!reviewRequested() && (
              <Link href="/contribute">Contributor program information</Link>
            )}
            {[
              "privacy",
              "terms",
              "affiliate-disclosure",
              "advertising-disclosure",
              "contact",
            ].map((x) => (
              <Link key={x} href={"/policies/" + x}>
                {x.replaceAll("-", " ")}
              </Link>
            ))}
            {!reviewRequested() && (
              <>
                <Link href="/newsletter">Subscription availability</Link>
                <Link href="/newsletter/manage">
                  Manage an existing subscription
                </Link>
              </>
            )}
          </div>
        </footer>
      </body>
    </html>
  );
}
