import { randomUUID, createHash } from "node:crypto";
import { db, configured, transaction } from "../db";
import {
  publicationEnabled,
  requirePublicationEnabled,
} from "../release-controls";
import { reviewRequested } from "../review-policy";
import {
  entrySchema,
  parseImport,
  reviewSchema,
  type Entry,
  type Observation,
  type Identity,
  type Review,
  type DataConnector,
} from "./schema";
const canonical = (v: unknown): string =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : "{" +
        Object.keys(v)
          .sort()
          .map(
            (k) =>
              JSON.stringify(k) +
              ":" +
              canonical((v as Record<string, unknown>)[k]),
          )
          .join(",") +
        "}";
export const digest = (v: unknown) =>
  createHash("sha256").update(canonical(v)).digest("hex");
export function dataPreviewAllowed() {
  try {
    const u = new URL(process.env.DATABASE_URL || "");
    return (
      !reviewRequested() &&
      process.env.NODE_ENV !== "production" &&
      process.env.DATA_LOCAL_PREVIEW === "true" &&
      ["127.0.0.1", "localhost"].includes(u.hostname) &&
      ["/discovery_data_test", "/discovery_product_test"].includes(u.pathname)
    );
  } catch {
    return false;
  }
}
export function stale(o: Observation, now = Date.now()) {
  return (
    now - Date.parse(o.provenance.observed_on) >
    (o.kind === "pricing" ? 7 : 90) * 86400000
  );
}
export function eligible(review: Review, demo: boolean) {
  return (
    !demo &&
    review.state === "approved" &&
    review.permission === "allowed" &&
    Boolean(review.actor && review.reviewed_on)
  );
}
export function entityReleased(review: Review, now = Date.now()) {
  return Boolean(
    review.released_on &&
    Number.isFinite(Date.parse(review.released_on)) &&
    Date.parse(review.released_on) <= now,
  );
}
function observationConflict(a: Observation, b: Observation) {
  if (
    a.key === b.key ||
    a.replaces ||
    a.conditions !== b.conditions ||
    a.applicable_version !== b.applicable_version ||
    a.provenance.observed_on !== b.provenance.observed_on
  )
    return false;
  if (a.kind === "pricing" && b.kind === "pricing")
    return (
      a.value_state === "known" &&
      b.value_state === "known" &&
      a.plan === b.plan &&
      a.unit === b.unit &&
      a.currency === b.currency &&
      a.component === b.component &&
      a.provider === b.provider &&
      a.region === b.region &&
      a.amount !== b.amount
    );
  if (a.kind === "capability" && b.kind === "capability")
    return (
      a.capability === b.capability &&
      a.limitation === b.limitation &&
      a.support !== "not established" &&
      b.support !== "not established" &&
      a.support !== b.support
    );
  return false;
}
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
async function audit(
  c: import("pg").PoolClient,
  actor: string,
  action: string,
  entity: string,
  details: unknown,
) {
  await c.query(
    "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
    [actor, action, entity, JSON.stringify(details)],
  );
}
async function inspect(
  entries: ReturnType<typeof parseImport>,
  c: Pick<import("pg").PoolClient, "query">,
) {
  const products = (
    await c.query("SELECT slug,record,data_identity FROM products")
  ).rows;
  const result = [];
  const seenSlugs = new Set<string>(),
    seenIds = new Set<string>();
  for (const item of entries) {
    if (!item.entry) {
      result.push({ index: item.index, state: "rejected", note: item.error });
      continue;
    }
    const e = item.entry;
    if (seenSlugs.has(e.profile.slug) || seenIds.has(e.identity.id)) {
      result.push({
        index: item.index,
        state: "rejected",
        note: "Duplicate identity or slug in one import",
      });
      continue;
    }
    seenSlugs.add(e.profile.slug);
    seenIds.add(e.identity.id);
    const current = products.find((p) => p.slug === e.profile.slug);
    const sameId = products.find(
      (p) => p.data_identity?.id === e.identity.id && p.slug !== e.profile.slug,
    );
    const ambiguous = products.filter(
      (p) =>
        p.slug !== e.profile.slug &&
        normalize(p.record.name) === normalize(e.profile.name) &&
        normalize(p.record.vendor) === normalize(e.profile.vendor) &&
        (!p.data_identity?.exact_version ||
          !e.identity.exact_version ||
          p.data_identity.exact_version === e.identity.exact_version),
    );
    const prior = (
      await c.query(
        "SELECT external_key,digest,payload FROM data_observations WHERE entity_slug=$1",
        [e.profile.slug],
      )
    ).rows;
    let note = "";
    let state = current ? "change" : "addition";
    if (
      current &&
      current.data_identity &&
      current.data_identity.id !== e.identity.id
    ) {
      state = "rejected";
      note =
        "Slug already belongs to another identity; do not overwrite legacy profiles.";
    }
    if (current && !current.data_identity) {
      state = "legacy-match";
      note =
        "Existing legacy profile: explicitly review identity and adoption. No automatic overwrite.";
    }
    if (sameId) {
      state = "rejected";
      note = "Stable ID belongs to another slug.";
    }
    if (
      current?.data_identity &&
      (current.data_identity.type !== e.identity.type ||
        current.data_identity.exact_version !== e.identity.exact_version)
    ) {
      state = "rejected";
      note =
        "Entity type and exact version identify a distinct record; use a new stable ID.";
    }
    if (
      prior.some((p) =>
        e.observations.some(
          (o) => o.key === p.external_key && digest(o) !== p.digest,
        ),
      )
    ) {
      state = "rejected";
      note = "Observation key changed; append a correction with a new key.";
    }
    if (
      e.observations.some(
        (o, index) =>
          o.replaces &&
          !prior.some((p) => p.external_key === o.replaces) &&
          !e.observations.slice(0, index).some((p) => p.key === o.replaces),
      )
    ) {
      state = "rejected";
      note = "History target is missing.";
    }
    if (ambiguous.length && state !== "rejected") {
      state = "ambiguous";
      note =
        "Similar name; distinct identity requires explicit editor acknowledgment: " +
        ambiguous.map((p) => p.slug).join(", ");
    }
    if (
      current &&
      state === "change" &&
      digest({ profile: current.record, identity: current.data_identity }) ===
        digest({ profile: e.profile, identity: e.identity }) &&
      e.observations.every((o) =>
        prior.some((p) => p.external_key === o.key && p.digest === digest(o)),
      )
    )
      state = "unchanged";
    result.push({
      index: item.index,
      slug: e.profile.slug,
      state,
      note,
      conflicts: prior
        .filter((p) =>
          e.observations.some((o) => observationConflict(o, p.payload)),
        )
        .map((p) => p.external_key),
      legacy_match: Boolean(current && !current.data_identity),
      previous_profile:
        current && !current.data_identity ? current.record : null,
      additions: e.observations.filter(
        (o) => !prior.some((p) => p.external_key === o.key),
      ).length,
    });
  }
  return result;
}
export async function previewImport(
  input: unknown,
  actor: string,
  connector?: DataConnector,
) {
  const parsed = parseImport(input, connector);
  return transaction(async (c) => {
    const preview = await inspect(parsed, c);
    const id = randomUUID();
    await c.query(
      "INSERT INTO data_imports(id,actor,connector,digest,payload,preview) VALUES($1,$2,$3,$4,$5,$6)",
      [
        id,
        actor,
        connector?.id || "manual-json-v1",
        digest(input),
        JSON.stringify(input),
        JSON.stringify(preview),
      ],
    );
    await audit(c, actor, "data_import_preview", id, { preview });
    return { id, preview };
  });
}
export async function applyImport(
  id: string,
  actor: string,
  acknowledgeDistinct = false,
  acknowledgeLegacy = false,
) {
  const result = await transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(781903)");
    const batch = (
      await c.query("SELECT * FROM data_imports WHERE id=$1 FOR UPDATE", [id])
    ).rows[0];
    if (!batch || batch.actor !== actor)
      throw Error("Preview unavailable for this actor");
    if (batch.state === "applied") return batch.outcome;
    const parsed = parseImport(batch.payload),
      current = await inspect(parsed, c);
    if (digest(current) !== digest(batch.preview))
      throw Error("Catalog changed; create a fresh preview");
    const outcome = {
      added: 0,
      changed: 0,
      unchanged: 0,
      rejected: 0,
      ambiguous: 0,
    };
    for (const item of parsed) {
      const p = current.find((p) => p.index === item.index)!;
      if (!item.entry || p.state === "rejected") {
        outcome.rejected++;
        continue;
      }
      if (p.state === "ambiguous" && !acknowledgeDistinct) {
        outcome.ambiguous++;
        continue;
      }
      if (p.state === "unchanged") {
        outcome.unchanged++;
        continue;
      }
      if ("legacy_match" in p && p.legacy_match && !acknowledgeLegacy) {
        outcome.rejected++;
        continue;
      }
      const e = entrySchema.parse(item.entry);
      if (e.demo && !dataPreviewAllowed())
        throw Error("Synthetic import requires isolated local preview");
      const state = p.state === "ambiguous" ? "conflict" : "pending";
      const stored = (
        await c.query("SELECT * FROM products WHERE slug=$1", [e.profile.slug])
      ).rows[0];
      if (stored && stored.is_demo !== e.demo)
        throw Error("Cannot change synthetic classification");
      if (stored && !stored.data_identity)
        await audit(c, actor, "data_legacy_identity_adopted", e.profile.slug, {
          previous: stored,
          assignedIdentity: e.identity.id,
        });
      await c.query(
        `INSERT INTO products(slug,record,data_identity,data_review,is_demo) VALUES($1,$2,$3,$4,$5) ON CONFLICT(slug) DO UPDATE SET record=$2,data_identity=$3,data_review=$4,verified_at=null,version=products.version+1 WHERE products.is_demo=$5`,
        [
          e.profile.slug,
          JSON.stringify(e.profile),
          JSON.stringify(e.identity),
          JSON.stringify({ state, permission: "unknown" }),
          e.demo,
        ],
      );
      for (const o of e.observations) {
        let conflict = false;
        if (o.kind === "pricing" || o.kind === "capability") {
          const prior = (
            await c.query(
              "SELECT id,payload FROM data_observations WHERE entity_slug=$1",
              [e.profile.slug],
            )
          ).rows;
          const clashes = prior.filter((p) =>
            observationConflict(o, p.payload),
          );
          conflict = clashes.length > 0;
          for (const old of clashes)
            await c.query(
              'UPDATE data_observations SET review=review||\'{"state":"conflict"}\'::jsonb WHERE id=$1',
              [old.id],
            );
        }
        await c.query(
          "INSERT INTO data_observations(id,entity_slug,external_key,payload,digest,import_id,review) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(entity_slug,external_key) DO NOTHING",
          [
            randomUUID(),
            e.profile.slug,
            o.key,
            JSON.stringify(o),
            digest(o),
            id,
            JSON.stringify({
              state: conflict ? "conflict" : "pending",
              permission: "unknown",
            }),
          ],
        );
      }
      outcome[p.state === "addition" ? "added" : "changed"]++;
    }
    await c.query(
      "UPDATE data_imports SET state='applied',outcome=$2,applied_at=now() WHERE id=$1",
      [id, JSON.stringify(outcome)],
    );
    await audit(c, actor, "data_import_applied", id, {
      ...outcome,
      acknowledgeDistinct,
      acknowledgeLegacy,
    });
    return outcome;
  });
  if (
    (
      await db().query(
        "SELECT 1 FROM schema_migrations WHERE name='011_decision_platform.sql'",
      )
    ).rowCount
  ) {
    const batch = (
      await db().query("SELECT payload FROM data_imports WHERE id=$1", [id])
    ).rows[0];
    const { queueDecisionChange } = await import("../decisions/projects");
    const { productPreviewAllowed } = await import("../decisions/engine");
    for (const item of parseImport(batch.payload)) {
      if (!item.entry || (item.entry.demo && !productPreviewAllowed()))
        continue;
      for (const o of item.entry.observations) {
        if (
          !["pricing", "capability"].includes(o.kind) ||
          o.change === "newly observed"
        )
          continue;
        if (
          !(
            await db().query(
              "SELECT 1 FROM data_observations WHERE entity_slug=$1 AND external_key=$2 AND digest=$3",
              [item.entry.profile.slug, o.key, digest(o)],
            )
          ).rowCount
        )
          continue;
        await queueDecisionChange({
          entity_ids: [item.entry.profile.slug, item.entry.identity.id],
          event_key:
            item.entry.identity.id + ":" + o.kind + ":" + (o.replaces || o.key),
          kind:
            o.change === "withdrawal"
              ? "withdrawal"
              : o.change === "correction"
                ? "correction"
                : o.kind,
          reported_on: o.provenance.published_on,
          evidence: [{ source: o.provenance.url, note: o.change_note }],
          is_demo: item.entry.demo,
        });
      }
    }
  }
  return result;
}

