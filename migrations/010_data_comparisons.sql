-- Extend the existing catalog, never merge by display name.
ALTER TABLE products ADD COLUMN data_identity jsonb;
ALTER TABLE products ADD COLUMN data_review jsonb NOT NULL DEFAULT '{"state":"pending","permission":"unknown"}';
CREATE TABLE data_imports(id uuid PRIMARY KEY, actor text NOT NULL, connector text NOT NULL, digest text NOT NULL, payload jsonb NOT NULL, preview jsonb NOT NULL, state text NOT NULL DEFAULT 'preview' CHECK(state IN ('preview','applied')), outcome jsonb, created_at timestamptz NOT NULL DEFAULT now(), applied_at timestamptz);
CREATE TABLE data_observations(id uuid PRIMARY KEY, entity_slug text NOT NULL REFERENCES products(slug), external_key text NOT NULL, payload jsonb NOT NULL, digest text NOT NULL, import_id uuid REFERENCES data_imports, review jsonb NOT NULL DEFAULT '{"state":"pending","permission":"unknown"}', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(entity_slug,external_key));
CREATE INDEX data_entity_history ON data_observations(entity_slug,created_at DESC,id);
CREATE FUNCTION data_immutable_payload() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN IF NEW.payload IS DISTINCT FROM OLD.payload OR NEW.digest IS DISTINCT FROM OLD.digest OR NEW.external_key IS DISTINCT FROM OLD.external_key OR NEW.entity_slug IS DISTINCT FROM OLD.entity_slug THEN RAISE EXCEPTION 'Observations are immutable; append a correction'; END IF; RETURN NEW; END $$;
CREATE TRIGGER data_payload_immutable BEFORE UPDATE ON data_observations FOR EACH ROW EXECUTE FUNCTION data_immutable_payload();

CREATE UNIQUE INDEX data_stable_identity ON products ((data_identity->>'id')) WHERE data_identity IS NOT NULL;
