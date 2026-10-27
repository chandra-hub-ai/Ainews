import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, transaction } from "../db";
import { digest } from "../data/store";
import { readerSession, requireProjectEntitlement } from "./readers";
import { verifyDecision, productPreviewAllowed } from "./engine";
export async function ownProjects(raw: string) {
  const reader = await readerSession(raw);
  return (
    await db().query(
      "SELECT id,title,version,needs_review,is_demo,created_at FROM decision_projects WHERE reader_id=$1 ORDER BY created_at DESC LIMIT 20",
      [reader.id],
    )
  ).rows;
}
export async function ownProject(raw: string, id: string) {
  const r = await readerSession(raw);
  const p = (
    await db().query(
      "SELECT * FROM decision_projects WHERE id=$1 AND reader_id=$2",
      [z.uuid().parse(id), r.id],
    )
  ).rows[0];
  if (!p) throw Error("Project unavailable");
  const revisions = (
    await db().query(
      "SELECT id,version,envelope,created_at FROM decision_revisions WHERE project_id=$1 ORDER BY version DESC LIMIT 30",
      [id],
    )
  ).rows;
  const tasks = (
    await db().query(
      "SELECT t.*,e.kind,e.observed_at,e.reported_on,e.reasons,e.evidence FROM decision_review_tasks t LEFT JOIN decision_change_events e ON e.id=t.change_id WHERE t.project_id=$1 ORDER BY t.created_at DESC LIMIT 30",
      [id],
    )
  ).rows;
  return { ...p, revisions, tasks };
}
export async function saveProject(
  raw: string,
  value: unknown,
  id: string | null,
  version: number | null,
) {
  const reader = await readerSession(raw);
  requireProjectEntitlement(reader);
  const envelope = verifyDecision(value);
  if (envelope.snapshot.synthetic && !productPreviewAllowed())
    throw Error("Synthetic decision cannot enter a non-fixture workspace");
  return transaction(async (c) => {
    let project = id ? z.uuid().parse(id) : randomUUID(),
      next = 1;
    if (id) {
      const row = (
        await c.query(
          "SELECT * FROM decision_projects WHERE id=$1 AND reader_id=$2 FOR UPDATE",
          [project, reader.id],
        )
      ).rows[0];
      if (!row || row.version !== version)
        throw Error("Project changed or is unavailable; reopen before saving");
      next = row.version + 1;
      if (next > 30) throw Error("Local preview revision limit reached");
      const prior = (
        await c.query(
          "SELECT envelope FROM decision_revisions WHERE project_id=$1 AND version=$2",
          [project, row.version],
        )
      ).rows[0];
      if (
        envelope.snapshot.input.previous_digest !==
        digest(prior.envelope.snapshot)
      )
        throw Error(
          "Revisions must explicitly refer to the previous saved snapshot",
        );
      await c.query(
        "UPDATE decision_projects SET version=$2,title=$3 WHERE id=$1",
        [project, next, envelope.snapshot.input.task.slice(0, 150)],
      );
    } else {
      await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [reader.id]);
      if (
        (
          await c.query(
            "SELECT count(*)::int n FROM decision_projects WHERE reader_id=$1",
            [reader.id],
          )
        ).rows[0].n >= 20
      )
        throw Error("Local preview project limit reached");
      await c.query(
        "INSERT INTO decision_projects(id,reader_id,title,is_demo) VALUES($1,$2,$3,$4)",
        [
          project,
          reader.id,
          envelope.snapshot.input.task.slice(0, 150),
          reader.is_demo || envelope.snapshot.synthetic,
        ],
      );
    }
    await c.query(
      "INSERT INTO decision_revisions(id,project_id,version,envelope) VALUES($1,$2,$3,$4)",
      [randomUUID(), project, next, JSON.stringify(envelope)],
    );
    return { id: project, version: next };
  });
}
const changeSchema = z
  .object({
    entity_ids: z.array(z.string().max(100)).min(1).max(10),
    evidence: z
      .array(
        z
          .object({
            source: z.string().max(2048),
            note: z.string().min(10).max(1000),
          })
          .strict(),
      )
      .min(1)
      .max(10),
    kind: z.enum(["pricing", "capability", "correction", "withdrawal"]),
    reported_on: z.iso.date().nullable(),
    event_key: z.string().min(1).max(150).optional(),
    is_demo: z.boolean(),
  })
  .strict();
