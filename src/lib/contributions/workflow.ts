import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { db, transaction } from "../db";
import { session } from "../auth";
import { hash, limit } from "../security";
import { contributorSession } from "./auth";
import {
  requireContributorAccess,
  requireContributorSubmissions,
} from "./policy";
import {
  draftDocument,
  submittedDocument,
  publicDocument,
  reviewerChecklist,
} from "./schema";
export class ContributionConflict extends Error {}
export function profileReviewHash(profile: Record<string, any>, name: string) {
  return hash(
    JSON.stringify([
      profile.slug,
      name,
      profile.bio,
      profile.affiliation,
      profile.links,
    ]),
  );
}
const uuid = (id: string) => z.uuid().parse(id);
async function log(c: PoolClient, actor: string, action: string, id: string) {
  await c.query("INSERT INTO audit(actor,action,entity) VALUES($1,$2,$3)", [
    actor,
    action,
    id,
  ]);
}
export async function ownSubmissions(raw: string) {
  const user = await contributorSession(raw);
  return (
    await db().query(
      "SELECT id,state,version,document,updated_at FROM contributor_submissions WHERE contributor_id=$1 ORDER BY updated_at DESC LIMIT 100",
      [user.id],
    )
  ).rows;
}
export async function ownSubmission(raw: string, id: string) {
  const user = await contributorSession(raw);
  const row = (
    await db().query(
      "SELECT id,state,version,document,current_revision_id,approved_revision_id,updated_at FROM contributor_submissions WHERE id=$1 AND contributor_id=$2",
      [uuid(id), user.id],
    )
  ).rows[0];
  if (!row) throw Error("Submission unavailable");
  const feedback = (
    await db().query(
      "SELECT decision,public_feedback,created_at FROM contribution_decisions WHERE submission_id=$1 ORDER BY created_at DESC",
      [id],
    )
  ).rows;
  const revisions = (
    await db().query(
      "SELECT version,created_at FROM contribution_revisions WHERE submission_id=$1 ORDER BY version DESC",
      [id],
    )
  ).rows;
  const requests = (
    await db().query(
      "SELECT kind,message,state,response,created_at FROM contribution_requests WHERE submission_id=$1 AND contributor_id=$2 ORDER BY created_at DESC",
      [id, user.id],
    )
  ).rows;
  return { ...row, feedback, revisions, requests };
}
export async function writeSubmission(
  raw: string,
  action: "save" | "submit" | "withdraw",
  id: string | null,
  expected: number | null,
  value: unknown,
) {
  requireContributorSubmissions();
  const user = await contributorSession(raw);
  await limit("contributor-write:" + user.id, 40);
  if (action === "submit") await limit("contributor-submit:" + user.id, 5);
  return transaction(async (c) => {
    let row;
    if (id) {
      row = (
        await c.query(
          "SELECT * FROM contributor_submissions WHERE id=$1 AND contributor_id=$2 FOR UPDATE",
          [uuid(id), user.id],
        )
      ).rows[0];
      if (!row) throw Error("Submission unavailable");
      if (row.version !== expected)
        throw new ContributionConflict(
          "A newer revision exists. Your text remains here. Copy it before opening the latest version in another tab.",
        );
    } else {
      if (action !== "save") throw Error("Save a draft first");
      const document = draftDocument.parse(value);
      const newId = randomUUID();
      row = (
        await c.query(
          "INSERT INTO contributor_submissions(id,contributor_id,document) VALUES($1,$2,$3) RETURNING *",
          [newId, user.id, JSON.stringify(document)],
        )
      ).rows[0];
      await log(c, user.id, "contributor_draft_created", newId);
      return { id: newId, state: row.state, version: row.version, document };
    }
    if (
      (
        await c.query(
          "SELECT 1 FROM reader_content WHERE contributor_submission_id=$1 AND status='published'",
          [id],
        )
      ).rowCount
    )
      throw Error(
        "Published work needs an authenticated correction or withdrawal request; it cannot be silently changed or deleted.",
      );
    if (action === "withdraw") {
      await c.query(
        "UPDATE contributor_submissions SET state='withdrawn',approved_revision_id=null,approved_payload=null,version=version+1,updated_at=now() WHERE id=$1",
        [id],
      );
      await log(c, user.id, "contributor_withdrawn", id!);
    } else {
      const d =
        action === "submit"
          ? submittedDocument(value)
          : draftDocument.parse(value);
      if (action === "submit") {
        if (
          !["draft", "changes_requested", "rejected", "withdrawn"].includes(
            row.state,
          )
        )
          throw Error("Revise and save a draft before submitting again.");
        const fingerprint = hash(
          (d.title + "\n" + d.body)
            .normalize("NFKC")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim(),
        );
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
          fingerprint,
        ]);
        if (
          (
            await c.query(
              "SELECT 1 FROM contributor_submissions WHERE fingerprint=$1 AND id<>$2 AND state NOT IN ('withdrawn','rejected')",
              [fingerprint, id],
            )
          ).rowCount
        )
          throw Error(
            "A duplicate submission cannot be accepted. Revise the original work.",
          );
        const revision = randomUUID();
        await c.query(
          "INSERT INTO contribution_revisions(id,submission_id,version,document) VALUES($1,$2,$3,$4)",
          [revision, id, row.version + 1, JSON.stringify(d)],
        );
        await c.query(
          "UPDATE contributor_submissions SET document=$2,state='submitted',current_revision_id=$3,approved_revision_id=null,approved_payload=null,fingerprint=$4,version=version+1,updated_at=now() WHERE id=$1",
          [id, JSON.stringify(d), revision, fingerprint],
        );
      } else
        await c.query(
          "UPDATE contributor_submissions SET document=$2,state='draft',current_revision_id=null,approved_revision_id=null,approved_payload=null,fingerprint=null,version=version+1,updated_at=now() WHERE id=$1",
          [id, JSON.stringify(d)],
        );
      await log(
        c,
        user.id,
        action === "submit"
          ? "contribution_submitted"
          : "contributor_draft_saved",
        id!,
      );
    }
    const updated = (
      await c.query(
        "SELECT id,state,version,document FROM contributor_submissions WHERE id=$1",
        [id],
      )
    ).rows[0];
    return updated;
  });
}
export async function reviewSubmission(
  rawAdmin: string,
  input: {
    id: string;
    version: number;
    revision: string;
    action: "review" | "changes" | "reject" | "approve";
    feedback: string;
    internal: string;
    checklist: string[];
    profileHash?: string;
  },
) {
  requireContributorAccess();
  const editor = await session(rawAdmin);
  await limit("contribution-editor:" + editor.id, 80);
  uuid(input.id);
  uuid(input.revision);
  z.string().max(3000).parse(input.feedback);
  z.string().max(3000).parse(input.internal);
  return transaction(async (c) => {
    const row = (
      await c.query(
        "SELECT * FROM contributor_submissions WHERE id=$1 FOR UPDATE",
        [input.id],
      )
    ).rows[0];
    if (
      !row ||
      row.version !== input.version ||
      row.current_revision_id !== input.revision
    )
      throw new ContributionConflict(
        "Submission changed; reload the reviewed revision.",
      );
    if (!["submitted", "in_review"].includes(row.state))
      throw Error("Only a current submitted revision can be reviewed.");
    const authorIdentity = (
      await c.query("SELECT linked_admin_id FROM contributors WHERE id=$1", [
        row.contributor_id,
      ])
    ).rows[0];
    if (
      row.contributor_id === editor.id ||
      authorIdentity?.linked_admin_id === editor.id
    )
      throw Error(
        "Editors cannot approve their own linked contributor account.",
      );
    const revision = (
      await c.query(
        "SELECT * FROM contribution_revisions WHERE id=$1 AND submission_id=$2",
        [input.revision, input.id],
      )
    ).rows[0];
    if (!revision) throw Error("Missing immutable revision");
    const decision = {
      review: "in_review",
      changes: "changes_requested",
      reject: "rejected",
      approve: "approved",
    }[input.action];
    if (!decision) throw Error("Invalid editorial action");
    if (
      ["changes", "reject"].includes(input.action) &&
      input.feedback.trim().length < 10
    )
      throw Error("Contributor-visible feedback is required.");
    let payload = null;
    if (input.action === "approve") {
      if (!reviewerChecklist.every((key) => input.checklist.includes(key)))
        throw Error("Complete every editorial checklist item before approval.");
      const document = submittedDocument(revision.document);
      const author = (
        await c.query(
          "SELECT slug,display_name,bio,affiliation,links,is_demo FROM contributors WHERE id=$1 AND disabled=false FOR UPDATE",
          [row.contributor_id],
        )
      ).rows[0];
      if (!author) throw Error("Contributor unavailable");
      if (
        input.profileHash !==
        profileReviewHash(author, document.attribution_name)
      )
        throw new ContributionConflict(
          "Author profile changed or was not reviewed; reload and recheck attribution before approval.",
        );
      payload = {
        document: publicDocument(document),
        author: {
          slug: author.slug,
          name: document.attribution_name,
          bio: author.bio,
          affiliation: author.affiliation,
          links: author.links,
          selfReported: true,
        },
        synthetic: author.is_demo,
      };
    }
    await c.query(
      "UPDATE contributor_submissions SET state=$2,approved_revision_id=$3,approved_payload=$4,version=version+1,updated_at=now() WHERE id=$1",
      [
        row.id,
        decision,
        payload ? revision.id : null,
        payload ? JSON.stringify(payload) : null,
      ],
    );
    await c.query(
      "INSERT INTO contribution_decisions(id,submission_id,revision_id,editor_id,decision,public_feedback,internal_note,checklist) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
      [
        randomUUID(),
        row.id,
        revision.id,
        editor.id,
        decision,
        input.feedback,
        input.internal,
        input.checklist,
      ],
    );
    if (payload) {
      const d = payload.document;
      const slug = "contribution-" + row.id;
      const canonical = new URL(
        "/releases/" + slug,
        process.env.APP_URL || "http://localhost:3000",
      ).href;
      await c.query(
        "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,implications,alternatives,key_changes,announced_at,status,is_demo,contributor_submission_id,contributor_revision_id,contribution) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now(),'draft',$13,$14,$15,$16) ON CONFLICT(contributor_submission_id) DO UPDATE SET title=$3,vendor=$4,category=$5,source_hash=$7,source_excerpt=$8,summary=$9,implications=$10,alternatives=$11,key_changes=$12,status='draft',verified_at=null,published_at=null,contributor_revision_id=$15,contribution=$16,version=content.version+1",
        [
          randomUUID(),
          slug,
          d.title,
          d.attribution_name,
          d.topic,
          canonical,
          hash(JSON.stringify(payload)),
          d.summary,
          d.summary,
          d.audience,
          d.references.join("\n"),
          d.body,
          Boolean(payload.synthetic),
          row.id,
          revision.id,
          JSON.stringify(payload),
        ],
      );
    }
    await log(c, editor.username, "contribution_" + input.action, row.id);
    return { state: decision };
  });
}
export async function assertContributionApproved(
  c: PoolClient,
  row: Record<string, any>,
  actor?: string,
) {
  if (!row.contributor_submission_id) return;
  if (
    actor &&
    (
      await c.query(
        "SELECT 1 FROM contributor_submissions s JOIN contributors c ON c.id=s.contributor_id LEFT JOIN admins a ON a.id=c.linked_admin_id WHERE s.id=$1 AND (a.username=$2 OR c.username=$2)",
        [row.contributor_submission_id, actor],
      )
    ).rowCount
  )
    throw Error(
      "Editors cannot verify or publish their own linked contribution.",
    );
  const result = await c.query(
    "SELECT 1 FROM contributor_submissions WHERE id=$1 AND state='approved' AND current_revision_id=$2 AND approved_revision_id=$2 AND approved_payload=$3::jsonb",
    [
      row.contributor_submission_id,
      row.contributor_revision_id,
      JSON.stringify(row.contribution),
    ],
  );
  if (!result.rowCount)
    throw Error("Exact contributor revision approval required");
}
export async function contributionRequest(
  raw: string,
  id: string,
  kind: "report" | "correction" | "withdrawal",
  message: string,
) {
  requireContributorSubmissions();
  const user = await contributorSession(raw);
  uuid(id);
  z.enum(["report", "correction", "withdrawal"]).parse(kind);
  z.string().trim().min(10).max(2000).parse(message);
  await limit("contribution-requests:" + user.id, 10);
  await transaction(async (c) => {
    const row = (
      await c.query(
        "SELECT contributor_id FROM contributor_submissions WHERE id=$1",
        [id],
      )
    ).rows[0];
    if (!row) throw Error("Submission unavailable");
    if (row.contributor_id !== user.id) {
      if (
        kind !== "report" ||
        !(
          await c.query(
            "SELECT 1 FROM reader_content WHERE contributor_submission_id=$1 AND status='published'",
            [id],
          )
        ).rowCount
      )
        throw Error("Submission unavailable");
    }
    await c.query(
      "INSERT INTO contribution_requests(id,contributor_id,submission_id,kind,message) VALUES($1,$2,$3,$4,$5)",
      [randomUUID(), user.id, id, kind, message],
    );
    await log(c, user.id, "contribution_request", id);
  });
}
