import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import {
  parseImport,
  entrySchema,
  comparable,
  type DataConnector,
} from "../src/lib/data/schema";
import { syntheticEntries } from "../src/lib/data/fixtures";
import {
  digest,
  previewImport,
  applyImport,
  reviewData,
  listEntities,
  entityDetails,
  compareEntities,
  entityHistory,
  entityEvidence,
  eligible,
  dataPreviewAllowed,
} from "../src/lib/data/store";
const enabled = Boolean(process.env.TEST_DATABASE_URL);
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
after(async () => {
  if (enabled) await db().end();
});
test("shared schema distinguishes missing price from zero and missing capability from false", () => {
  const e = syntheticEntries();
  assert(entrySchema.safeParse(e[1]).success);
  assert(entrySchema.safeParse(e[2]).success);
  const wrong = structuredClone(e[1]);
  const o = wrong.observations.find((o) => o.kind === "pricing")!;
  if (o.kind === "pricing") o.amount = 0;
  assert(!entrySchema.safeParse(wrong).success);
  assert.equal(
    e[1].observations.find((o) => o.kind === "capability")?.kind,
    "capability",
  );
});
test("bounded strict imports reject unsafe fields, URLs, counts and sizes without transport", () => {
  assert.throws(() => parseImport([]));
  assert.throws(() => parseImport(Array(21).fill({})));
  assert.throws(() => parseImport(["x".repeat(262145)]));
  const e = syntheticEntries()[0];
  assert("error" in parseImport([{ ...e, secret: "reject" }])[0]);
  const bad = structuredClone(e);
  bad.observations[0].provenance.url = "http://127.0.0.1/private";
  assert("error" in parseImport([bad])[0]);
  let calls = 0;
  const fake: DataConnector = {
    id: "fake-test",
    convert(input) {
      calls++;
      return input as unknown[];
    },
  };
  assert.equal(parseImport([e], fake)[0].entry?.identity.type, "tool");
  assert.equal(calls, 1);
});
test("evaluation compatibility refuses mismatched or missing protocols, dates and exact versions", () => {
  const a = syntheticEntries()[1].observations.find(
      (o) => o.kind === "evaluation",
    )!,
    b = syntheticEntries()[2].observations.find(
      (o) => o.kind === "evaluation",
    )!;
  assert(!comparable(a, b));
  const x = structuredClone(a),
    y = structuredClone(a);
  if (x.kind === "evaluation" && y.kind === "evaluation") {
    x.evaluated_on = y.evaluated_on = new Date().toISOString().slice(0, 10);
    assert(comparable(x, y));
    y.configuration = null;
    assert(!comparable(x, y));
  }
});
test("source URLs never trigger transport during connector conversion", () => {
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (() => {
    calls++;
    throw Error("Transport forbidden");
  }) as typeof fetch;
  try {
    parseImport(syntheticEntries());
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
test("eligibility requires review attribution, permission and non-demo classification", () => {
  assert(!eligible({ state: "approved", permission: "allowed" }, false));
  assert(
    !eligible(
      {
        state: "approved",
        permission: "restricted",
        actor: "editor",
        reviewed_on: "today",
      },
      false,
    ),
  );
  assert(
    !eligible(
      {
        state: "approved",
        permission: "allowed",
        actor: "editor",
        reviewed_on: "today",
      },
      true,
    ),
  );
  assert(
    eligible(
      {
        state: "approved",
        permission: "allowed",
        actor: "editor",
        reviewed_on: "today",
      },
      false,
    ),
  );
});
test("data preview refuses production, owner and review environments", () => {
  const before = { ...process.env };
  try {
    process.env.DATA_LOCAL_PREVIEW = "true";
    Object.assign(process.env, { NODE_ENV: "development" });
    process.env.REVIEW_MODE = "false";
    process.env.DATABASE_URL = "postgresql://x:y@127.0.0.1/discovery_local";
    assert(!dataPreviewAllowed());
    process.env.DATABASE_URL = "postgresql://x:y@127.0.0.1/discovery_data_test";
    assert(dataPreviewAllowed());
    Object.assign(process.env, { NODE_ENV: "production" });
    assert(!dataPreviewAllowed());
  } finally {
    process.env = before;
  }
});
test(
  "transactional imports, immutable evidence, ambiguity, review boundaries, history and bounded readers",
  { skip: !enabled },
  async () => {
    const special =
      new URL(process.env.DATABASE_URL!).pathname === "/discovery_data_test";
    if (!special) {
      assert.equal((await listEntities()).length, 0);
      return;
    }
    process.env.DATA_LOCAL_PREVIEW = "true";
    process.env.PUBLICATION_ENABLED = "false";
    const actor = "data-test-editor",
      entries = syntheticEntries();
    const batch = await previewImport(entries, actor);
    assert(batch.preview.every((p) => p.state === "addition"));
    const applied = await applyImport(batch.id, actor);
    assert.equal(applied.added, 3);
    assert.deepEqual(await applyImport(batch.id, actor), applied);
    const again = await previewImport(entries, actor);
    assert((await applyImport(again.id, actor)).unchanged === 3);
    assert.equal(
      (await db().query("SELECT count(*)::int n FROM data_observations"))
        .rows[0].n,
      12,
    );
    assert.equal((await listEntities()).length, 0);
    assert.equal(
      (await listEntities({ scope: "preview", q: "Example alias 1" })).length,
      1,
    );
    assert.equal(
      (await listEntities({ scope: "preview", type: "model" })).length,
      2,
    );
    assert.equal(
      (await listEntities({ scope: "preview", vendor: "unknown" })).length,
      0,
    );
    assert.equal(
      (await listEntities({ scope: "preview", offset: 2, limit: 1 })).length,
      1,
    );
    assert.equal(await entityDetails("missing", "preview"), null);
    await assert.rejects(
      compareEntities(["demo-data-1", "missing"], "preview"),
    );
    await assert.rejects(
      compareEntities(["demo-data-1", "demo-data-1"], "preview"),
    );
    assert.equal(
      (await compareEntities(["demo-data-1", "demo-data-2"], "preview")).length,
      2,
    );
    assert.equal((await entityHistory("demo-data-1", "preview")).length, 2);
    assert.equal((await entityEvidence("demo-data-1", "preview")).length, 4);
    const changed = structuredClone(entries[0]);
    changed.observations[0].provenance.excerpt = "Changed immutable source";
    assert.equal(
      (await previewImport([changed], actor)).preview[0].state,
      "rejected",
    );
    const ambiguous = structuredClone(entries[0]);
    ambiguous.identity.id = randomUUID();
    ambiguous.profile.slug = "ambiguous-demo";
    const match = await previewImport([ambiguous], actor);
    assert.equal(match.preview[0].state, "ambiguous");
    assert.equal((await applyImport(match.id, actor)).ambiguous, 1);
    const changedVersion = structuredClone(entries[1]);
    changedVersion.identity.exact_version = "changed";
    assert.equal(
      (await previewImport([changedVersion], actor)).preview[0].state,
      "rejected",
    );
    const exact = structuredClone(entries[1]);
    exact.identity.id = randomUUID();
    exact.identity.exact_version = "other-exact-version";
    exact.profile.slug = "exact-version-demo";
    assert.equal(
      (await previewImport([exact], actor)).preview[0].state,
      "addition",
    );
    const duplicate = await previewImport([entries[0], entries[0]], actor);
    assert.equal(duplicate.preview[1].state, "rejected");
    const correction = structuredClone(entries[0]);
    correction.observations = [
      { ...correction.observations[0], key: "profile-v1" },
      ...correction.observations
        .filter((o) => o.kind === "pricing")
        .map((o) => ({
          ...o,
          key: "price-correction",
          change: "correction" as const,
          replaces: "price-v1",
          change_note: "Corrected synthetic amount; original remains stored.",
          ...(o.kind === "pricing" ? { amount: 15 } : {}),
        })),
    ];
    const corrections = await previewImport([correction], actor);
    await applyImport(corrections.id, actor);
    assert.equal((await entityHistory("demo-data-1", "preview")).length, 3);
    const old = (
      await db().query(
        "SELECT * FROM data_observations WHERE entity_slug='demo-data-1' AND external_key='price-v1'",
      )
    ).rows[0];
    assert.equal(old.payload.amount, 12);
    await assert.rejects(
      db().query(
        "UPDATE data_observations SET payload=payload||'{\"amount\":99}' WHERE id=$1",
        [old.id],
      ),
    );
    await assert.rejects(
      reviewData(
        "observation",
        old.id,
        "0".repeat(64),
        { state: "approved", permission: "allowed", note: "Test" },
        actor,
      ),
    );
    await reviewData(
      "observation",
      old.id,
      digest(old),
      {
        state: "approved",
        permission: "unknown",
        note: "Evidence reviewed; permission unresolved",
      },
      actor,
    );
    assert.equal((await listEntities()).length, 0);
    const saved = (await entityEvidence("demo-data-1", "preview")).find(
      (o) => o.id === old.id,
    )!;
    assert.equal(saved.provenance.published_on, null);
    assert.equal(
      saved.provenance.url,
      "https://example.invalid/synthetic-evidence",
    );
    await assert.rejects(applyImport(batch.id, "another-actor"));
    const conflicting = structuredClone(entries[0]);
    conflicting.observations = [
      conflicting.observations[0],
      { ...old.payload, key: "conflicting-price", amount: 77 },
    ];
    const conflictBatch = await previewImport([conflicting], actor);
    assert(
      "conflicts" in conflictBatch.preview[0] &&
        conflictBatch.preview[0].conflicts?.includes("price-v1"),
    );
    await applyImport(conflictBatch.id, actor);
    assert.equal(
      (
        await db().query("SELECT review FROM data_observations WHERE id=$1", [
          old.id,
        ])
      ).rows[0].review.state,
      "conflict",
    );
    const legacy = structuredClone(entries[0]);
    legacy.profile.slug = "demo-legacy-match";
    legacy.profile.name = "DEMO Legacy Tool";
    legacy.identity.id = randomUUID();
    await db().query(
      "INSERT INTO products(slug,record,is_demo) VALUES($1,$2,true)",
      [legacy.profile.slug, JSON.stringify(legacy.profile)],
    );
    const legacyPreview = await previewImport([legacy], actor);
    assert.equal(legacyPreview.preview[0].state, "legacy-match");
    assert.equal((await applyImport(legacyPreview.id, actor)).rejected, 1);
    const legacyApproved = await previewImport([legacy], actor);
    await applyImport(legacyApproved.id, actor, false, true);
    assert.equal(
      (
        await db().query("SELECT data_identity FROM products WHERE slug=$1", [
          legacy.profile.slug,
        ])
      ).rows[0].data_identity.id,
      legacy.identity.id,
    );
    const aged = structuredClone(entries[2]);
    aged.observations = [structuredClone(aged.observations[0])];
    aged.observations[0].key = "aged-profile";
    aged.observations[0].provenance.observed_on = "2020-01-01";
    const ageBatch = await previewImport([aged], actor);
    await applyImport(ageBatch.id, actor);
    const agedRow = (
      await db().query(
        "SELECT * FROM data_observations WHERE entity_slug=$1 AND external_key='aged-profile'",
        [aged.profile.slug],
      )
    ).rows[0];
    await assert.rejects(
      reviewData(
        "observation",
        agedRow.id,
        digest(agedRow),
        {
          state: "approved",
          permission: "allowed",
          note: "Cannot refresh old evidence by review",
        },
        actor,
      ),
    );
    await reviewData(
      "observation",
      agedRow.id,
      digest(agedRow),
      {
        state: "withdrawn",
        permission: "restricted",
        note: "Synthetic stale record withdrawn",
      },
      actor,
    );
    assert.equal(
      (
        await db().query(
          "SELECT count(*)::int n FROM content WHERE status='published'",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (await db().query("SELECT count(*)::int n FROM outbox")).rows[0].n,
      0,
    );
  },
);

test("comparison journey supports URL-stable add/remove, three selections, explicit empty and compatible defaults", async () => {
  const { comparisonJourney, comparisonHref, addComparison, removeComparison } =
    await import("../src/lib/comparison-journey");
  const profiles = syntheticEntries().map((e) => ({
    ...e.profile,
    entity_type: e.identity.type,
    exact_version: e.identity.exact_version,
  }));
  const defaults = comparisonJourney(profiles, { type: "model" });
  assert.equal(defaults.selected.length, 2);
  assert(defaults.selected.every((p) => p.entity_type === "model"));
  const three = addComparison(
    addComparison(addComparison([], profiles[0].slug), profiles[1].slug),
    profiles[2].slug,
  );
  assert.throws(() => addComparison(three, "fourth"));
  assert.throws(() => comparisonHref([...three, "fourth"]));
  const url = new URL(
    comparisonHref(three, { type: "all" }),
    "http://localhost",
  );
  const query = Object.fromEntries(url.searchParams);
  const first = comparisonJourney(profiles, query),
    refresh = comparisonJourney(profiles, query);
  assert.deepEqual(first.slugs, refresh.slugs);
  assert.equal(first.selected.length, 3);
  assert(first.crossType);
  const removed = removeComparison(three, profiles[1].slug);
  assert.equal(removed.length, 2);
  assert.deepEqual(
    comparisonJourney(profiles, query).slugs,
    three,
    "Back to prior URL restores prior selections",
  );
  assert.equal(
    comparisonJourney(profiles, { left: "", right: "" }).selected.length,
    0,
  );
  assert.equal(
    comparisonJourney(profiles, { left: profiles[1].slug, right: "" }).selected
      .length,
    1,
  );
  assert(
    comparisonJourney(profiles, {
      left: "private-or-missing",
      right: profiles[0].slug,
    }).errors.length,
  );
  assert(
    comparisonJourney(profiles, {
      left: profiles[0].slug,
      right: profiles[0].slug,
    }).errors.length,
  );
});

test("approval never implies entity release and disabled publication refuses before database work", async () => {
  const { entityReleased, releaseEntity } =
    await import("../src/lib/data/store");
  assert(
    !entityReleased({
      state: "approved",
      permission: "allowed",
      actor: "editor",
      reviewed_on: new Date().toISOString(),
    }),
  );
  assert(
    !entityReleased({
      state: "approved",
      permission: "allowed",
      released_on: "2099-01-01",
    }),
  );
  assert(
    entityReleased({
      state: "approved",
      permission: "allowed",
      released_on: "2020-01-01",
    }),
  );
  const prior = process.env.PUBLICATION_ENABLED;
  process.env.PUBLICATION_ENABLED = "false";
  try {
    await assert.rejects(
      releaseEntity("never-read", "0".repeat(64), "editor"),
      /Publication is disabled/,
    );
  } finally {
    if (prior === undefined) delete process.env.PUBLICATION_ENABLED;
    else process.env.PUBLICATION_ENABLED = prior;
  }
});
