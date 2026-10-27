import { z } from "zod";
import { transaction } from "../db";
export async function linkArticleEntities(value: unknown, actor: string) {
  const v = z
    .object({
      content_id: z.uuid(),
      entity_ids: z
        .array(
          z
            .string()
            .regex(/^[a-z0-9-]+$/)
            .max(100),
        )
        .max(20),
      rationale: z.string().min(20).max(1500),
    })
    .strict()
    .parse(value);
  return transaction(async (c) => {
    const article = (
      await c.query("SELECT id,is_demo FROM content WHERE id=$1 FOR UPDATE", [
        v.content_id,
      ])
    ).rows[0];
    if (!article) throw Error("Article unavailable");
    const ids = [...new Set(v.entity_ids)];
    const products = (
      await c.query(
        "SELECT slug,is_demo FROM products WHERE slug=ANY($1::text[])",
        [ids],
      )
    ).rows;
    if (
      products.length !== ids.length ||
      products.some((p) => p.is_demo !== article.is_demo)
    )
      throw Error(
        "Link only existing entities of the same synthetic classification",
      );
    await c.query(
      "INSERT INTO content_evidence(content_id,claims,related_entity_ids) VALUES($1,'[]'::jsonb,$2) ON CONFLICT(content_id) DO UPDATE SET related_entity_ids=$2",
      [v.content_id, ids],
    );
    await c.query(
      "INSERT INTO audit(actor,action,entity,details) VALUES($1,'link_article_entities',$2,$3)",
      [actor, v.content_id, JSON.stringify(v)],
    );
    return { id: v.content_id };
  });
}
