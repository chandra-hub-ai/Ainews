import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "../db";
import { admin } from "../security";
import { requirePublicationEnabled } from "../release-controls";
import {
  bundleSchema,
  documentDigest,
  priority,
  type OfflineDocument,
} from "./schema";
// Callers are admin HTTP handlers or explicit local CLI. Preview reads enforce auth again below.
export async function previewBundle(value: unknown, actor: string) {
  const b = bundleSchema.parse(value);
  return transaction(async (c) => {
    const rows = (
      await c.query(
        "SELECT d.*,r.digest,r.document previous_document FROM offline_documents d LEFT JOIN offline_revisions r ON r.id=d.candidate_id ORDER BY d.id",
      )
    ).rows;
    const known = new Set([
      ...rows.map((r) => r.id),
      ...b.documents.map((d) => d.id),
    ]);
    const report = b.documents.map((d) => {
      const old = rows.find((r) => r.id === d.id),
        slug = rows.find((r) => r.slug === d.slug && r.id !== d.id);
      const conflict = Boolean(
        slug ||
        (old &&
          (old.kind !== d.kind ||
            old.synthetic !== d.synthetic ||
            old.slug !== d.slug ||
            (old.digest !== documentDigest(d) &&
              d.previous_revision !== old.candidate_id))),
      );
      const missing = d.related.filter((id) => !known.has(id));
      return {
        id: d.id,
        slug: d.slug,
        title: d.title,
        state: conflict
          ? "conflict"
          : missing.length
            ? "invalid"
            : old?.digest === documentDigest(d)
              ? "unchanged"
              : old
                ? "replacement draft"
                : "addition",
        changes: Object.keys(d)
          .filter(
            (k) =>
              JSON.stringify((old?.previous_document || {})[k]) !==
              JSON.stringify((d as any)[k]),
          )
          .map((k) => ({
            field: k,
            before:
              JSON.stringify((old?.previous_document || {})[k])?.slice(
                0,
                200,
              ) || "absent",
            after: JSON.stringify((d as any)[k])?.slice(0, 200),
          })),
        gaps: d.gaps,
        missing_relationships: missing,
        related: d.related,
        priority: priority(d),
        visibility: "private draft; review is not release",
        previous_candidate: old?.candidate_id || null,
        released_unchanged: old?.released_id || null,
      };
    });
    const id = randomUUID();
    await c.query(
      "INSERT INTO offline_imports(id,actor,payload,digest,preview) VALUES($1,$2,$3,$4,$5)",
      [id, actor, JSON.stringify(b), documentDigest(b), JSON.stringify(report)],
    );
    return { id, report };
  });
}
export async function applyBundle(id: string, actor: string) {
  z.uuid().parse(id);
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(812020)");
    const batch = (
      await c.query("SELECT * FROM offline_imports WHERE id=$1 FOR UPDATE", [
        id,
      ])
    ).rows[0];
    if (!batch || batch.actor !== actor) throw Error("Import unavailable");
    if (batch.state === "applied") return { id, unchanged: true };
    if (batch.state !== "preview") throw Error("Import cannot be applied");
    if (
      batch.preview.some((p: any) => ["invalid", "conflict"].includes(p.state))
    )
      throw Error(
        "Resolve conflicts or missing relationships in a new dry run",
      );
    const b = bundleSchema.parse(batch.payload);
    for (const p of batch.preview) {
      const old = (
        await c.query(
          "SELECT * FROM offline_documents WHERE id=$1 OR slug=$2 FOR UPDATE",
          [p.id, p.slug],
        )
      ).rows;
      if (
        old.length &&
        (old[0].id !== p.id || old[0].candidate_id !== p.previous_candidate)
      )
        throw Error("State changed; create a fresh dry run");
    }
    for (const d of b.documents) {
      const p = batch.preview.find((p: any) => p.id === d.id);
      if (p.state === "unchanged") continue;
      const clash = (
        await c.query("SELECT 1 FROM offline_revisions WHERE id=$1", [
          d.revision_id,
        ])
      ).rowCount;
      if (clash) throw Error("Revision identity already exists");
      await c.query(
        "INSERT INTO offline_documents(id,kind,slug,synthetic) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING",
        [d.id, d.kind, d.slug, d.synthetic],
      );
      await c.query(
        "INSERT INTO offline_revisions(id,document_id,document,digest,import_id,actor) VALUES($1,$2,$3,$4,$5,$6)",
        [d.revision_id, d.id, JSON.stringify(d), documentDigest(d), id, actor],
      );
      await c.query(
        "UPDATE offline_documents SET candidate_id=$2,version=version+1 WHERE id=$1",
        [d.id, d.revision_id],
      );
    }
    await c.query("UPDATE offline_imports SET state='applied' WHERE id=$1", [
      id,
    ]);
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,'offline_import',$2,$3)",
      [actor, id, JSON.stringify(batch.preview)],
    );
    return { id, applied: true };
  });
}
export async function rollbackBundle(id: string, actor: string) {
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(812020)");
    const b = (
      await c.query(
        "SELECT * FROM offline_imports WHERE id=$1 AND actor=$2 AND state='applied' FOR UPDATE",
        [z.uuid().parse(id), actor],
      )
    ).rows[0];
    if (!b) throw Error("Applied import unavailable");
    for (const p of b.preview) {
      if (p.state === "unchanged") continue;
      const r = (
        await c.query(
          "SELECT * FROM offline_documents WHERE id=$1 FOR UPDATE",
          [p.id],
        )
      ).rows[0];
      const imported = b.payload.documents.find((d: any) => d.id === p.id);
      if (
        r.candidate_id !== imported.revision_id ||
        r.released_id === imported.revision_id
      )
        throw Error("Later edits or release prevent rollback");
      await c.query(
        "UPDATE offline_documents SET candidate_id=$2,version=version+1 WHERE id=$1",
        [p.id, p.previous_candidate],
      );
    }
    await c.query(
      "UPDATE offline_imports SET state='rolled_back' WHERE id=$1",
      [id],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'offline_rollback',$2)",
      [actor, id],
    );
    return { rolled_back: true };
  });
}
export async function reviewRevision(
  id: string,
  actor: string,
  permission: "unknown" | "allowed" | "restricted",
  note: string,
) {
  const rationale = note.trim();
  if (
    !["unknown", "allowed", "restricted"].includes(permission) ||
    rationale.length < 20 ||
    rationale.length > 1500
  )
    throw Error("Review permission and a meaningful rationale required");
  return transaction(async (c) => {
    const previous = (
      await c.query(
        "SELECT review FROM offline_revisions WHERE id=$1 FOR UPDATE",
        [z.uuid().parse(id)],
      )
    ).rows[0];
    if (!previous) throw Error("Revision unavailable");
    const review = {
      state: "approved",
      permission,
      actor,
      note: rationale,
      reviewed_at: new Date().toISOString(),
    };
    await c.query("UPDATE offline_revisions SET review=$2 WHERE id=$1", [
      id,
      JSON.stringify(review),
    ]);
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,'offline_review',$2,$3)",
      [actor, id, JSON.stringify({ before: previous.review, after: review })],
    );
  });
}
export async function releaseRevision(id: string, actor: string) {
  requirePublicationEnabled();
  return transaction(async (c) => {
    const r = (
      await c.query(
        "SELECT r.*,d.synthetic FROM offline_revisions r JOIN offline_documents d ON d.id=r.document_id WHERE r.id=$1 FOR UPDATE OF d",
        [z.uuid().parse(id)],
      )
    ).rows[0];
    if (
      !r ||
      r.synthetic ||
      r.review.state !== "approved" ||
      r.review.permission !== "allowed" ||
      r.document.gaps.length ||
      !r.document.claims.length ||
      r.document.claims.some((x: any) => !x.verified_on || !x.sources.length)
    )
      throw Error("Verified claim evidence, permission and review required");
    await c.query(
      "UPDATE offline_documents SET released_id=$2,withdrawn=false WHERE id=$1",
      [r.document_id, id],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity) VALUES($1,'offline_release',$2)",
      [actor, id],
    );
  });
}
export async function withdrawDocument(id: string, actor: string) {
  await db().query("UPDATE offline_documents SET withdrawn=true WHERE id=$1", [
    z.uuid().parse(id),
  ]);
  await db().query(
    "INSERT INTO audit(actor,action,entity) VALUES($1,'offline_withdraw',$2)",
    [actor, id],
  );
}
export async function readDocuments(
  options: {
    preview?: boolean;
    kind?: string;
    kinds?: string[];
    slugs?: string[];
    ids?: string[];
    slug?: string;
    page?: number;
  } = {},
) {
  if (options.preview) await admin();
  const page = Math.max(1, Math.min(100000, Math.floor(options.page || 1)));
  return (
    await db().query(
      `SELECT d.id,d.kind,d.slug,d.candidate_id,d.released_id,r.document,r.review,r.digest FROM offline_documents d JOIN offline_revisions r ON r.id=CASE WHEN $1 THEN d.candidate_id ELSE d.released_id END WHERE d.synthetic=false AND ($1 OR (NOT d.withdrawn AND r.review->>'state'='approved' AND r.review->>'permission'='allowed')) AND ($2::text IS NULL OR d.kind=$2) AND ($3::text IS NULL OR d.slug=$3) AND (cardinality($5::text[])=0 OR d.kind=ANY($5::text[])) AND (cardinality($6::text[])=0 OR d.slug=ANY($6::text[])) AND (cardinality($7::uuid[])=0 OR d.id=ANY($7::uuid[])) ORDER BY d.slug,d.id LIMIT 25 OFFSET $4`,
      [
        !!options.preview,
        options.kind || null,
        options.slug || null,
        (page - 1) * 25,
        options.kinds || [],
        options.slugs || [],
        options.ids || [],
      ],
    )
  ).rows as {
    id: string;
    kind: string;
    slug: string;
    candidate_id: string;
    released_id: string | null;
    document: OfflineDocument;
    review: any;
    digest: string;
  }[];
}
