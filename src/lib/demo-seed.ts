import { hash, token, emailHash } from "./security";
import { transaction } from "./db";
import { demoAllowed } from "./demo";
import { renderCampaign } from "./campaigns";
export const DATASET = "local-review-v1";
export function demoId(key: string) {
  const s = hash("savan-local-demo-v1:" + key).slice(0, 32);
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-8${s.slice(17, 20)}-${s.slice(20)}`;
}
export function assertDemoSeedEnvironment() {
  if (
    !demoAllowed() ||
    process.env.EMAIL_TRANSPORT !== "capture" ||
    [
      "EMAIL_ENABLED",
      "CAMPAIGNS_ENABLED",
      "LLM_ENABLED",
      "INGEST_ENABLED",
    ].some((k) => process.env[k] !== "false")
  )
    throw new Error(
      "Demo seed requires loopback development/test, explicit demo mode, capture-only email and all external services OFF",
    );
  const url = new URL(process.env.DATABASE_URL || "");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    ![
      "/discovery_local",
      ...(process.env.NODE_ENV === "test"
        ? ["/discovery_test", "/discovery_demo_test"]
        : []),
    ].includes(url.pathname)
  )
    throw new Error("Only the named isolated local databases may be seeded");
}
export async function seedDemo() {
  assertDemoSeedEnvironment();
  return transaction(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(584141)");
    const identity = (
      await c.query(
        "SELECT current_database() AS name,current_user AS username",
      )
    ).rows[0];
    if (
      ![
        "discovery_local",
        ...(process.env.NODE_ENV === "test"
          ? ["discovery_test", "discovery_demo_test"]
          : []),
      ].includes(identity.name) ||
      !["localdev", "localtest"].includes(identity.username)
    )
      throw new Error("Unexpected database identity");
    if (
      (await c.query("SELECT 1 FROM demo_datasets WHERE name=$1", [DATASET]))
        .rowCount
    )
      return { created: false };
    const now = Date.now(),
      at = (days: number) => new Date(now - days * 86400000),
      date = (days: number) => at(days).toISOString().slice(0, 10);
    const demo =
      "DEMO — fictional fixture, not a real announcement, price, customer or consent record.";
    const products = [
      {
        slug: "demo-coding-agent",
        name: "[DEMO] Coding Agent",
        vendor: "Demo Vendor A",
        symbol: "⌘",
        category: "AI Coding Tools",
        fit: "Fictional team coding assistant for evaluating the directory and pricing UI.",
      },
      {
        slug: "demo-model-gateway",
        name: "[DEMO] Model Gateway",
        vendor: "Demo Vendor B",
        symbol: "◈",
        category: "AI Infrastructure",
        fit: "Fictional gateway for reviewing model-routing and budget controls.",
      },
      {
        slug: "demo-security-monitor",
        name: "[DEMO] Security Monitor",
        vendor: "Demo Vendor C",
        symbol: "◎",
        category: "AI Security",
        fit: "Fictional security tool for reviewing policy and audit workflows.",
      },
    ];
    for (const p of products) {
      const record = {
        ...p,
        url: `https://demo.invalid/products/${p.slug}`,
        pricing:
          "DEMO pricing only — open pricing history to inspect fictional snapshots.",
        capabilities:
          demo +
          " Example features include workspace policies, usage controls and reviewable exports.",
        limitations:
          "No real software, performance evaluation, security certification or vendor relationship is represented.",
        checked: date(0),
        demo: true,
      };
      await c.query(
        "INSERT INTO products(slug,record,verified_at,is_demo) VALUES($1,$2,$3,true)",
        [p.slug, JSON.stringify(record), at(0)],
      );
    }
    const releases = [
      {
        key: "workspace",
        slug: "demo-coding-agent-workspace-controls",
        title: "[DEMO] Coding Agent adds workspace permission controls",
        vendor: "Demo Vendor A",
        category: "AI Coding Tools",
        status: "published",
        days: 0,
        summary:
          "DEMO: a fictional coding agent adds per-workspace command approval and a reviewable change log.",
        changes:
          "Fictional changes: workspace-specific command policies, a change-review panel, and an exportable approval log.",
        implications:
          "Demo evaluation: use a disposable repository to compare who can approve commands and whether review events are complete. These are decision criteria, not a measured security result.",
        alternatives:
          "For this demo, compare the fictional Model Gateway for budget controls and Security Monitor for audit exports.",
      },
      {
        key: "routing",
        slug: "demo-gateway-budget-routing",
        title: "[DEMO] Model Gateway introduces project budget routing",
        vendor: "Demo Vendor B",
        category: "AI Infrastructure",
        status: "published",
        days: 1,
        summary:
          "DEMO: a fictional gateway adds per-project budgets and a routing preview before requests are enabled.",
        changes:
          "Fictional changes: project caps, a route-preview panel, and an explicit fallback policy.",
        implications:
          "Demo evaluation: test what happens when a project reaches its cap. Compare fail-closed routing and reviewable fallback behavior without invoking an actual model.",
        alternatives:
          "Compare direct vendor integration with the fictional gateway workflow; no price or reliability winner is claimed.",
      },
      {
        key: "audit",
        slug: "demo-security-audit-export",
        title: "[DEMO] Security Monitor adds audit export review",
        vendor: "Demo Vendor C",
        category: "AI Security",
        status: "published",
        days: 2,
        summary:
          "DEMO: a fictional monitoring tool adds a human review step before exporting policy decisions.",
        changes:
          "Fictional changes: export preview, field redaction controls, and a review-status log.",
        implications:
          "Demo evaluation: inspect whether secrets or personal fields appear in the preview. This fixture is not a compliance assurance or security benchmark.",
        alternatives:
          "Compare manual review with the fictional monitor workflow, using identical synthetic events.",
      },
      {
        key: "ready",
        slug: "demo-release-ready-for-approval",
        title: "[DEMO] Ready for editorial publication",
        vendor: "Demo Vendor A",
        category: "AI Automation",
        status: "verified",
        days: 0,
        summary:
          "DEMO: a complete fictional announcement is staged as verified so you can test the final publication step.",
        changes:
          "Fictional release: a workflow preview with a human approval checkpoint.",
        implications:
          "Use this sample to publish locally, inspect the reader page, edit the copy, and verify that publication is cleared.",
        alternatives:
          "Compare the published demo examples and the incomplete draft below.",
      },
      {
        key: "draft",
        slug: "demo-draft-missing-context",
        title: "[DEMO] Draft awaiting source context",
        vendor: "",
        category: "AI Models",
        status: "draft",
        days: 0,
        summary:
          "DEMO: an intentionally incomplete draft. Publishing must be blocked until required fields and source review are complete.",
        changes: "",
        implications: "",
        alternatives: "",
      },
      {
        key: "conflict",
        slug: "demo-draft-conflicting-price-claim",
        title: "[DEMO] Draft with an unresolved pricing claim",
        vendor: "Demo Vendor B",
        category: "AI Business Tools",
        status: "draft",
        days: 0,
        summary:
          "DEMO: two fictional observations disagree on the same plan. Review the conflicting pricing snapshots before verifying this draft.",
        changes:
          "The fictional plan has conflicting observations; no current price is asserted.",
        implications:
          "Inspect the conflict and billing unit. A checked review box is not evidence that a real vendor offers either price.",
        alternatives:
          "Compare the two labeled demo snapshots and retain the decision in the audit trail.",
      },
    ];
    for (const r of releases) {
      const id = demoId("release:" + r.key),
        source = `https://demo.invalid/announcements/${r.slug}`,
        excerpt = demo + " " + r.summary + " " + r.changes;
      await c.query(
        "INSERT INTO content(id,slug,title,vendor,category,source_url,source_hash,source_excerpt,summary,key_changes,implications,alternatives,announced_at,status,verified_at,published_at,created_at,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,true)",
        [
          id,
          r.slug,
          r.title,
          r.vendor,
          r.category,
          source,
          hash(excerpt),
          excerpt,
          r.summary,
          r.changes,
          r.implications,
          r.alternatives,
          at(r.days),
          r.status,
          ["published", "verified"].includes(r.status) ? at(r.days) : null,
          r.status === "published" ? at(r.days) : null,
          at(r.days),
        ],
      );
      await c.query(
        "INSERT INTO content_evidence(content_id,claims,flags) VALUES($1,$2,$3)",
        [
          id,
          JSON.stringify([
            {
              text: "DEMO fixture, not independently verified news",
              quote: r.summary,
            },
          ]),
          r.key === "conflict"
            ? ["DEMO: fictional pricing conflict requires review"]
            : r.key === "draft"
              ? [
                  "DEMO: vendor, implications and alternatives are intentionally missing",
                ]
              : [],
        ],
      );
      await c.query(
        "INSERT INTO revisions(content_id,snapshot,actor) SELECT id,to_jsonb(content),$2 FROM content WHERE id=$1",
        [id, "demo-seed (fictional state)"],
      );
    }
    const pricing = [
      {
        key: "old",
        product: "demo-coding-agent",
        plan: "Demo Team",
        amount: 19,
        days: 21,
        verified: true,
        conflict: false,
      },
      {
        key: "previous",
        product: "demo-coding-agent",
        plan: "Demo Team",
        amount: 25,
        days: 5,
        verified: true,
        conflict: false,
      },
      {
        key: "current",
        product: "demo-coding-agent",
        plan: "Demo Team",
        amount: 29,
        days: 0,
        verified: true,
        conflict: false,
      },
      {
        key: "gateway-current",
        product: "demo-model-gateway",
        plan: "Demo Standard",
        amount: 39,
        days: 0,
        verified: true,
        conflict: false,
      },
      {
        key: "conflict-a",
        product: "demo-model-gateway",
        plan: "Demo Enterprise",
        amount: 49,
        days: 1,
        verified: false,
        conflict: true,
      },
      {
        key: "conflict-b",
        product: "demo-model-gateway",
        plan: "Demo Enterprise",
        amount: 59,
        days: 1,
        verified: false,
        conflict: true,
      },
      {
        key: "unverified",
        product: "demo-security-monitor",
        plan: "Demo Review",
        amount: 15,
        days: 0,
        verified: false,
        conflict: false,
      },
    ];
    for (const p of pricing)
      await c.query(
        "INSERT INTO pricing_snapshots(id,product_slug,plan,amount,currency,unit,source_url,observed_at,verified_at,conflict,note,created_at,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)",
        [
          demoId("price:" + p.key),
          p.product,
          p.plan,
          p.amount,
          "USD",
          "seat / month (DEMO)",
          `https://demo.invalid/products/${p.product}/pricing`,
          date(p.days),
          p.verified ? at(p.days) : null,
          p.conflict,
          demo +
            (p.conflict
              ? " Intentional conflicting observation for the review UI."
              : ""),
          new Date(at(p.days).getTime() + (p.key === "conflict-b" ? 1000 : 0)),
        ],
      );
    const subscribers = [
      {
        key: "builder",
        topics: ["AI News", "AI Coding Tools"],
        status: "active",
        marketing: false,
        release: true,
        pricing: false,
        channel: "search",
        days: 12,
      },
      {
        key: "architect",
        topics: ["AI News", "AI Infrastructure", "AI Security"],
        status: "active",
        marketing: false,
        release: false,
        pricing: true,
        channel: "direct",
        days: 9,
      },
      {
        key: "founder",
        topics: ["AI News", "AI Business Tools", "AI Automation"],
        status: "active",
        marketing: true,
        release: true,
        pricing: true,
        channel: "email",
        days: 6,
      },
      {
        key: "reader",
        topics: ["AI News", "AI Models"],
        status: "active",
        marketing: false,
        release: true,
        pricing: true,
        channel: "referral",
        days: 3,
      },
      {
        key: "cautious",
        topics: ["AI News", "AI Security"],
        status: "active",
        marketing: false,
        release: false,
        pricing: false,
        channel: "direct",
        days: 2,
      },
      {
        key: "pending",
        topics: ["AI News"],
        status: "pending",
        marketing: false,
        release: false,
        pricing: false,
        channel: "direct",
        days: 0,
      },
      {
        key: "unsubscribed",
        topics: ["AI Coding Tools"],
        status: "unsubscribed",
        marketing: false,
        release: false,
        pricing: false,
        channel: "email",
        days: 15,
      },
      {
        key: "suppressed",
        topics: ["AI Coding Tools"],
        status: "suppressed",
        marketing: false,
        release: false,
        pricing: false,
        channel: "search",
        days: 10,
      },
    ];
    const links = new Map<string, string>();
    for (const s of subscribers) {
      const id = demoId("subscriber:" + s.key),
        email = `demo-${s.key}@example.invalid`,
        raw = token(),
        purpose = s.status === "pending" ? "confirm" : "manage";
      links.set(s.key, raw);
      await c.query(
        "INSERT INTO subscribers(id,email,status,topics,marketing,release_alerts,pricing_alerts,acquisition,created_at,confirmed_at,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)",
        [
          id,
          email,
          s.status,
          s.topics,
          s.marketing,
          s.release,
          s.pricing,
          s.channel,
          at(s.days),
          s.status === "pending" ? null : at(Math.max(0, s.days - 1)),
        ],
      );
      await c.query(
        "INSERT INTO consent(subscriber_id,action,policy,details,created_at,is_demo) VALUES($1,$2,$3,$4,$5,true)",
        [
          id,
          "demo_fixture_not_real_consent",
          "demo-policy-not-real-consent",
          JSON.stringify({
            demo: true,
            notice: demo,
            topics: s.topics,
            productMarketing: s.marketing,
            releaseAlerts: s.release,
            pricingAlerts: s.pricing,
            status: s.status,
          }),
          at(s.days),
        ],
      );
      await c.query(
        "INSERT INTO tokens(digest,subscriber_id,purpose,expires_at) VALUES($1,$2,$3,$4)",
        [
          hash(raw),
          id,
          purpose,
          new Date(now + (purpose === "confirm" ? 1 : 90) * 86400000),
        ],
      );
      if (["unsubscribed", "suppressed"].includes(s.status))
        await c.query(
          "INSERT INTO suppressions(email_hash,reason,is_demo) VALUES($1,$2,true)",
          [emailHash(email), "DEMO fixture: " + s.status],
        );
      const oid = demoId("lifecycle:" + s.key);
      const envelope = {
        to: email,
        subject:
          "[DEMO] " +
          (purpose === "confirm"
            ? "Confirm fictional subscription"
            : "Manage fictional subscription"),
        text: `${demo} Local-only link: ${process.env.APP_URL}/newsletter/${purpose}?token=${raw}`,
      };
      await c.query(
        "INSERT INTO outbox(id,subscriber_id,kind,payload,state,is_demo) VALUES($1,$2,$3,$4,$5,true)",
        [
          oid,
          id,
          purpose === "confirm" ? "confirm" : "welcome",
          JSON.stringify({}),
          "captured",
        ],
      );
      await c.query("INSERT INTO email_previews(id,envelope) VALUES($1,$2)", [
        oid,
        JSON.stringify(envelope),
      ]);
    }
    const campaigns = [
      {
        key: "draft-news",
        name: "[DEMO] Newsletter draft — review and approve",
        kind: "newsletter",
        status: "draft",
        articleKeys: ["workspace", "routing"],
        priceKeys: [],
      },
      {
        key: "draft-product",
        name: "[DEMO] Optional product marketing draft",
        kind: "product",
        status: "draft",
        articleKeys: ["workspace"],
        priceKeys: [],
      },
      {
        key: "approved-release",
        name: "[DEMO] Release alert — approved, ready to queue",
        kind: "release",
        status: "approved",
        articleKeys: ["workspace"],
        priceKeys: [],
      },
      {
        key: "approved-price",
        name: "[DEMO] Pricing alert — approved, ready to queue",
        kind: "pricing",
        status: "approved",
        articleKeys: [],
        priceKeys: ["current"],
      },
      {
        key: "queued",
        name: "[DEMO] Newsletter — local capture queue",
        kind: "newsletter",
        status: "queued",
        articleKeys: ["routing", "audit"],
        priceKeys: [],
      },
      {
        key: "cancelled",
        name: "[DEMO] Cancelled campaign — no delivery",
        kind: "newsletter",
        status: "cancelled",
        articleKeys: ["audit"],
        priceKeys: [],
      },
      {
        key: "held",
        name: "[DEMO] Delivery held for editorial review",
        kind: "newsletter",
        status: "queued",
        articleKeys: ["workspace"],
        priceKeys: [],
      },
    ];
    for (const campaign of campaigns) {
      const id = demoId("campaign:" + campaign.key),
        subject = campaign.name,
        contentIds = campaign.articleKeys.map((k) => demoId("release:" + k)),
        priceIds = campaign.priceKeys.map((k) => demoId("price:" + k));
      const material =
        campaign.kind === "pricing"
          ? (
              await c.query(
                "SELECT p.*,r.record FROM pricing_snapshots p JOIN products r ON r.slug=p.product_slug WHERE p.id=ANY($1::uuid[]) ORDER BY p.id",
                [priceIds],
              )
            ).rows.map((p) => ({ ...p, version: 0 }))
          : (
              await c.query(
                "SELECT * FROM content WHERE id=ANY($1::uuid[]) ORDER BY id",
                [contentIds],
              )
            ).rows;
      const reviewHash = hash(
        JSON.stringify({
          subject,
          kind: campaign.kind,
          topics: ["AI News"],
          content: material,
        }),
      );
      await c.query(
        "INSERT INTO campaigns(id,name,subject,kind,topics,content_ids,price_ids,status,approved_by,approved_at,scheduled_at,review_hash,is_demo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)",
        [
          id,
          campaign.name,
          subject,
          campaign.kind,
          ["AI News"],
          contentIds,
          priceIds,
          campaign.status,
          campaign.status === "draft"
            ? null
            : "DEMO fixture approval — not a real send authorization",
          campaign.status === "draft" ? null : new Date(now - 600000),
          new Date(now - 60000),
          campaign.status === "draft" ? null : reviewHash,
        ],
      );
      if (["queued", "held", "cancelled"].includes(campaign.key)) {
        const targets =
          campaign.key === "queued" ? ["reader", "founder"] : ["builder"];
        for (const key of targets) {
          const sid = demoId("subscriber:" + key),
            oid = demoId(`campaign-outbox:${campaign.key}:${key}`),
            raw = links.get(key)!,
            state =
              campaign.key === "held"
                ? "needs_review"
                : campaign.key === "cancelled"
                  ? "cancelled"
                  : key === "reader"
                    ? "captured"
                    : "pending";
          const payload = {
            token: raw,
            subject,
            materialDigest: hash(JSON.stringify(material)),
            content: material.map((a) => ({ id: a.id, version: a.version })),
            demo: true,
          };
          await c.query(
            "INSERT INTO outbox(id,subscriber_id,kind,payload,state,campaign_id,is_demo) VALUES($1,$2,$3,$4,$5,$6,true)",
            [
              oid,
              sid,
              campaign.kind,
              JSON.stringify(state === "captured" ? {} : payload),
              state,
              id,
            ],
          );
          if (state === "captured") {
            const envelope = {
              to: `demo-${key}@example.invalid`,
              ...renderCampaign(
                subject,
                material,
                process.env.APP_URL!,
                raw,
                "DEMO ONLY — fictional capture, no mailing address or actual delivery",
                "releases",
                id,
                true,
              ),
            };
            await c.query(
              "INSERT INTO email_previews(id,envelope) VALUES($1,$2)",
              [oid, JSON.stringify(envelope)],
            );
          }
        }
      }
    }
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,$2,$3,$4)",
      [
        "local-demo-seed",
        "demo_dataset_created",
        DATASET,
        JSON.stringify({
          demo: true,
          releases: 6,
          products: 3,
          pricingSnapshots: 7,
          subscribers: 8,
          campaigns: 7,
          externalCalls: 0,
        }),
      ],
    );
    await c.query("INSERT INTO demo_datasets(name) VALUES($1)", [DATASET]);
    return {
      created: true,
      releases: 6,
      products: 3,
      prices: 7,
      subscribers: 8,
      campaigns: 7,
    };
  });
}
