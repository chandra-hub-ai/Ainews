import Link from "next/link";
import { jsonLd, releaseStructuredData } from "@/lib/seo";
import { releases } from "@/lib/content";
export default async function ContributionArticle({
  release: r,
}: {
  release: Record<string, any>;
}) {
  const { document: d, author: a } = r.contribution;
  const structured = releaseStructuredData(
    r,
    process.env.APP_URL || "http://localhost:3000",
  );
  const related = (await releases(r.category))
    .filter((item) => item.id !== r.id)
    .slice(0, 2);
  return (
    <article className="page prose">
      {structured && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(structured) }}
        />
      )}
      {r.is_demo && (
        <aside className="notice">
          SYNTHETIC CONTRIBUTOR FIXTURE — no real author, submission or
          publication is claimed.
        </aside>
      )}
      <p className="eyebrow">
        {d.is_sponsored ? "Sponsored contributed" : "Contributed"}{" "}
        {d.kind.toLowerCase()} · {r.category}
      </p>
      <h1>{r.title}</h1>
      <p>
        By <Link href={"/authors/" + a.slug}>{a.name}</Link> · Published{" "}
        {new Date(r.published_at).toISOString().slice(0, 10)}
      </p>
      <p className="lede">{r.summary}</p>
      <div className="contribution-body">{d.body}</div>
      <h2>Disclosures</h2>
      <p>Relevant affiliations: {d.affiliations || "None declared"}</p>
      <p>Commercial interests: {d.conflicts}</p>
      <p>AI assistance: {d.ai_disclosure}</p>
      <p>
        Author-provided statements and views; declarations do not establish
        independent verification.
      </p>
      {d.previous_url && (
        <p>
          Previously published:{" "}
          <a href={d.previous_url} rel="nofollow noopener noreferrer">
            Original publication
          </a>
        </p>
      )}
      <h2>References</h2>
      <ol>
        {d.references.map((url: string) => (
          <li key={url}>
            <a href={url} rel="nofollow noopener noreferrer">
              {url}
            </a>
          </li>
        ))}
      </ol>
      <h2>Related reading</h2>
      <ul>
        {related.map((item) => (
          <li key={item.id}>
            <Link href={"/releases/" + item.slug}>{item.title}</Link>
          </li>
        ))}
      </ul>
      <p>
        <Link href={"/topics/" + r.category.toLowerCase().replaceAll(" ", "-")}>
          Explore this topic
        </Link>{" "}
        · <Link href="/releases">Latest reading</Link>
      </p>
      <p>
        <Link href="/contribute">
          Contributor process and authenticated correction/withdrawal
          information
        </Link>
      </p>
    </article>
  );
}
