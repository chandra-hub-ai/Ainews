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
      <h1>Confirm your subscription</h1>
      <Manage token={token || ""} confirm={true} />
    </div>
  );
}