export async function reviewData(
  kind: "entity" | "observation" | "subject",
  id: string,
  expected: string,
  value: unknown,
  actor: string,
) {
  const review = {
    ...reviewSchema.parse(value),
    actor,
    reviewed_on: new Date().toISOString(),
  };
  return transaction(async (c) => {
    const table =
        kind === "entity"
          ? "products"
          : kind === "subject"
            ? "data_subjects"
            : "data_observations",
      key = kind === "entity" ? "slug" : "id";
    const row = (
      await c.query(`SELECT * FROM ${table} WHERE ${key}=$1 FOR UPDATE`, [id])
    ).rows[0];
    if (!row || digest(row) !== expected)
      throw Error("Review version changed; reload");
    if (kind === "entity" && !row.data_identity)
      throw Error("Legacy profiles require their existing workflow");
    if (kind === "observation" && review.state === "approved") {
      const o = row.payload as Observation;
      if (stale(o))
        throw Error(
          "Stale evidence requires a new dated observation, not a new review date",
        );
      if (
        o.provenance.evidence_type === "Savan evaluation" &&
        o.provenance.source_id === null
      )
        throw Error(
          "Actual Savan evaluation requires an execution artifact identifier",
        );
    }
    await c.query(
      `UPDATE ${table} SET ${kind === "entity" ? "data_review" : "review"}=$2 WHERE ${key}=$1`,
      [id, JSON.stringify(review)],
    );
    await audit(c, actor, "data_" + kind + "_review", id, {
      previous: kind === "entity" ? row.data_review : row.review,
      review,
    });
  });
}
export type Scope = "public" | "preview";
export type Entity = {
  slug: string;
  profile: Entry["profile"];
  identity: Identity;
  demo: boolean;
  review: Review;
  observations: {
    id: string;
    payload: Observation;
    review: Review;
    created_at: string;
  }[];
};
export async function listEntities(
  options: {
    scope?: Scope;
    id?: string;
    q?: string;
    type?: string;
    vendor?: string;
    category?: string;
    offset?: number;
    limit?: number;
  } = {},
): Promise<Entity[]> {
  const scope = options.scope || "public";
  if (scope === "preview" && !dataPreviewAllowed())
    throw Error("Preview unavailable");
  if (!configured()) return [];
  const offset = Math.max(0, Math.min(10000, Math.floor(options.offset || 0))),
    limit = Math.max(1, Math.min(50, Math.floor(options.limit || 30)));
  const rows = (
    await db().query(
      `SELECT p.slug,p.record,p.data_identity,p.is_demo,p.data_review FROM ${scope === "public" ? "reader_products" : "products"} p WHERE p.data_identity IS NOT NULL AND p.archived=false AND ($1::text IS NULL OR p.slug=$1 OR p.data_identity->>'id'=$1) AND ($2='' OR (p.record::text||p.data_identity::text) ILIKE '%'||$2||'%') AND ($3='' OR p.data_identity->>'type'=$3) AND ($4='' OR p.record->>'vendor'=$4) AND ($5='' OR p.data_identity->'categories' ? $5) ${scope === "public" ? `AND p.is_demo=false AND p.data_review->>'state'='approved' AND p.data_review->>'permission'='allowed' AND p.data_review->>'released_on' IS NOT NULL AND EXISTS(SELECT 1 FROM data_observations o WHERE o.entity_slug=p.slug AND o.payload->>'kind'='profile' AND o.review->>'state'='approved' AND o.review->>'permission'='allowed' AND o.created_at<=(p.data_review->>'released_on')::timestamptz AND (o.payload->'provenance'->>'observed_on')::date>=current_date-90)` : "AND p.is_demo=true"} ORDER BY p.slug LIMIT $6 OFFSET $7`,
      [
        options.id || null,
        options.q?.slice(0, 160) || "",
        options.type || "",
        options.vendor || "",
        options.category || "",
        limit,
        offset,
      ],
    )
  ).rows;
  const allObservations = rows.length
    ? (
        await db().query(
          `SELECT * FROM (SELECT id,entity_slug,payload,review,created_at,row_number() OVER(PARTITION BY entity_slug ORDER BY created_at DESC,id DESC) rn FROM data_observations WHERE entity_slug=ANY($1::text[])) o WHERE rn<=201`,
          [rows.map((r) => r.slug)],
        )
      ).rows
    : [];
  const result: Entity[] = [];
  for (const r of rows) {
    if (
      scope === "public" &&
      (!eligible(r.data_review, r.is_demo) || !entityReleased(r.data_review))
    )
      continue;
    const obs = allObservations.filter(
      (o) =>
        o.entity_slug === r.slug &&
        (scope === "preview" ||
          new Date(o.created_at).getTime() <=
            Date.parse(r.data_review.released_on)),
    );
    if (obs.length > 200) throw Error("History needs archival pagination");
    const observations =
      scope === "preview" ? obs : obs.filter((o) => eligible(o.review, false));
    const current = observations.filter(
      (o) =>
        !stale(o.payload) &&
        !["withdrawal", "superseded"].includes(o.payload.change) &&
        !observations.some(
          (n) =>
            n.payload.replaces === o.payload.key &&
            n.payload.change !== "newly observed",
        ),
    );
    if (
      scope === "public" &&
      !current.some((o) => o.payload.kind === "profile")
    )
      continue;
    const p = r.record,
      i = r.data_identity;
    const hay = [
      p.name,
      p.vendor,
      ...i.aliases,
      ...i.categories,
      ...i.use_cases,
    ]
      .join(" ")
      .toLowerCase();
    if (options.q && !hay.includes(options.q.slice(0, 160).toLowerCase()))
      continue;
    if (
      (options.type && i.type !== options.type) ||
      (options.vendor && p.vendor !== options.vendor) ||
      (options.category && !i.categories.includes(options.category))
    )
      continue;
    result.push({
      slug: r.slug,
      profile: p,
      identity: i,
      demo: r.is_demo,
      review: r.data_review,
      observations,
    });
  }
  return result;
}
export async function entityDetails(id: string, scope: Scope = "public") {
  if (!id || id.length > 150) return null;
  return (await listEntities({ scope, id, limit: 1 }))[0] || null;
}
export async function compareEntities(ids: string[], scope: Scope = "public") {
  if (ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length)
    throw Error("Choose two or three distinct entities");
  const rows = await Promise.all(ids.map((id) => entityDetails(id, scope)));
  if (rows.some((r) => !r)) throw Error("Selected entity unavailable");
  return rows as Entity[];
}
export async function entityHistory(id: string, scope: Scope = "public") {
  return (
    (await entityDetails(id, scope))?.observations.filter(
      (o) => o.payload.kind === "pricing" || o.payload.kind === "capability",
    ) || []
  );
}
export async function entityEvidence(id: string, scope: Scope = "public") {
  return (
    (await entityDetails(id, scope))?.observations.map((o) => ({
      id: o.id,
      provenance: o.payload.provenance,
      review: o.review,
    })) || []
  );
}

