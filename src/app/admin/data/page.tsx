import SubjectForm from "./SubjectForm";
import Link from "next/link";
import { admin } from "@/lib/security";
import { db } from "@/lib/db";
import { stale, digest } from "@/lib/data/store";
import { ImportForm, ReviewForm } from "./Forms";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Data & Comparisons — editorial review",
  robots: { index: false, follow: false },
};
export default async function Page() {
  try {
    await admin();
  } catch {
    return (
      <div className="page">
        <h1>Editor sign-in required</h1>
        <Link href="/admin">Sign in</Link>
      </div>
    );
  }
  const subjects = (
    await db().query("SELECT * FROM data_subjects ORDER BY kind,id LIMIT 50")
  ).rows;
  const entities = (
    await db().query(
      "SELECT * FROM products WHERE data_identity IS NOT NULL ORDER BY slug LIMIT 50",
    )
  ).rows;
  const imports = (
    await db().query(
      "SELECT id,actor,connector,state,preview,outcome,created_at FROM data_imports ORDER BY created_at DESC LIMIT 20",
    )
  ).rows;
  return (
    <div className="page prose">
      <h1>Data &amp; Comparisons</h1>
      <p>
        One catalog for models and tools. Evidence review and display
        permissions are separate. No fetching or publication occurs here.
      </p>
      <ImportForm />
      <h2>Separate provider, endpoint and subscription-plan contexts</h2>
      <p>
        These are not models or packaged tools. No prices are duplicated here
        and no endpoint URL is called. New and edited contexts remain pending.
      </p>
      <SubjectForm
        initial={{
          kind: "provider",
          name: "",
          product_slug: null,
          provider_id: null,
          model_version_id: null,
          url: null,
          billing_basis: "Not established",
          conditions: "Not established",
          provenance: {
            publisher: "",
            url: "",
            evidence_type: "vendor claim",
            published_on: null,
            observed_on: new Date().toISOString().slice(0, 10),
            source_id: null,
            content_version: null,
            excerpt: "",
            attribution: "",
            restrictions: "Unknown; permission review required",
          },
          is_demo: false,
        }}
      />
      {subjects.map((subject) => (
        <details key={subject.id}>
          <summary>
            {subject.kind}: {subject.record.name} · {subject.review.state}
          </summary>
          <SubjectForm
            initial={{ ...subject.record, id: subject.id }}
            version={subject.version}
          />
          <ReviewForm
            kind="subject"
            id={subject.id}
            expected={digest(subject)}
          />
        </details>
      ))}
      <h2>Entity and evidence review</h2>
      {entities.map((e) => (
        <section key={e.slug}>
          <h3>
            {e.record.name} — {e.data_identity.type}
          </h3>
          <p>
            {e.slug} · Stable ID {e.data_identity.id} · Exact version:{" "}
            {e.data_identity.exact_version || "Not established"}
          </p>
          {e.is_demo && <strong>SYNTHETIC LOCAL DEMO</strong>}
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify(
              {
                profile: e.record,
                identity: e.data_identity,
                review: e.data_review,
              },
              null,
              2,
            )}
          </pre>
          <ReviewForm kind="entity" id={e.slug} expected={digest(e)} />
          <Observations slug={e.slug} />
        </section>
      ))}
      <h2>Import outcomes</h2>
      {imports.map((i) => (
        <details key={i.id}>
          <summary>
            {i.created_at.toISOString()} · {i.actor} · {i.state}
          </summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify(i, null, 2)}
          </pre>
        </details>
      ))}
    </div>
  );
}
async function Observations({ slug }: { slug: string }) {
  const rows = (
    await db().query(
      "SELECT * FROM data_observations WHERE entity_slug=$1 ORDER BY created_at DESC,id LIMIT 200",
      [slug],
    )
  ).rows;
  return (
    <>
      {rows.map((o) => (
        <details key={o.id}>
          <summary>
            {o.payload.kind} · {o.payload.key} · {o.review.state} /{" "}
            {o.review.permission} ·{" "}
            {stale(o.payload) ? "STALE" : "Dated observation"}
          </summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {JSON.stringify({ evidence: o.payload, review: o.review }, null, 2)}
          </pre>
          <ReviewForm kind="observation" id={o.id} expected={digest(o)} />
        </details>
      ))}
    </>
  );
}
