import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { emptyCosts, calculateCosts } from "../src/lib/decisions/costs";
import { selectDecisionCandidates } from "../src/lib/decisions/selection";
import { decisionInputSchema } from "../src/lib/decisions/schema";
import { emptyDecision } from "../src/lib/decisions/schema";
import {
  decisionCandidates,
  evaluateDecision,
  buildDecision,
  signDecision,
  verifyDecision,
  productPreviewAllowed,
} from "../src/lib/decisions/engine";
import {
  createFixtureReader,
  readerLogin,
  readerSession,
  checkout,
} from "../src/lib/decisions/readers";
import {
  ownProject,
  ownProjects,
  saveProject,
  queueDecisionChange,
  simulateOwnChange,
  reviewOwnTask,
} from "../src/lib/decisions/projects";
import {
  digest,
  previewImport,
  applyImport,
  releaseEntity,
} from "../src/lib/data/store";
import { entrySchema } from "../src/lib/data/schema";
import { platformEntries } from "../src/lib/decisions/fixtures";
import {
  businessProjection,
  saveCommercial,
  businessOutcomes,
} from "../src/lib/commercial/business";
import { linkArticleEntities } from "../src/lib/decisions/editorial";
import { saveSubject, relatedSubjects } from "../src/lib/data/subjects";
import { recordFinance } from "../src/lib/finance";
import { recordEvent } from "../src/lib/analytics";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
const platformEnabled =
  enabled &&
  new URL(process.env.TEST_DATABASE_URL!).pathname ===
    "/discovery_product_test";
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
test("costs preserve unknown versus zero, explicit exclusions, units, retry assumptions and currencies", () => {
  const original = {
    ...emptyDecision,
    candidates: ["tool-a", "tool-b"],
    costs: [
      { candidate: "tool-a", scenario: emptyCosts() },
      { candidate: "tool-b", scenario: emptyCosts() },
    ],
  };
  const changed = selectDecisionCandidates(original, ["tool-b", "tool-c"]);
  assert.deepEqual(
    changed.costs.map((c) => c.candidate),
    ["tool-b"],
  );
  assert(decisionInputSchema.safeParse(changed).success);
  assert.equal(
    original.costs.length,
    2,
    "Editing shortlist does not mutate original assumptions",
  );
  const s = emptyCosts();
  assert.equal(calculateCosts(s).total, null);
  s.lines = s.lines.map((l) => ({ ...l, applicable: "no" }));
  assert.equal(calculateCosts(s).total, 0);
  const input = s.lines.find((l) => l.category === "input_tokens")!;
  Object.assign(input, { applicable: "yes", quantity: 2000000, rate: 3 });
  assert.equal(calculateCosts(s).total, null, "Unknown retries are not one");
  s.retry_factor = 1.25;
  assert.equal(calculateCosts(s).total, 7.5);
  input.rate = 0;
  assert.equal(calculateCosts(s).total, 0);
  input.rate = null;
  assert.equal(calculateCosts(s).total, null);
  input.rate = 3;
  input.currency = "EUR";
  assert.equal(calculateCosts(s).total, null);
});
test("business projections remain hypotheses with unknown totals rather than invented revenue", () => {
  const e = {
    audience: null,
    activation_pct: null,
    retention_pct: null,
    paid_conversion_pct: null,
    project_price: null,
    sponsor_capacity: null,
    sponsor_price: null,
    editorial_hours: null,
    hourly_cost: null,
    operating_cost: null,
    currency: "USD",
    rationale: "Synthetic unvalidated unit-test assumptions only.",
    state: "hypothesis",
  };
  assert.equal(businessProjection(e).total, null);
  const x = businessProjection({
    ...e,
    audience: 100,
    activation_pct: 50,
    retention_pct: 50,
    paid_conversion_pct: 10,
    project_price: 20,
    sponsor_capacity: 0,
    sponsor_price: 0,
    editorial_hours: 1,
    hourly_cost: 10,
    operating_cost: 5,
  });
  assert.equal(x.projectRevenue, 50);
  assert.equal(x.margin, 35);
  assert.match(x.kind, /not observed/);
});
test("reader provisioning and synthetic preview refuse owner databases and production", async () => {
  const before = { ...process.env };
  try {
    Object.assign(process.env, {
      PRODUCT_LOCAL_PREVIEW: "true",
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://x:y@127.0.0.1/discovery_local",
    });
    assert(!productPreviewAllowed());
    await assert.rejects(
      createFixtureReader(
        "reader-test-refused",
        "synthetic-password-only-12345",
        "projects_preview",
      ),
    );
    Object.assign(process.env, {
      DATABASE_URL: "postgresql://x:y@127.0.0.1/discovery_product_test",
      NODE_ENV: "production",
    });
    assert(!productPreviewAllowed());
  } finally {
    process.env = before;
  }
});
test("analyst/journalism references cannot turn into benchmark numbers", () => {
  for (const kind of [
    "analyst research",
    "news reporting",
    "editorial interpretation",
  ] as const) {
    const entry = platformEntries()[0];
    const measurement = entry.observations.find(
      (o) => o.kind === "evaluation",
    )!;
    measurement.provenance.evidence_type = kind;
    if (measurement.kind === "evaluation") measurement.value = 7;
    assert(!entrySchema.safeParse(entry).success);
  }
});
test(
  "all external operations and publication remain blocked before transport",
  { skip: !platformEnabled },
  async () => {
    let calls = 0;
    const old = globalThis.fetch;
    globalThis.fetch = (() => {
      calls++;
      throw Error("External transport forbidden");
    }) as typeof fetch;
    try {
      assert.throws(checkout, /disabled/);
      await assert.rejects(
        releaseEntity("not-read", "0".repeat(64), "fixture-editor"),
        /Publication is disabled/,
      );
      assert.equal(
        await recordEvent({
          event: "scenario_started",
          path: "/decide",
          session: randomUUID(),
          channel: "direct",
        }),
        false,
      );
      assert.equal(calls, 0);
    } finally {
      globalThis.fetch = old;
    }
  },
);
test(
  "complete coding journey, signed snapshots, ownership, entitlements and immutable revisions",
  { skip: !platformEnabled },
  async () => {
    const candidates = await decisionCandidates(true),
      ids = candidates
        .filter((c) => c.type === "tool")
        .slice(0, 2)
        .map((c) => c.id);
    assert.equal(ids.length, 2);
    const entries = platformEntries(),
      subjectBase = {
        name: "SYNTHETIC hosting provider",
        product_slug: ids[0],
        provider_id: null,
        model_version_id: null,
        url: "https://example.invalid/context",
        billing_basis: "Separate synthetic context; no quoted prices.",
        conditions: "Synthetic local conditions only.",
        provenance: entries[0].observations[0].provenance,
        is_demo: true,
      };
    const provider = await saveSubject(
      { ...subjectBase, kind: "provider" },
      "fixture-editor",
      null,
    );
    await assert.rejects(
      saveSubject(
        {
          ...subjectBase,
          kind: "endpoint",
          provider_id: provider.id,
          model_version_id: entries[0].identity.id,
        },
        "fixture-editor",
        null,
      ),
      /Model version/,
    );
    await saveSubject(
      {
        ...subjectBase,
        name: "SYNTHETIC endpoint",
        kind: "endpoint",
        provider_id: provider.id,
        model_version_id: entries[2].identity.id,
      },
      "fixture-editor",
      null,
    );
    await saveSubject(
      {
        ...subjectBase,
        name: "SYNTHETIC subscription",
        kind: "plan",
        provider_id: provider.id,
      },
      "fixture-editor",
      null,
    );
    assert.equal((await relatedSubjects(ids[0], true)).length, 3);
    assert.equal(
      (await relatedSubjects(ids[0], false)).length,
      0,
      "Pending contexts cannot become public",
    );
    const enriched = await decisionCandidates(true);
    assert.equal(enriched.find((c) => c.id === ids[0])?.contexts?.length, 3);
    const input = { ...emptyDecision, candidates: ids };
    const snapshot = evaluateDecision(input, enriched, true);
    assert.equal(
      snapshot.shortlist[0].candidate.contexts?.[0].provenance?.observed_on,
      entries[0].observations[0].provenance.observed_on,
    );
    assert.equal(snapshot.shortlist.length, 2);
    assert(snapshot.shortlist.every((s) => s.costs.total === null));
    assert(snapshot.evaluation_plan.status.includes("no evaluation"));
    const denied = evaluateDecision(
      { ...input, deployment: "self_hosted" },
      candidates,
      true,
    );
    assert(
      denied.shortlist.every((s) => s.disposition.includes("unsupported")),
    );
    const model = candidates.find((c) => c.type === "model")!;
    assert(
      evaluateDecision(
        { ...input, candidates: [ids[0], model.id] },
        candidates,
        true,
      ).shortlist[1].disposition.includes("underlying model"),
    );
    const envelope = signDecision(snapshot);
    assert.deepEqual(verifyDecision(envelope).snapshot, snapshot);
    const tampered = structuredClone(envelope);
    tampered.snapshot.input.team_size++;
    assert.throws(() => verifyDecision(tampered), /cannot be verified/);
    const sponsored = candidates.map((c) => ({
      ...c,
      sponsored: true,
      advertiser_weight: 999,
    }));
    assert.deepEqual(
      evaluateDecision(input, sponsored, true).shortlist.map(
        (s) => s.disposition,
      ),
      snapshot.shortlist.map((s) => s.disposition),
    );
    await createFixtureReader(
      "reader-test-alice",
      "synthetic-local-password-alice-123",
      "projects_preview",
    );
    await createFixtureReader(
      "reader-test-bob",
      "synthetic-local-password-bob-12345",
      "projects_preview",
    );
    await createFixtureReader(
      "reader-test-free",
      "synthetic-local-password-free-1234",
      "free",
    );
    const alice = await readerLogin(
        "reader-test-alice",
        "synthetic-local-password-alice-123",
      ),
      bob = await readerLogin(
        "reader-test-bob",
        "synthetic-local-password-bob-12345",
      ),
      free = await readerLogin(
        "reader-test-free",
        "synthetic-local-password-free-1234",
      );
    await assert.rejects(
      saveProject(free, envelope, null, null),
      /entitlement/,
    );
    const saved = await saveProject(alice, envelope, null, null);
    assert.equal((await ownProjects(bob)).length, 0);
    await assert.rejects(ownProject(bob, saved.id));
    await assert.rejects(readerSession("admin-cookie-is-not-a-reader-session"));
    const first = await ownProject(alice, saved.id);
    assert.equal(first.revisions[0].envelope.snapshot.input.team_size, 3);
    await assert.rejects(
      db().query(
        "UPDATE decision_revisions SET envelope='{}' WHERE project_id=$1",
        [saved.id],
      ),
    );
    await assert.rejects(
      saveProject(alice, envelope, saved.id, 1),
      /explicitly refer/,
    );
    const revision = await buildDecision(
      { ...input, team_size: 4, previous_digest: digest(snapshot) },
      true,
    );
    await saveProject(alice, revision, saved.id, 1);
    const revised = await ownProject(alice, saved.id);
    assert.equal(revised.revisions.length, 2);
    assert.equal(revised.revisions[1].envelope.snapshot.input.team_size, 3);
    assert.equal(revised.revisions[0].envelope.snapshot.input.team_size, 4);
    await assert.rejects(saveProject(alice, revision, saved.id, 1), /changed/);
    const bobProject = await saveProject(bob, envelope, null, null);
    await simulateOwnChange(alice, saved.id);
    assert((await ownProject(alice, saved.id)).needs_review);
    assert.equal(
      (await ownProject(bob, bobProject.id)).needs_review,
      false,
      "Reader simulation cannot mutate another reader project",
    );
    const change = {
      entity_ids: [ids[0]],
      event_key: "synthetic-common-event",
      kind: "pricing",
      reported_on: null,
      evidence: [
        {
          source: "https://example.invalid/one",
          note: "Synthetic source one; this is not a live vendor claim.",
        },
      ],
      is_demo: true,
    };
    const articleId = randomUUID();
    await db().query(
      "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,is_demo) VALUES($1,$2,'SYNTHETIC affected article','ai-coding-tools',$3,'synthetic','Synthetic local excerpt','Synthetic local article summary',true)",
      [
        articleId,
        "synthetic-impact-" + articleId,
        "https://example.invalid/" + articleId,
      ],
    );
    await linkArticleEntities(
      {
        content_id: articleId,
        entity_ids: [ids[0]],
        rationale: "Synthetic article depends on this exact coding product.",
      },
      "fixture-editor",
    );
    const event = await queueDecisionChange(change);
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM editorial_change_tasks WHERE content_id=$1 AND change_id=$2",
          [articleId, event.id],
        )
      ).rows[0].n,
      1,
    );
    const duplicate = await queueDecisionChange({
      ...change,
      evidence: [
        {
          source: "https://example.invalid/two",
          note: "Synthetic second report of the same explicit event identity.",
        },
      ],
    });
    assert.equal(duplicate.id, event.id);
    assert(duplicate.duplicate);
    assert.equal(
      (
        await db().query(
          "SELECT evidence FROM decision_change_events WHERE id=$1",
          [event.id],
        )
      ).rows[0].evidence.length,
      2,
    );
    const after = await ownProject(alice, saved.id);
    assert.deepEqual(
      after.revisions[0].envelope,
      revised.revisions[0].envelope,
      "Change signals never silently rewrite saved costs/evidence",
    );
    await assert.rejects(
      reviewOwnTask(
        bob,
        saved.id,
        after.tasks[0].id,
        "reviewed",
        "This must not change another reader task.",
      ),
    );
    await reviewOwnTask(
      alice,
      saved.id,
      after.tasks[0].id,
      "triaged",
      "Synthetic owner triage; no real evaluation completed.",
    );
    assert(
      (await db().query("SELECT count(*)::int n FROM editorial_change_tasks"))
        .rows[0].n > 0,
    );
  },
);
test(
  "commercial review separates bookings, documented cash, delivery and synthetic reporting",
  { skip: !platformEnabled },
  async () => {
    const today = new Date().toISOString().slice(0, 10),
      record = {
        name: "DEMO disclosed distribution",
        placement: "research-support",
        scope:
          "Synthetic local distribution planning; no guaranteed reach or editorial influence.",
        starts_on: today,
        ends_on: today,
        content:
          "Synthetic disclosed campaign content; no favorable review is purchased.",
        content_version: 1,
        approval: "reviewed",
        inquiry: "recorded",
        booking: "approved",
        booking_reference: "SYNTHETIC local agreement receipt",
        payment_reference: null,
        refund_reference: null,
        delivery: "not_started",
        delivery_reference: "",
        disclosure: "SYNTHETIC disclosed sponsorship planning example only.",
        impressions: null,
        clicks: null,
        metrics_basis: "not_observed",
        expires_on: today,
        is_demo: true,
      };
    await assert.rejects(
      saveCommercial(
        { ...record, booking_reference: "" },
        "fixture-editor",
        null,
      ),
      /Agreed booking/,
    );
    const saved = await saveCommercial(record, "fixture-editor", null);
    await assert.rejects(
      saveCommercial(
        { ...record, name: "DEMO overlapping slot" },
        "fixture-editor",
        null,
      ),
      /capacity/,
    );
    await assert.rejects(
      saveCommercial(
        {
          ...record,
          id: saved.id,
          content:
            "Changed synthetic content that requires renewed editorial review.",
        },
        "fixture-editor",
        1,
      ),
      /new version/,
    );
    await assert.rejects(
      saveCommercial(
        { ...record, id: saved.id, impressions: 0 },
        "fixture-editor",
        1,
      ),
      /Missing delivery evidence/,
    );
    await recordFinance(
      {
        day: today,
        kind: "revenue",
        source: "Synthetic receipt",
        amount: 15,
        currency: "USD",
        observed: true,
        settlement: "cash",
        reference: "SYNTHETIC-CASH-RECEIPT-UNIT",
      },
      "fixture-editor",
    );
    const cash = (
      await db().query(
        "SELECT id FROM finance_entries WHERE reference='SYNTHETIC-CASH-RECEIPT-UNIT'",
      )
    ).rows[0].id;
    await saveCommercial(
      { ...record, id: saved.id, payment_reference: cash },
      "fixture-editor",
      1,
    );
    const stats = await businessOutcomes();
    assert.equal(stats.inquiries, 0);
    assert.equal(stats.bookings, 0);
    assert.equal(stats.documented_cash_references, 0);
    assert.equal(stats.paid_conversion, null);
    assert.equal(
      (await db().query("SELECT count(*)::int n FROM outbox")).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM content WHERE status='published'",
        )
      ).rows[0].n,
      0,
    );
  },
);
