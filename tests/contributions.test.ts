import { profileReviewHash } from "../src/lib/contributions/workflow";
import { eventSchema, recordEvent } from "../src/lib/analytics";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { db } from "../src/lib/db";
import { hash } from "../src/lib/security";
import { passwordHash, seal, session } from "../src/lib/auth";
import {
  createFixtureContributor,
  contributorLogin,
  contributorSession,
} from "../src/lib/contributions/auth";
import {
  contributorAccessEnabled,
  contributorFixtures,
  contributorSubmissionsEnabled,
} from "../src/lib/contributions/policy";
import {
  draftDocument,
  submittedDocument,
  emptyDocument,
  reviewerChecklist,
  contributionLink,
  publicDocument,
} from "../src/lib/contributions/schema";
import {
  writeSubmission,
  ownSubmission,
  reviewSubmission,
  contributionRequest,
} from "../src/lib/contributions/workflow";
import { editorial } from "../src/lib/editorial";
import { releases } from "../src/lib/content";
import {
  authorWork,
  contributedTutorials,
} from "../src/lib/contributions/public";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
test("contributor gates stay closed and fixture bypass cannot target owner or production databases", () => {
  const before = { ...process.env };
  try {
    delete process.env.CONTRIBUTOR_ACCESS_ENABLED;
    assert(!contributorAccessEnabled());
    Object.assign(process.env, {
      CONTRIBUTOR_ACCESS_ENABLED: "true",
      CONTRIBUTOR_SUBMISSIONS_ENABLED: "true",
      CONTRIBUTOR_TERMS_APPROVED: "false",
      CONTRIBUTOR_LOCAL_FIXTURES: "true",
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://x:y@127.0.0.1/discovery_local",
    });
    assert(!contributorFixtures());
    assert(!contributorAccessEnabled());
    process.env.DATABASE_URL = "postgresql://x:y@127.0.0.1/discovery_test";
    assert(contributorFixtures());
    assert(contributorAccessEnabled());
    assert(contributorSubmissionsEnabled());
    Object.assign(process.env, { NODE_ENV: "production" });
    assert(!contributorFixtures());
    assert(!contributorAccessEnabled());
    Object.assign(process.env, { NODE_ENV: "test" });
    process.env.REVIEW_MODE = "true";
    assert(!contributorAccessEnabled());
  } finally {
    for (const k of Object.keys(process.env))
      if (!(k in before)) delete process.env[k];
    Object.assign(process.env, before);
  }
});
test("contributor documents bound inputs, reject unsafe links/media and require explicit rights/disclosures", () => {
  for (const value of [
    "javascript:alert(1)",
    "http://example.invalid",
    "https://127.0.0.1/x",
    "https://10.0.0.1",
    "https://172.20.0.1",
    "https://[::1]",
    "https://user:pass@example.invalid",
    "https://metadata.google.internal",
  ])
    assert.throws(() => contributionLink(value));
  assert(
    !eventSchema.safeParse({
      path: "/contribute/workspace/private-id",
      event: "page_view",
      session: randomUUID(),
      channel: "direct",
    }).success,
  );
  assert.equal(
    contributionLink("https://example.invalid/reference"),
    "https://example.invalid/reference",
  );
  assert.throws(() => submittedDocument(emptyDocument));
  assert.throws(() =>
    draftDocument.parse({
      ...emptyDocument,
      body: "![remote](https://example.invalid/a.png)",
    }),
  );
  assert.throws(() =>
    draftDocument.parse({ ...emptyDocument, body: "<iframe src=x>" }),
  );
  assert.throws(() =>
    draftDocument.parse({ ...emptyDocument, body: "x".repeat(30001) }),
  );
  assert.throws(() =>
    draftDocument.parse({
      ...emptyDocument,
      references: Array(9).fill("https://example.invalid"),
    }),
  );
  const d = draftDocument.parse({
    ...emptyDocument,
    body: "<script>alert(1)</script>",
  });
  assert(
    d.body.includes("<script>"),
    "Code is literal text, never an HTML renderer",
  );
  assert(!("terms_accepted" in publicDocument(d)));
  assert(!("rights" in publicDocument(d)));
});
test(
  "ownership, immutable revisions, editor roles, approval invalidation and private discovery boundaries",
  { skip: !enabled },
  async () => {
    Object.assign(process.env, {
      CONTRIBUTOR_ACCESS_ENABLED: "true",
      CONTRIBUTOR_SUBMISSIONS_ENABLED: "true",
      CONTRIBUTOR_TERMS_APPROVED: "false",
      CONTRIBUTOR_LOCAL_FIXTURES: "true",
      REVIEW_MODE: "false",
    });
    assert.equal(
      (await db().query("SELECT DATE '2026-10-20' AS day")).rows[0].day,
      "2026-10-20",
      "SQL dates must not become local-midnight timestamps",
    );
    const suffix = randomBytes(4).toString("hex"),
      password = randomBytes(24).toString("hex");
    const owner = await createFixtureContributor(
      "fixture-writer-" + suffix,
      "Synthetic Writer " + suffix,
      password,
    );
    const other = await createFixtureContributor(
      "fixture-other-" + suffix,
      "Synthetic Other " + suffix,
      password,
    );
    const raw = await contributorLogin("fixture-writer-" + suffix, password),
      foreign = await contributorLogin("fixture-other-" + suffix, password);
    await assert.rejects(
      contributorLogin("fixture-writer-" + suffix, "incorrect-password"),
      /credentials/,
    );
    await assert.rejects(session(raw), /Unauthorized/);
    const editorId = randomUUID(),
      editorRaw = randomBytes(32).toString("hex");
    await db().query(
      "INSERT INTO admins(id,username,password_hash,totp_secret) VALUES($1,$2,$3,$4)",
      [
        editorId,
        "fixture-editor-" + suffix,
        passwordHash(password),
        seal("JBSWY3DPEHPK3PXP"),
      ],
    );
    await db().query(
      "INSERT INTO admin_sessions(digest,admin_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
      [hash(editorRaw), editorId],
    );
    await assert.rejects(contributorSession(editorRaw), /Unauthorized/);
    let row = await writeSubmission(raw, "save", null, null, emptyDocument);
    await assert.rejects(ownSubmission(foreign, row.id), /unavailable/);
    await assert.rejects(
      writeSubmission(foreign, "save", row.id, row.version, emptyDocument),
      /unavailable/,
    );
    await assert.rejects(
      writeSubmission(raw, "submit", row.id, row.version, emptyDocument),
      /Complete/,
    );
    const document = {
      ...emptyDocument,
      title: "Synthetic contribution " + suffix,
      summary: "Synthetic text used only to test local editorial boundaries.",
      body: "Synthetic original contribution for a disposable workflow test. It makes no claims about real people, tools or readership. <script>literal_text_only()</script>",
      audience: "Synthetic local reviewers",
      references: ["https://example.invalid/reference"],
      attribution_name: "Synthetic Writer",
      conflicts: "None — synthetic fixture",
      ai_disclosure: "None — synthetic fixture",
      rights: true,
      terms_accepted: true,
    };
    row = await writeSubmission(raw, "save", row.id, row.version, document);
    await assert.rejects(
      writeSubmission(raw, "save", row.id, row.version - 1, document),
      /newer revision/,
    );
    row = await writeSubmission(raw, "submit", row.id, row.version, document);
    let privateRow = await ownSubmission(raw, row.id);
    const firstRevision = privateRow.current_revision_id;
    await assert.rejects(
      db().query(
        "UPDATE contribution_revisions SET document='{}' WHERE id=$1",
        [firstRevision],
      ),
      /immutable/,
    );
    const review = (
      actor: string,
      action: "review" | "changes" | "reject" | "approve",
      version: number,
      revision = firstRevision,
      checklist: readonly string[] = reviewerChecklist,
    ) =>
      reviewSubmission(actor, {
        id: row.id,
        version,
        revision,
        action,
        feedback: "Synthetic visible feedback only.",
        internal: "PRIVATE_MODERATION_CANARY",
        checklist: [...checklist],
        profileHash: profileReviewHash(
          {
            slug: "fixture-writer-" + suffix,
            bio: "",
            affiliation: "",
            links: [],
          },
          "Synthetic Writer",
        ),
      });
    await assert.rejects(
      review(raw, "approve", privateRow.version),
      /Unauthorized/,
    );
    await assert.rejects(
      review(editorRaw, "approve", privateRow.version, firstRevision, []),
      /checklist/,
    );
    await db().query("UPDATE contributors SET linked_admin_id=$2 WHERE id=$1", [
      owner,
      editorId,
    ]);
    await assert.rejects(
      review(editorRaw, "approve", privateRow.version),
      /own linked/,
    );
    await db().query(
      "UPDATE contributors SET linked_admin_id=null WHERE id=$1",
      [owner],
    );
    await review(editorRaw, "review", privateRow.version);
    privateRow = await ownSubmission(raw, row.id);
    await review(editorRaw, "changes", privateRow.version);
    privateRow = await ownSubmission(raw, row.id);
    assert(!JSON.stringify(privateRow).includes("PRIVATE_MODERATION_CANARY"));
    assert(
      privateRow.feedback.some((f: any) =>
        f.public_feedback.includes("visible"),
      ),
    );
    row = await writeSubmission(raw, "save", row.id, privateRow.version, {
      ...document,
      body: document.body + " Revised.",
    });
    await assert.rejects(
      review(editorRaw, "approve", privateRow.version),
      /changed/,
    );
    row = await writeSubmission(
      raw,
      "submit",
      row.id,
      row.version,
      row.document,
    );
    privateRow = await ownSubmission(raw, row.id);
    await db().query("UPDATE contributors SET bio=$2 WHERE id=$1", [
      owner,
      "Synthetic changed biography",
    ]);
    await assert.rejects(
      review(
        editorRaw,
        "approve",
        privateRow.version,
        privateRow.current_revision_id,
      ),
      /profile changed/,
    );
    await db().query("UPDATE contributors SET bio='' WHERE id=$1", [owner]);
    await review(
      editorRaw,
      "approve",
      privateRow.version,
      privateRow.current_revision_id,
    );
    let content = (
      await db().query(
        "SELECT * FROM content WHERE contributor_submission_id=$1",
        [row.id],
      )
    ).rows[0];
    assert.equal(content.status, "draft");
    assert(!content.published_at && !content.verified_at);
    assert(content.contribution.synthetic);
    assert.throws(
      () =>
        submittedDocument({
          ...document,
          is_sponsored: true,
          conflicts: "None",
        }),
      /commercial-interest/,
    );
    assert(!("rights" in content.contribution.document));
    assert.equal(
      await recordEvent({
        path: "/releases/" + content.slug,
        event: "page_view",
        session: randomUUID(),
        channel: "direct",
      }),
      false,
    );
    await db().query("UPDATE contributors SET linked_admin_id=$2 WHERE id=$1", [
      owner,
      editorId,
    ]);
    await assert.rejects(
      editorial(content.id, "verify", "fixture-editor-" + suffix, {}, true),
      /own linked/,
    );
    await db().query(
      "UPDATE contributors SET linked_admin_id=null WHERE id=$1",
      [owner],
    );
    assert(!(await releases()).some((r: any) => r.id === content.id));
    assert.deepEqual(await authorWork("fixture-writer-" + suffix), []);
    assert(
      !(await contributedTutorials()).some((r: any) => r.slug === content.slug),
    );
    await assert.rejects(
      editorial(content.id, "publish", "fixture-editor-" + suffix, {}, true),
      /Publication/,
    );
    privateRow = await ownSubmission(raw, row.id);
    row = await writeSubmission(raw, "save", row.id, privateRow.version, {
      ...document,
      title: document.title + " revised",
    });
    content = (
      await db().query("SELECT * FROM content WHERE id=$1", [content.id])
    ).rows[0];
    assert.equal(content.status, "draft");
    assert(!(await ownSubmission(raw, row.id)).approved_revision_id);
    await assert.rejects(
      db().query(
        "UPDATE content SET status='published',published_at=now() WHERE id=$1",
        [content.id],
      ),
      /revision approval/,
    );
    await contributionRequest(
      raw,
      row.id,
      "correction",
      "Synthetic request; preserve history.",
    );
    await assert.rejects(
      contributionRequest(
        foreign,
        row.id,
        "withdrawal",
        "Unauthorized foreign request",
      ),
      /unavailable/,
    );
    row = await writeSubmission(raw, "withdraw", row.id, row.version, null);
    assert.equal(row.state, "withdrawn");
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM contribution_revisions WHERE submission_id=$1",
          [row.id],
        )
      ).rows[0].n,
      2,
    );
    let duplicate = await writeSubmission(
      foreign,
      "save",
      null,
      null,
      document,
    );
    duplicate = await writeSubmission(
      foreign,
      "submit",
      duplicate.id,
      duplicate.version,
      document,
    );
    assert.equal(duplicate.state, "submitted");
    const otherReview = await ownSubmission(foreign, duplicate.id);
    await reviewSubmission(editorRaw, {
      id: duplicate.id,
      version: otherReview.version,
      revision: otherReview.current_revision_id,
      action: "reject",
      feedback: "Synthetic rejection with useful feedback.",
      internal: "PRIVATE_REJECT_NOTE",
      checklist: [],
    });
    assert.equal(
      (await ownSubmission(foreign, duplicate.id)).state,
      "rejected",
    );
    duplicate = await writeSubmission(
      foreign,
      "save",
      duplicate.id,
      otherReview.version + 1,
      document,
    );
    duplicate = await writeSubmission(
      foreign,
      "submit",
      duplicate.id,
      duplicate.version,
      document,
    );
    let copy = await writeSubmission(raw, "save", null, null, document);
    await assert.rejects(
      writeSubmission(raw, "submit", copy.id, copy.version, document),
      /duplicate/,
    );
    await db().query("UPDATE rate_limits SET count=5 WHERE key=$1", [
      "contributor-submit:" + owner,
    ]);
    await assert.rejects(
      writeSubmission(raw, "submit", copy.id, copy.version, document),
      /Rate limit/,
    );
    await db().query("DELETE FROM contributor_sessions WHERE digest=$1", [
      hash(foreign),
    ]);
    await assert.rejects(contributorSession(foreign), /Unauthorized/);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM content WHERE contributor_submission_id IS NOT NULL AND status='published'",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM contributors WHERE id=ANY($1)",
          [[owner, other]],
        )
      ).rows[0].n,
      2,
    );
  },
);
