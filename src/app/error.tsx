"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page">
      <h1>Temporarily unavailable.</h1>
      <p>We could not load this page. Please try again shortly.</p>
      <button onClick={reset}>Try again</button>
      <p>
        <a href="/releases">Browse latest developments</a>
        {" · "}
        <a href="/products">Browse tools</a>
      </p>
    </div>
  );
}
