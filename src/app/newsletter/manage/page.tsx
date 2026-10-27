import RequestLink from "./Request";
import Manage from "../manage/Manage";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="page prose">
      <h1>Your subscription</h1>
      <p>
        Use your private link to change preferences, unsubscribe or request
        deletion. This page manages existing subscriptions; it does not sign you
        up.
      </p>
      {!token && process.env.EMAIL_ENABLED !== "true" && (
        <div className="notice">
          Email delivery is disabled. A request for a new management link will
          not send real email. If you already have a private link, use that link
          instead.
        </div>
      )}
      {token ? <Manage token={token} confirm={false} /> : <RequestLink />}
    </div>
  );
}