export async function queueDecisionChange(
  value: unknown,
  ownerScope: string | null = null,
) {
  const change = changeSchema.parse(value);
  if (change.is_demo && !productPreviewAllowed())
    throw Error("Synthetic change requires isolated preview");
  const fingerprint = digest({
    identity: change.event_key || change,
    kind: change.kind,
    entities: [...change.entity_ids].sort(),
    ownerScope,
  });
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [fingerprint]);
    const old = (
      await c.query(
        "SELECT * FROM decision_change_events WHERE fingerprint=$1 FOR UPDATE",
        [fingerprint],
      )
    ).rows[0];
    if (old) {
      const evidence = [...old.evidence];
      for (const e of change.evidence)
        if (!evidence.some((x) => x.source === e.source && x.note === e.note))
          evidence.push(e);
      if (evidence.length > 30)
        throw Error("Grouped source evidence limit reached");
      await c.query(
        "UPDATE decision_change_events SET evidence=$2 WHERE id=$1",
        [old.id, JSON.stringify(evidence)],
      );
      return { id: old.id, duplicate: true, affected: 0 };
    }
    const id = randomUUID(),
      reasons = [
        {
          factor: "Scenario relevance",
          reason:
            "Matches a saved candidate or explicit underlying-model identity",
          weight: 3,
        },
        {
          factor: "Material impact",
          reason:
            change.kind === "pricing"
              ? "Cost assumptions may require review"
              : "Capability/evidence conditions may require review",
          weight: 3,
        },
        {
          factor: "Evidence strength",
          reason:
            "Unreviewed observation; not a published fact or measured performance result",
          weight: 0,
        },
        {
          factor: "Novelty and freshness",
          reason:
            "First recorded event identity; observation time is not source publication time",
          weight: 1,
        },
      ];
    await c.query(
      "INSERT INTO decision_change_events(id,fingerprint,entity_ids,evidence,kind,reported_on,reasons,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        id,
        fingerprint,
        change.entity_ids,
        JSON.stringify(change.evidence),
        change.kind,
        change.reported_on,
        JSON.stringify(reasons),
        change.is_demo,
      ],
    );
    const projects = (
      await c.query(
        `SELECT p.id FROM decision_projects p JOIN decision_revisions r ON r.project_id=p.id AND r.version=p.version WHERE p.is_demo=$2 AND ($3::uuid IS NULL OR p.reader_id=$3) AND EXISTS(SELECT 1 FROM jsonb_array_elements(r.envelope->'snapshot'->'shortlist') item WHERE item->'candidate'->>'id'=ANY($1::text[]) OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(item->'candidate'->'models') model WHERE model=ANY($1::text[]))) LIMIT 200`,
        [change.entity_ids, change.is_demo, ownerScope],
      )
    ).rows;
    for (const project of projects) {
      await c.query(
        "INSERT INTO decision_review_tasks(id,project_id,change_id,note) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
        [
          randomUUID(),
          project.id,
          id,
          "New observation requires owner review. Saved evidence and costs have not been rewritten.",
        ],
      );
      await c.query(
        "UPDATE decision_projects SET needs_review=true WHERE id=$1",
        [project.id],
      );
    }
    if (!ownerScope) {
      const entities = (
        await c.query(
          "SELECT slug FROM products WHERE slug=ANY($1::text[]) OR data_identity->>'id'=ANY($1::text[])",
          [change.entity_ids],
        )
      ).rows;
      for (const entity of entities)
        await c.query(
          "INSERT INTO editorial_change_tasks(id,change_id,entity_slug,draft_fields) VALUES($1,$2,$3,$4)",
          [
            randomUUID(),
            id,
            entity.slug,
            JSON.stringify({
              title: "Review " + change.kind + " observation",
              state: "draft-only",
              reasons,
            }),
          ],
        );
      const articles = (
        await c.query(
          "SELECT content_id FROM content_evidence WHERE related_entity_ids && $1::text[] LIMIT 50",
          [change.entity_ids],
        )
      ).rows;
      for (const article of articles)
        await c.query(
          "INSERT INTO editorial_change_tasks(id,change_id,content_id,draft_fields) VALUES($1,$2,$3,$4)",
          [
            randomUUID(),
            id,
            article.content_id,
            JSON.stringify({
              title: "Check related article evidence",
              state: "draft-only",
              reasons,
            }),
          ],
        );
    }
    return { id, duplicate: false, affected: projects.length };
  });
}
export async function simulateOwnChange(raw: string, id: string) {
  if (!productPreviewAllowed())
    throw Error("Simulations are disabled outside the disposable preview");
  const p = await ownProject(raw, id),
    r = await readerSession(raw);
  requireProjectEntitlement(r);
  const shortlist = p.revisions[0].envelope.snapshot.shortlist;
  return queueDecisionChange(
    {
      entity_ids: [shortlist[0].candidate.id],
      evidence: [
        {
          source: "https://example.invalid/simulated-change",
          note: "Synthetic price/capability change for local review only; no vendor source was fetched.",
        },
      ],
      kind: "pricing",
      reported_on: null,
      is_demo: true,
    },
    r.id,
  );
}
export async function reviewOwnTask(
  raw: string,
  project: string,
  task: string,
  state: "triaged" | "reviewed",
  note: string,
) {
  const r = await readerSession(raw);
  requireProjectEntitlement(r);
  z.string().min(10).max(1500).parse(note);
  await transaction(async (c) => {
    const p = (
      await c.query(
        "SELECT id FROM decision_projects WHERE id=$1 AND reader_id=$2 FOR UPDATE",
        [z.uuid().parse(project), r.id],
      )
    ).rows[0];
    if (!p) throw Error("Project unavailable");
    const changed = await c.query(
      `UPDATE decision_review_tasks SET state=$3,note=$4,triaged_at=COALESCE(triaged_at,now()),reviewed_at=CASE WHEN $3='reviewed' THEN now() ELSE null END WHERE id=$1 AND project_id=$2 AND state<>'reviewed' RETURNING id`,
      [z.uuid().parse(task), project, state, note],
    );
    if (!changed.rowCount) throw Error("Task already resolved or unavailable");
    await c.query(
      "UPDATE decision_projects SET needs_review=EXISTS(SELECT 1 FROM decision_review_tasks WHERE project_id=$1 AND state<>'reviewed') WHERE id=$1",
      [project],
    );
  });
}
