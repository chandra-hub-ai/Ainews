import Link from "next/link";
export default function NotFound() {
  return (
    <div className="page prose">
      <h1>This page is unavailable</h1>
      <p>
        The address may be incorrect, or the content may no longer be published.
        You do not need an account to read available public content.
      </p>
      <div className="card-links">
        <Link href="/releases">Latest developments →</Link>
        <Link href="/products">Browse tools →</Link>
        <Link href="/topics">Explore topics →</Link>
      </div>
    </div>
  );
}
