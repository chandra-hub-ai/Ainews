import { admin } from "@/lib/security";
import Link from "next/link";
import { learningGuides } from "@/lib/learning/content";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import LearnNav from "./LearnNav";
export const dynamic = "force-dynamic";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const owner = await admin().catch(() => null);
  if (!learningPreviewAllowed() || !owner)
    return <div className="page learn-shell">{children}</div>;
  return (
    <div className="page learn-shell">
      <aside className="notice" aria-label="Learning draft preview">
        <strong>LOCAL LEARNING PREVIEW — unreviewed drafts</strong>
        <p>
          No external sources, reports or standards have been verified for these
          drafts. This preview is unavailable outside safe loopback demo mode
          and is excluded from public discovery and sitemaps.
        </p>
        <div className="card-links">
          <Link href="/admin/preview/search">Search local drafts</Link>
          <Link href="/learn/inventory">Coverage and review inventory</Link>
          <Link href="/releases">Return to Latest</Link>
        </div>
      </aside>
      <LearnNav
        guideAreas={Object.fromEntries(
          learningGuides.map((g) => [g.slug, g.area]),
        )}
      />
      <div className="learn-content">{children}</div>
    </div>
  );
}
