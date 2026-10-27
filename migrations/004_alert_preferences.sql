ALTER TABLE subscribers ADD COLUMN release_alerts boolean NOT NULL DEFAULT false;
ALTER TABLE subscribers ADD COLUMN pricing_alerts boolean NOT NULL DEFAULT false;
ALTER TABLE campaigns ADD COLUMN price_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE campaigns DROP CONSTRAINT campaigns_kind_check;
ALTER TABLE campaigns ADD CONSTRAINT campaigns_kind_check CHECK(kind IN ('newsletter','product','release','pricing'));
