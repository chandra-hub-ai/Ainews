import { products as seedProducts, guides } from "../catalog";
import { db, configured, transaction } from "../db";
import { admin } from "../security";
// The index is a repeatable projection. Every read rechecks the current release pointer,
// review permission and withdrawal, so stale index entries never grant access.
export async function rebuildSearch() {
  return transaction(async (c) => {
    await c.query("DELETE FROM search_documents");
    await c.query(
      `INSERT INTO search_documents SELECT 'offline:'||d.id,r.id::text,(r.document->>'title'),(r.document->>'summary'),(r.document->>'body'),ARRAY(SELECT jsonb_array_elements_text(r.document->'aliases')),ARRAY(SELECT jsonb_array_elements_text(r.document->'topics')),d.kind,'/library/'||d.slug,setweight(to_tsvector('simple',(r.document->>'title')),'A')||setweight(to_tsvector('simple',(r.document->'aliases')::text),'A')||to_tsvector('simple',(r.document->>'summary')||' '||(r.document->>'body')||' '||(r.document->'topics')::text) FROM offline_documents d JOIN offline_revisions r ON r.id=d.released_id WHERE NOT d.synthetic AND NOT d.withdrawn AND (r.review->>'state')='approved' AND (r.review->>'permission')='allowed'`,
    );
    return {
      indexed: (await c.query("SELECT count(*)::int n FROM search_documents"))
        .rows[0].n,
    };
  });
}
export type SearchResult = {
  key: string;
  revision: string;
  kind: string;
  title: string;
  summary: string;
  body: string;
  aliases: string[];
  topics: string[];
  href: string;
  draft: boolean;
  rank: number;
  snippet: string;
};
export async function searchContent(input: {
  q: string;
  kind?: string;
  topic?: string;
  page?: number;
  preview?: boolean;
}): Promise<{ rows: SearchResult[]; total: number; page: number }> {
  if (input.preview) await admin();
  if (!configured()) return { rows: [], total: 0, page: 1 };
  const q = input.q.trim().slice(0, 160),
    page = Math.max(1, Math.min(100000, Math.floor(input.page || 1))),
    kind = input.kind || "",
    topic = input.topic || "";
  if (!q) return { rows: [], total: 0, page };
  const sql = `WITH corpus AS (
 SELECT d.id::text key,r.id::text revision,d.kind,(r.document->>'title') title,(r.document->>'summary') summary,(r.document->>'body') body,ARRAY(SELECT jsonb_array_elements_text(r.document->'aliases')) aliases,ARRAY(SELECT jsonb_array_elements_text(r.document->'topics')) topics,CASE WHEN $4 THEN '/admin/preview/item?slug='||d.slug ELSE '/library/'||d.slug END href,$4 draft FROM offline_documents d JOIN offline_revisions r ON r.id=CASE WHEN $4 THEN d.candidate_id ELSE d.released_id END WHERE d.synthetic=false AND ($4 OR (NOT d.withdrawn AND (r.review->>'state')='approved' AND (r.review->>'permission')='allowed'))
 UNION ALL SELECT id::text,version::text,'update',title,summary,source_excerpt||' '||implications||' '||key_changes,ARRAY[]::text[],ARRAY[category],'/releases/'||slug,false FROM reader_content WHERE NOT $4 AND status='published' AND is_demo=false
 UNION ALL SELECT slug,version::text,COALESCE(data_identity->>'type','tool'),record->>'name',record->>'fit',(record->>'capabilities')||' '||(record->>'limitations'),ARRAY(SELECT jsonb_array_elements_text(COALESCE(data_identity->'aliases','[]'::jsonb))),ARRAY[record->>'category'],'/products/'||slug,false FROM reader_products p WHERE NOT $4 AND NOT p.is_demo AND p.verified_at IS NOT NULL AND (p.data_identity IS NULL OR ((p.data_review->>'state')='approved' AND (p.data_review->>'permission')='allowed' AND (p.data_review->>'released_on') IS NOT NULL AND EXISTS(SELECT 1 FROM data_observations o WHERE o.entity_slug=p.slug AND (o.payload->>'kind')='profile' AND (o.review->>'state')='approved' AND (o.review->>'permission')='allowed' AND o.created_at<=((p.data_review->>'released_on'))::timestamptz)))
 UNION ALL SELECT s.record->>'slug','static-reference','tool',s.record->>'name',s.record->>'fit',(s.record->>'capabilities')||' '||(s.record->>'limitations'),ARRAY[]::text[],ARRAY[s.record->>'category'],'/products/'||(s.record->>'slug'),false FROM jsonb_array_elements($6::jsonb) s(record) WHERE NOT $4 AND NOT EXISTS(SELECT 1 FROM products p WHERE p.slug=s.record->>'slug')
 UNION ALL SELECT s.record->>'slug','static-framework','analysis',s.record->>'title',s.record->>'description',s.record->>'body',ARRAY[]::text[],ARRAY[s.record->>'category'],'/analysis/'||(s.record->>'slug'),false FROM jsonb_array_elements($7::jsonb) s(record) WHERE NOT $4
 ), ranked AS (SELECT *, CASE WHEN lower(title)=lower($1) THEN 100 WHEN lower($1)=ANY(SELECT lower(a) FROM unnest(aliases) a) THEN 90 ELSE 0 END + ts_rank_cd(setweight(to_tsvector('simple',title||' '||array_to_string(aliases,' ')),'A')||to_tsvector('simple',summary||' '||body||' '||array_to_string(topics,' ')),plainto_tsquery('simple',$1))*10 rank FROM corpus WHERE ($2='' OR kind=$2) AND ($3='' OR $3=ANY(topics)) AND (to_tsvector('simple',title||' '||summary||' '||body||' '||array_to_string(aliases,' ')||' '||array_to_string(topics,' ')) @@ plainto_tsquery('simple',$1) OR lower($1)=ANY(SELECT lower(a) FROM unnest(aliases) a) OR title ILIKE '%'||$1||'%')) SELECT (SELECT count(*)::int FROM ranked) total,COALESCE((SELECT jsonb_agg(p ORDER BY rank DESC,title,key) FROM (SELECT *,substring(body from GREATEST(1,position(lower($1) in lower(body))-60) for 220) snippet FROM ranked ORDER BY rank DESC,title,key LIMIT 20 OFFSET $5) p),'[]'::jsonb) rows`;
  const rows = (
    await db().query(sql, [
      q,
      kind,
      topic,
      !!input.preview,
      (page - 1) * 20,
      JSON.stringify(seedProducts),
      JSON.stringify(guides),
    ])
  ).rows;
  return { rows: rows[0]?.rows || [], total: rows[0]?.total || 0, page };
}
