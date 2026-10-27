import { admin } from "@/lib/security";
import { notFound } from "next/navigation";
import { learningPreviewAllowed } from "@/lib/learning/visibility";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
export async function requireLearningPreview() {
  try {
    await admin();
  } catch {
    notFound();
  }
  if (!learningPreviewAllowed()) notFound();
}
export async function draftMetadata(
  title: string,
  path: string,
  description: string,
) {
  let authorized = false;
  try {
    await admin();
    authorized = true;
  } catch {}
  return {
    ...pageMetadata(
      authorized && learningPreviewAllowed()
        ? title + " — local draft"
        : "Unavailable page",
      authorized && learningPreviewAllowed()
        ? description
        : "This page is unavailable.",
      path,
    ),
    robots: { index: false, follow: false },
  };
}
export function DraftSources({ related = [] }: { related?: string[] }) {
  return (
    <section className="article-section">
      <h2>Sources and review status</h2>
      <p>
        <strong>
          Original local draft · Needs editorial and source review.
        </strong>{" "}
        No external reference has been checked for this material. This is not
        verified reporting or a standards claim.
      </p>
      <p>
        Internal context is available in the existing{" "}
        <Link href="/analysis/choose-a-coding-assistant">
          coding-assistant evaluation guide
        </Link>{" "}
        and <Link href="/analysis/read-ai-pricing">cost-planning guide</Link>.
        These are editorial frameworks, not independent evidence for every
        definition.
      </p>
      {related.length > 0 && (
        <ul>
          {related.map((path) => (
            <li key={path}>
              <Link href={path}>
                {path.startsWith("/topics/")
                  ? "Explore related topic: " +
                    path.split("/").at(-1)?.replaceAll("-", " ")
                  : "Continue: " +
                    path
                      .split("/")
                      .filter(Boolean)
                      .at(-1)
                      ?.replaceAll("-", " ")}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
