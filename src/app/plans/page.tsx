import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
export const metadata = {
  ...pageMetadata(
    "Decision projects — proposal",
    "A proposed project workspace for revisiting evidence and decisions. Pricing and checkout are not available.",
    "/plans",
  ),
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <div className="page prose">
      <h1>A decision you can revisit.</h1>
      <p className="lede">
        Explore evidence, compare alternatives and export your first useful
        decision brief for free.
      </p>
      <h2>Proposed project workspace</h2>
      <p>
        Persistent private decisions, version history, owner review tasks and
        relevant change tracking are prepared for local evaluation. Expanded
        scenarios remain planned rather than a purchased feature.
      </p>
      <p>
        <strong>Commercial preview.</strong> Pricing is an owner-reviewed
        hypothesis, not a published offer. Checkout, billing and public reader
        registration are disabled. Synthetic preview entitlements are not paid
        subscriptions.
      </p>
      <Link href="/decide">Prepare a free decision brief →</Link>
      {" · "}
      <Link href="/decisions">Private workspace availability →</Link>
    </div>
  );
}
