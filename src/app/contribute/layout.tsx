export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default function ContributorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