// Explicit future release boundary. Approval alone never creates released_on.
// No release control is exposed while publication is disabled.
export async function releaseEntity(
  slug: string,
  expected: string,
  actor: string,
) {
  requirePublicationEnabled();
  return transaction(async (c) => {
    const row = (
      await c.query("SELECT * FROM products WHERE slug=$1 FOR UPDATE", [slug])
    ).rows[0];
    if (
      !row ||
      digest(row) !== expected ||
      !row.data_identity ||
      row.archived ||
      !eligible(row.data_review, row.is_demo)
    )
      throw Error("Entity is not eligible for release");
    const observations = (
      await c.query(
        "SELECT payload,review FROM data_observations WHERE entity_slug=$1",
        [slug],
      )
    ).rows;
    const approved = observations.filter((o) => eligible(o.review, false));
    const profiles = approved.filter(
      (o) =>
        o.payload.kind === "profile" &&
        !stale(o.payload) &&
        !approved.some((n) => n.payload.replaces === o.payload.key),
    );
    if (!profiles.length)
      throw Error("Current profile evidence and display permission required");
    await c.query("SET LOCAL savan.release_transition = 'yes'");
    await c.query(
      "UPDATE products SET released_snapshot=null,reader_withdrawn=false,data_review=data_review||jsonb_build_object('released_on',$2::text) WHERE slug=$1",
      [slug, new Date().toISOString()],
    );
    await audit(c, actor, "data_entity_released", slug, {});
  });
}
