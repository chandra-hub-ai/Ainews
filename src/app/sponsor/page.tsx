import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
export const metadata = {
  ...pageMetadata(
    "Sponsorship and launch information",
    "Disclosed distribution proposals with editorial independence. No booking or checkout is open.",
    "/sponsor",
  ),
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <div className="page prose">
      <h1>Support useful work. Keep the evidence independent.</h1>
      <p>
        Proposed sponsorship and launch packages cover clearly labeled
        distribution, not a favorable review, ranking or recommendation. No
        reach or revenue is guaranteed.
      </p>
      <p>
        Inquiries, agreed bookings, recorded payments and delivery are separate.
        Public bookings, inquiry collection, checkout and outreach remain closed
        pending owner terms and approval.
      </p>
      <h2>Free editorial consideration</h2>
      <p>
        Relevant products can be considered through the same evidence and
        editorial standards without purchasing distribution. The contributor
        program is currently closed.
      </p>
      <Link href="/contribute">Editorial participation information →</Link>
      {" · "}
      <Link href="/policies/advertising-disclosure">
        Disclosure policy draft →
      </Link>
    </div>
  );
}
