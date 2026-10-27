import { products } from "../src/lib/catalog";
import { db } from "../src/lib/db";
for (const p of products)
  await db().query(
    "INSERT INTO products(slug,record,verified_at) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
    [p.slug, JSON.stringify(p), new Date(p.checked)],
  );
console.log("Initial curated catalog ensured; existing records preserved.");
await db().end();
