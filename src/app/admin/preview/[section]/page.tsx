import Link from "next/link";
import { notFound } from "next/navigation";
import { admin } from "@/lib/security";
import { readDocuments } from "@/lib/offline/store";
import { searchContent } from "@/lib/offline/search";
import Review from "../../offline/Review";
import { formatAmount } from "@/lib/format";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Owner draft preview",
  robots: { index: false, follow: false },
};
function Body({ text }: { text: string }) {
  return (
    <div className="contribution-body">
      {text.split(/\n\n+/).map((p, i) =>
        p.startsWith("## ") ? (
          <h3 key={i}>{p.slice(3)}</h3>
        ) : (
          <p key={i} style={{ whiteSpace: "pre-wrap" }}>
            {p}
          </p>
        ),
      )}
    </div>
  );
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <h1>Editor sign-in required</h1>
        <Link href="/admin">Sign in with your named editor account</Link>
      </div>
    );
  }
  const { section } = await params,
    p = { ...(await searchParams) };
  const requestedPage = Number(p.page || 1);
  const page = Number.isFinite(requestedPage)
    ? Math.max(1, Math.min(100000, Math.floor(requestedPage)))
    : 1;
  p.page = String(page);
  if (section === "item" && !p.slug) notFound();
  if (
    !["home", "tools", "compare", "learn", "search", "item"].includes(section)
  )
    notFound();
  const kinds = ["tools", "compare"].includes(section)
    ? ["tool", "model"]
    : section === "learn"
      ? ["glossary", "guide", "path"]
      : [];
  const kind = kinds.includes(p.kind || "") ? p.kind : undefined;
  const rows =
    section === "search"
      ? (
          await searchContent({
            q: p.q || "",
            kind: p.kind,
            topic: p.topic,
            page,
            preview: true,
          })
        ).rows
      : await readDocuments({
          preview: true,
          kind,
          kinds,
          slugs:
            section === "compare"
              ? ([p.left, p.right, p.third].filter(Boolean) as string[])
              : undefined,
          slug: section === "item" ? p.slug : undefined,
          page: section === "item" ? 1 : page,
        });
  if (section === "item" && !rows.length) notFound();
  const choices =
    section === "compare"
      ? await readDocuments({ preview: true, kinds: ["tool", "model"] })
      : [];
  const related =
    section === "item" && (rows[0] as any)?.document?.related.length
      ? await readDocuments({
          preview: true,
          ids: (rows[0] as any).document.related,
        })
      : [];
  const listed = rows.filter(
    (r: any) => !kinds.length || kinds.includes(r.kind),
  );
  return (
    <div className="page prose owner-preview">
      <aside className="compact-notice">
        <strong>PRIVATE DRAFT PREVIEW</strong> · Genuine names and original
        learning drafts; claims and permissions may be unresolved. No
        publication or live fetching.
      </aside>
      <nav aria-label="Owner draft sections">
        {["home", "tools", "compare", "learn", "search"].map((s) => (
          <Link key={s} href={"/admin/preview/" + s}>
            {s === "home"
              ? "Overview"
              : s === "tools"
                ? "Tools & models"
                : s === "learn"
                  ? "Learn"
                  : s === "search"
                    ? "Search"
                    : "Compare"}{" "}
          </Link>
        ))}
      </nav>
      <h1>
        {section === "home"
          ? "Review the retained content"
          : section === "item"
            ? "Draft reading"
            : section === "tools"
              ? "Tools & models"
              : section === "compare"
                ? "Compare draft profiles"
                : section === "learn"
                  ? "Learning drafts"
                  : "Search genuine drafts"}
      </h1>
      {section === "search" && (
        <form method="get">
          <label>
            Search drafts
            <input name="q" defaultValue={p.q || ""} />
          </label>
          <label>
            Type
            <select name="kind" defaultValue={p.kind || ""}>
              <option value="">All types</option>
              {[
                "update",
                "analysis",
                "tool",
                "model",
                "pricing",
                "glossary",
                "guide",
                "path",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Topic
            <input name="topic" defaultValue={p.topic || ""} />
          </label>
          <button>Search local drafts</button>
        </form>
      )}
      {section === "learn" && (
        <form method="get">
          <label>
            Learning type
            <select name="kind" defaultValue={kind || ""}>
              <option value="">Glossary, guides and paths</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <button>Filter</button>
        </form>
      )}
      {section === "compare" ? (
        <>
          <p>
            Choose two or three genuine draft tools or models. Sources are
            retained, not reverified; missing prices are unknown.
          </p>
          <form method="get">
            {["left", "right", "third"].map((k, i) => (
              <label key={k}>
                {i + 1}. Draft profile
                <select name={k} defaultValue={p[k] || ""}>
                  <option value="">Choose a profile</option>
                  {choices.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.document.title} · {c.kind}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button>Compare drafts</button>
          </form>
          <div
            className="tablewrap"
            tabIndex={0}
            role="region"
            aria-label="Draft comparison"
          >
            <table>
              <thead>
                <tr>
                  <th>Attribute</th>
                  {listed
                    .filter(
                      (r: any) =>
                        ["tool", "model"].includes(r.kind) &&
                        [p.left, p.right, p.third].includes(r.slug),
                    )
                    .map((r: any) => (
                      <th key={r.id}>{r.document.title}</th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {[
                  "kind",
                  "summary",
                  "body",
                  "pricing",
                  "observed_on",
                  "gaps",
                ].map((key) => (
                  <tr key={key}>
                    <th scope="row">
                      {key === "body" ? "Capabilities and limits" : key}
                    </th>
                    {listed
                      .filter(
                        (r: any) =>
                          ["tool", "model"].includes(r.kind) &&
                          [p.left, p.right, p.third].includes(r.slug),
                      )
                      .slice(0, 3)
                      .map((r: any) => (
                        <td key={r.id}>
                          {key === "kind"
                            ? r.kind
                            : key === "observed_on"
                              ? r.document.sources
                                  .map((s: any) => s.observed_on || "Unknown")
                                  .join(", ")
                              : key === "pricing"
                                ? r.document.attributes.pricing ||
                                  "Unknown — no approved current amount"
                                : key === "gaps"
                                  ? r.document.gaps.join(" ")
                                  : r.document[key]}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        listed.map((r: any) => {
          const d = r.document;
          return (
            <article className="reader-section" key={r.id || r.key}>
              <small>
                {r.kind} · Private draft {r.review?.state || ""}
              </small>
              <h2>
                {section === "item" ? (
                  d.title
                ) : (
                  <Link href={r.href || "/admin/preview/item?slug=" + r.slug}>
                    {d?.title || r.title}
                  </Link>
                )}
              </h2>
              <p>{d?.summary || r.summary}</p>
              {section === "item" && d && (
                <>
                  <Body text={d.body} />
                  {d.kind === "pricing" && (
                    <p>
                      Historical amount:{" "}
                      {d.attributes.amount === null
                        ? "Unknown"
                        : formatAmount(d.attributes.amount)}{" "}
                      {d.attributes.currency} / {d.attributes.unit}. Not a
                      current quote.
                    </p>
                  )}
                  <h3>Claims and citations</h3>
                  {!d.claims.length && (
                    <p>
                      No source-backed claims are mapped for this locally
                      authored draft. Human review is still required.
                    </p>
                  )}
                  {d.claims.map((claim: any) => (
                    <section key={claim.id}>
                      <p>{claim.text}</p>
                      <p>
                        Source references: {claim.sources.join(", ") || "None"}{" "}
                        · Verification recorded:{" "}
                        {claim.verified_on || "Not verified"}
                      </p>
                      <p>{claim.limitations}</p>
                    </section>
                  ))}
                  <h3>Evidence gaps</h3>
                  <ul>
                    {d.gaps.map((g: string) => (
                      <li key={g}>{g}</li>
                    ))}
                  </ul>
                  <h3>Retained evidence</h3>
                  {d.sources.map((s: any) => (
                    <section key={s.id}>
                      <p>
                        Source {s.id} · {s.publisher} · Published{" "}
                        {s.published_on || "Unknown"}; observed{" "}
                        {s.observed_on || "Unknown"} · {s.attribution}
                      </p>
                      <p>{s.restrictions}</p>
                      <blockquote>
                        {s.excerpt ||
                          "No archived excerpt retained for this source."}
                      </blockquote>
                      <p>{s.url}</p>
                    </section>
                  ))}
                  <h3>Related reading</h3>
                  <ul>
                    {related.map((link) => (
                      <li key={link.id}>
                        <Link href={"/admin/preview/item?slug=" + link.slug}>
                          {link.document.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {!related.length && <p>No related draft is available.</p>}
                  <Review id={d.revision_id} initial={r.review} />
                </>
              )}
            </article>
          );
        })
      )}
      {!listed.length && (
        <p>
          No matching genuine drafts. Import the retained local bundle through{" "}
          <Link href="/admin/offline">Offline editorial imports</Link>;
          synthetic samples are excluded.
        </p>
      )}
      {!["item", "compare"].includes(section) && (
        <p>
          {page > 1 && (
            <Link
              href={
                "?" +
                new URLSearchParams({
                  ...(Object.fromEntries(
                    Object.entries(p).filter(([, v]) => v !== undefined),
                  ) as Record<string, string>),
                  page: String(Math.max(1, Number(p.page || 1) - 1)),
                })
              }
            >
              Previous page
            </Link>
          )}
          {page > 1 &&
            listed.length >= (section === "search" ? 20 : 25) &&
            " · "}
          {listed.length >= (section === "search" ? 20 : 25) &&
            page < 100000 && (
              <Link
                href={
                  "?" +
                  new URLSearchParams({
                    ...(Object.fromEntries(
                      Object.entries(p).filter(([, v]) => v !== undefined),
                    ) as Record<string, string>),
                    page: String(Number(p.page || 1) + 1),
                  })
                }
              >
                Next page
              </Link>
            )}
        </p>
      )}
      <Link href="/admin/offline">Import and review ledger →</Link>
    </div>
  );
}
