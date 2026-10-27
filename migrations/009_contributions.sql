CREATE TABLE contributors (
 id uuid PRIMARY KEY, username text UNIQUE NOT NULL, slug text UNIQUE NOT NULL,
 linked_admin_id uuid REFERENCES admins, password_hash text NOT NULL, display_name text NOT NULL, bio text NOT NULL DEFAULT '',
 affiliation text NOT NULL DEFAULT '', links jsonb NOT NULL DEFAULT '[]',
 disabled boolean NOT NULL DEFAULT false, is_demo boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE contributor_sessions (
 digest text PRIMARY KEY, contributor_id uuid NOT NULL REFERENCES contributors,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE contributor_submissions (
 id uuid PRIMARY KEY, contributor_id uuid NOT NULL REFERENCES contributors,
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','in_review','changes_requested','approved','withdrawn','rejected')),
 document jsonb NOT NULL, version int NOT NULL DEFAULT 1,
 current_revision_id uuid, approved_revision_id uuid, approved_payload jsonb,
 fingerprint text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((state='approved') = (approved_revision_id IS NOT NULL))
);
CREATE INDEX contributor_owned_documents ON contributor_submissions(contributor_id,updated_at DESC);
CREATE TABLE contribution_revisions (
 id uuid PRIMARY KEY, submission_id uuid NOT NULL REFERENCES contributor_submissions,
 version int NOT NULL, document jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(submission_id,version)
);
CREATE TABLE contribution_decisions (
 id uuid PRIMARY KEY, submission_id uuid NOT NULL REFERENCES contributor_submissions,
 revision_id uuid REFERENCES contribution_revisions, editor_id uuid NOT NULL REFERENCES admins,
 decision text NOT NULL, public_feedback text NOT NULL DEFAULT '', internal_note text NOT NULL DEFAULT '',
 checklist text[] NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE contribution_requests (
 id uuid PRIMARY KEY, contributor_id uuid NOT NULL REFERENCES contributors,
 submission_id uuid NOT NULL REFERENCES contributor_submissions,
 kind text NOT NULL CHECK(kind IN ('report','correction','withdrawal')),
 message text NOT NULL, state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','closed')),
 response text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE content ADD COLUMN contributor_submission_id uuid UNIQUE REFERENCES contributor_submissions;
ALTER TABLE content ADD COLUMN contributor_revision_id uuid REFERENCES contribution_revisions;
ALTER TABLE content ADD COLUMN contribution jsonb;
CREATE FUNCTION immutable_contribution_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Submitted revisions are immutable'; END $$;
CREATE TRIGGER contribution_revision_immutable BEFORE UPDATE OR DELETE ON contribution_revisions FOR EACH ROW EXECUTE FUNCTION immutable_contribution_revision();
CREATE FUNCTION guard_contribution_approval() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (NEW.document,NEW.state,NEW.current_revision_id,NEW.approved_revision_id,NEW.approved_payload) IS DISTINCT FROM (OLD.document,OLD.state,OLD.current_revision_id,OLD.approved_revision_id,OLD.approved_payload) THEN
  IF EXISTS(SELECT 1 FROM content WHERE contributor_submission_id=OLD.id AND status='published') THEN
   RAISE EXCEPTION 'Published work requires editorial rollback before changing approval';
  END IF;
  UPDATE content SET status='draft',verified_at=null,published_at=null,version=version+1 WHERE contributor_submission_id=OLD.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_approval_guard BEFORE UPDATE ON contributor_submissions FOR EACH ROW EXECUTE FUNCTION guard_contribution_approval();
CREATE FUNCTION guard_contribution_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.contributor_submission_id IS NOT NULL AND NEW.status IN ('verified','published') THEN
  IF NOT EXISTS(SELECT 1 FROM contributor_submissions s JOIN contribution_revisions r ON r.id=s.approved_revision_id WHERE s.id=NEW.contributor_submission_id AND s.state='approved' AND s.current_revision_id=r.id AND NEW.contributor_revision_id=r.id AND NEW.contribution=s.approved_payload AND NEW.title=r.document->>'title' AND NEW.summary=r.document->>'summary' AND NEW.category=r.document->>'topic') THEN
   RAISE EXCEPTION 'Exact contributor revision approval required';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contribution_publication_guard BEFORE INSERT OR UPDATE ON content FOR EACH ROW EXECUTE FUNCTION guard_contribution_publication();
