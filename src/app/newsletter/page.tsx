import Link from "next/link";
import Signup from "./Signup";
import { signupEnabled } from "@/lib/release-controls";
import { Breadcrumbs } from "../Reader";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Subscription availability",
  alternates: { canonical: "/newsletter" },
};
export default function Page() {
  const enabled = signupEnabled();
  return (
    <div className="page prose">
      <Breadcrumbs items={[{ label: "Subscriptions" }]} />
      <h1>
        {enabled
          ? "Choose your newsletter topics"
          : "New signups are not available"}
      </h1>
      {enabled ? (
        <>
          <p className="lede">
            Choose your topics. A subscription becomes active only after email
            confirmation; delivery depends on the service's availability.
          </p>
          <Signup />
        </>
      ) : (
        <div className="notice">
          <p>
            We are not collecting new email addresses here. An interest list is
            being planned and is not open yet.
          </p>
          <p>
            You can read all public articles, tool profiles and pricing
            observations without subscribing.
          </p>
        </div>
      )}
      <p>
        <Link href="/releases">Read the latest developments →</Link>
      </p>
      <h2>Already subscribed?</h2>
      <p>
        <Link href="/newsletter/manage">
          Manage your preferences or unsubscribe →
        </Link>
      </p>
      <p>
        Existing private management links remain usable. If email delivery is
        disabled, requesting a new link will not send real email.
      </p>
    </div>
  );
}
