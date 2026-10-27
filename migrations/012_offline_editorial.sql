-- Additive revision protection; existing candidate rows remain editable by existing workflows.
ALTER TABLE content ADD COLUMN released_snapshot jsonb;
ALTER TABLE content ADD COLUMN reader_withdrawn boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN released_snapshot jsonb;
ALTER TABLE products ADD COLUMN reader_withdrawn boolean NOT NULL DEFAULT false;
CREATE FUNCTION protect_content_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF current_setting('savan.release_transition',true) IS DISTINCT FROM 'yes' AND OLD.released_snapshot IS NULL AND OLD.status='published' THEN NEW.released_snapshot=to_jsonb(OLD)-'released_snapshot'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER content_release_freeze BEFORE UPDATE ON content FOR EACH ROW EXECUTE FUNCTION protect_content_release();
CREATE FUNCTION protect_product_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF current_setting('savan.release_transition',true) IS DISTINCT FROM 'yes' AND OLD.released_snapshot IS NULL AND (OLD.verified_at IS NOT NULL OR OLD.data_review->>'released_on' IS NOT NULL) THEN NEW.released_snapshot=to_jsonb(OLD)-'released_snapshot'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER product_release_freeze BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION protect_product_release();
CREATE VIEW reader_content AS SELECT (jsonb_populate_record(null::content,COALESCE(c.released_snapshot,to_jsonb(c)))).* FROM content c WHERE NOT c.reader_withdrawn;
CREATE VIEW reader_products AS SELECT (jsonb_populate_record(null::products,COALESCE(p.released_snapshot,to_jsonb(p)))).* FROM products p WHERE NOT p.reader_withdrawn AND NOT p.archived;
-- Normalized input/revision adapter ledger. Domain records and existing editorial roles remain authoritative.
CREATE TABLE offline_imports(id uuid PRIMARY KEY,actor text NOT NULL,payload jsonb NOT NULL,digest text NOT NULL,preview jsonb NOT NULL,state text NOT NULL DEFAULT 'preview' CHECK(state IN('preview','applied','rolled_back')),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE offline_documents(id uuid PRIMARY KEY,kind text NOT NULL,slug text NOT NULL UNIQUE,synthetic boolean NOT NULL,candidate_id uuid,released_id uuid,withdrawn boolean NOT NULL DEFAULT false,version int NOT NULL DEFAULT 1);
CREATE TABLE offline_revisions(id uuid PRIMARY KEY,document_id uuid NOT NULL REFERENCES offline_documents,document jsonb NOT NULL,digest text NOT NULL,review jsonb NOT NULL DEFAULT '{"state":"pending","permission":"unknown"}',import_id uuid REFERENCES offline_imports,actor text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(document_id,digest));
CREATE FUNCTION protect_offline_payload() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW.document IS DISTINCT FROM OLD.document OR NEW.document_id IS DISTINCT FROM OLD.document_id OR NEW.digest IS DISTINCT FROM OLD.digest THEN RAISE EXCEPTION 'Editorial revision payloads are immutable'; END IF; RETURN NEW; END $$;
CREATE TRIGGER offline_payload_immutable BEFORE UPDATE ON offline_revisions FOR EACH ROW EXECUTE FUNCTION protect_offline_payload();
CREATE TABLE search_documents(key text PRIMARY KEY,revision text NOT NULL,title text NOT NULL,summary text NOT NULL,body text NOT NULL,aliases text[] NOT NULL,topics text[] NOT NULL,kind text NOT NULL,href text NOT NULL,document tsvector NOT NULL);
CREATE INDEX search_document_gin ON search_documents USING gin(document);
CREATE INDEX offline_revision_document ON offline_revisions(document_id);
CREATE INDEX offline_review_state ON offline_revisions((review->>'state'));

ALTER TABLE pricing_snapshots ADD COLUMN released_snapshot jsonb;
ALTER TABLE pricing_snapshots ADD COLUMN reader_withdrawn boolean NOT NULL DEFAULT false;
CREATE FUNCTION protect_price_release() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF OLD.released_snapshot IS NULL AND OLD.verified_at IS NOT NULL AND current_setting('savan.release_transition',true) IS DISTINCT FROM 'yes' THEN NEW.released_snapshot=to_jsonb(OLD)-'released_snapshot'; END IF; RETURN NEW; END $$;
CREATE TRIGGER price_release_freeze BEFORE UPDATE ON pricing_snapshots FOR EACH ROW EXECUTE FUNCTION protect_price_release();
CREATE VIEW reader_prices AS SELECT (jsonb_populate_record(null::pricing_snapshots,COALESCE(p.released_snapshot,to_jsonb(p)))).* FROM pricing_snapshots p WHERE NOT p.reader_withdrawn;
