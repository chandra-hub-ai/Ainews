import { reviewRequested } from "./review-policy";
import { randomUUID } from "node:crypto";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { db, transaction } from "./db";
import { hash, publicUrl } from "./security";
import { permissionReady } from "./sources";
const allowed = new Set(["https://github.blog/feed/"]);
export function approvedFeed(value: string) {
  if (!allowed.has(value)) throw new Error("Feed not allowlisted");
  return publicUrl(value);
}
export type FeedItem = {
  title: string;
  url: string;
  excerpt: string;
  announcedAt: Date | null;
};
export function sourceFlags(text: string) {
  const flags: string[] = [];
  if (/(?:\$\s*\d|\b(?:USD|EUR|GBP)\b|pricing|per month|per token)/i.test(text))
    flags.push("Pricing requires a fresh, unit-specific source check");
  if (
    /ignore (?:previous|all)|system prompt|execute command|publish immediately/i.test(
      text,
    )
  )
    flags.push("Potential prompt injection: treat source as untrusted data");
  if (/benchmark|faster than|best[- ]performing|outperform/i.test(text))
    flags.push("Performance claim requires benchmark evidence and methodology");
  return flags;
}
function plain(value: unknown) {
  return (
    typeof value === "string"
      ? value
      : typeof value === "number"
        ? String(value)
        : ""
  )
    .replace(/<[^>]*>/g, "")
    .trim();
}
export function parseFeed(xml: string, sourceUrl: string): FeedItem[] {
  const source = approvedFeed(sourceUrl);
  if (
    Buffer.byteLength(xml) > 1000000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml) ||
    XMLValidator.validate(xml) !== true
  )
    throw new Error("Unsafe or invalid XML");
  const feed = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    processEntities: false,
  }).parse(xml);
  let raw = feed.rss?.channel?.item ?? feed.feed?.entry;
  if (raw === undefined) {
    if (!feed.rss?.channel && !feed.feed) throw new Error("Unsupported feed");
    return [];
  }
  if (!Array.isArray(raw)) raw = [raw];
  const result: FeedItem[] = [];
  for (const item of raw.slice(0, 100)) {
    const title = plain(item.title?.["#text"] ?? item.title).slice(0, 300);
    let link = item.link;
    if (Array.isArray(link))
      link = link.find(
        (l: Record<string, string>) =>
          !l["@_rel"] || l["@_rel"] === "alternate",
      );
    const urlValue = typeof link === "string" ? link : link?.["@_href"];
    if (!title || typeof urlValue !== "string") continue;
    let url: URL;
    try {
      url = publicUrl(urlValue);
    } catch {
      continue;
    }
    if (url.hostname !== source.hostname) continue;
    url.hash = "";
    for (const key of [...url.searchParams.keys()])
      if (key.startsWith("utm_") || ["fbclid", "gclid"].includes(key))
        url.searchParams.delete(key);
    const excerpt = plain(
      item.description ??
        item.summary?.["#text"] ??
        item.summary ??
        item.content?.["#text"] ??
        item.content ??
        item["content:encoded"],
    ).slice(0, 8000);
    const date = plain(item.pubDate ?? item.published ?? item.updated);
    result.push({
      title,
      url: url.href,
      excerpt,
      announcedAt: Number.isFinite(Date.parse(date)) ? new Date(date) : null,
    });
  }
  return result;
}
export async function ingestItems(items: FeedItem[], sourceId?: string) {
  let inserted = 0;
  for (const item of items) {
    await transaction(async (c) => {
      await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [item.url]);
      const fingerprint = hash(
        JSON.stringify([item.title, item.excerpt, item.announcedAt]),
      );
      let row = (
        await c.query("SELECT * FROM content WHERE source_url=$1 FOR UPDATE", [
          item.url,
        ])
      ).rows[0];
      const flags = sourceFlags(item.title + " " + item.excerpt);
      if (!row) {
        const id = randomUUID();
        const slug =
          item.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 90) +
          "-" +
          hash(item.url).slice(0, 8);
        row = (
          await c.query(
            "INSERT INTO content(id,slug,title,category,source_url,source_hash,source_excerpt,summary,announced_at) VALUES($1,$2,$3,'AI News',$4,$5,$6,$7,$8) RETURNING *",
            [
              id,
              slug,
              item.title,
              item.url,
              fingerprint,
              item.excerpt,
              item.excerpt.slice(0, 600) ||
                "Source text missing: review required",
              item.announcedAt,
            ],
          )
        ).rows[0];
        if (sourceId)
          await c.query("UPDATE content SET source_id=$2 WHERE id=$1", [
            id,
            sourceId,
          ]);
        inserted++;
        await c.query(
          "INSERT INTO audit(actor,action,entity) VALUES('ingestion','draft_created',$1)",
          [id],
        );
      } else if (row.source_hash !== fingerprint) {
        await c.query(
          "INSERT INTO revisions(content_id,snapshot,actor) VALUES($1,$2,$3)",
          [row.id, JSON.stringify(row), "ingestion"],
        );
        await c.query(
          "UPDATE content SET title=$2,source_hash=$3,source_excerpt=$4,summary=$5,announced_at=$6,status='draft',verified_at=null,published_at=null,version=version+1 WHERE id=$1",
          [
            row.id,
            item.title,
            fingerprint,
            item.excerpt,
            item.excerpt.slice(0, 600),
            item.announcedAt,
          ],
        );
        flags.push("Source changed: all editorial claims need fresh review");
        await c.query(
          "INSERT INTO audit(actor,action,entity) VALUES('ingestion','source_changed_requires_review',$1)",
          [row.id],
        );
      } else return;
      await c.query(
        "INSERT INTO content_evidence(content_id,claims,flags) VALUES($1,'[]',$2) ON CONFLICT(content_id) DO UPDATE SET claims='[]',flags=$2,generated_at=now()",
        [row.id, flags],
      );
    });
  }
  return inserted;
}
export async function ingest(transport: typeof fetch = fetch) {
  if (reviewRequested() || process.env.INGEST_ENABLED !== "true")
    return { disabled: true };
  return runDueSources(
    transport,
    () => new Date(),
    () => AbortSignal.timeout(10000),
    () => !reviewRequested() && process.env.INGEST_ENABLED === "true",
  );
}
// Test-only seam: cannot be invoked against the persistent review database or
// with the native external transport. Production always enters through ingest().
export async function checkDueSources(
  transport: typeof fetch,
  clock = () => new Date(),
  deadline = () => AbortSignal.timeout(10000),
) {
  const url = new URL(process.env.TEST_DATABASE_URL || "http://invalid");
  if (
    process.env.NODE_ENV !== "test" ||
    process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.endsWith("_test") ||
    transport === fetch
  )
    throw new Error(
      "Disposable test database and explicit fake transport required",
    );
  return runDueSources(transport, clock, deadline);
}
async function runDueSources(
  transport: typeof fetch,
  clock = () => new Date(),
  deadline = () => AbortSignal.timeout(10000),
  permitted = () => true,
) {
  const candidates = (
    await db().query(
      "SELECT id FROM sources WHERE enabled=true AND (next_check_at IS NULL OR next_check_at<=$1) ORDER BY next_check_at NULLS FIRST,id LIMIT 10",
      [clock()],
    )
  ).rows;
  let inserted = 0,
    checked = 0;
  for (const candidate of candidates) {
    const c = await db().connect();
    const lock = "monitor:" + candidate.id;
    let locked = false;
    try {
      locked = (
        await c.query("SELECT pg_try_advisory_lock(hashtext($1)) AS ok", [lock])
      ).rows[0].ok;
      if (!locked) continue;
      const source = (
        await c.query("SELECT * FROM sources WHERE id=$1", [candidate.id])
      ).rows[0];
      if (
        !source?.enabled ||
        (source.next_check_at &&
          source.next_check_at.getTime() > clock().getTime())
      )
        continue;
      if (!permitted()) break;
      checked++;
      await c.query("UPDATE sources SET last_attempt_at=$2 WHERE id=$1", [
        source.id,
        clock(),
      ]);
      try {
        if (!permissionReady(source, clock()))
          throw new Error("Permission review required");
        const url = approvedFeed(source.url);
        const headers: Record<string, string> = {
          "User-Agent": "SavanDiscovery/0.1 source-monitor",
        };
        if (source.etag) headers["If-None-Match"] = source.etag;
        if (source.last_modified)
          headers["If-Modified-Since"] = source.last_modified;
        const signal = deadline();
        const response = await transport(url, {
          redirect: "error",
          signal,
          headers,
        });
        if (response.redirected || (response.url && response.url !== url.href))
          throw new Error("Redirect refused");
        let count = 0;
        if (response.status === 304) {
          if (
            !source.last_success_at ||
            (!source.etag && !source.last_modified)
          )
            throw new Error("Unsolicited 304");
        } else {
          if (!response.ok || !response.body)
            throw new Error("Unavailable feed");
          const reader = response.body.getReader();
          const chunks: Uint8Array[] = [];
          let size = 0;
          const abort = () => {
            void reader.cancel().catch(() => {});
          };
          signal.addEventListener("abort", abort, { once: true });
          try {
            while (true) {
              signal.throwIfAborted();
              const { done, value } = await reader.read();
              signal.throwIfAborted();
              if (done) break;
              size += value.length;
              if (size > 1000000) {
                abort();
                throw new Error("Feed too large");
              }
              chunks.push(value);
            }
          } finally {
            if (signal.aborted) abort();
            signal.removeEventListener("abort", abort);
            reader.releaseLock();
          }
          const items = parseFeed(
            Buffer.concat(chunks).toString("utf8"),
            source.url,
          );
          count = items.length;
          inserted += await ingestItems(items, source.id);
        }
        const clean = (v: string | null) =>
          v && v.length <= 500 && !/[\r\n]/.test(v) ? v : null;
        await c.query(
          "UPDATE sources SET last_success_at=$4,next_check_at=$4::timestamptz+polling_minutes*interval '1 minute',consecutive_failures=0,etag=$2,last_modified=$3 WHERE id=$1",
          [
            source.id,
            response.status === 304
              ? source.etag
              : clean(response.headers.get("etag")),
            response.status === 304
              ? source.last_modified
              : clean(response.headers.get("last-modified")),
            clock(),
          ],
        );
        await c.query(
          "INSERT INTO ingestion_runs(source_id,status,detail) VALUES($1,'success',$2)",
          [
            source.id,
            response.status === 304
              ? "Not modified (304)"
              : `${count} items examined`,
          ],
        );
      } catch {
        await c.query(
          "UPDATE sources SET consecutive_failures=least(consecutive_failures+1,100),next_check_at=$2::timestamptz+least(10080,polling_minutes*power(2,least(consecutive_failures+1,8))) * interval '1 minute' WHERE id=$1",
          [source.id, clock()],
        );
        await c.query(
          "INSERT INTO ingestion_runs(source_id,status,detail) VALUES($1,'failed','Permission, allowlist, transport or feed validation failed')",
          [source.id],
        );
      }
    } finally {
      try {
        if (locked)
          await c.query("SELECT pg_advisory_unlock(hashtext($1))", [lock]);
      } finally {
        c.release();
      }
    }
  }
  return { inserted, checked };
}
