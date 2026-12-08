-- Append-only, hash-chained audit log (guarantee G5).

CREATE TABLE audit_log (
  id           BIGSERIAL PRIMARY KEY,
  actor_id     UUID REFERENCES users(id),
  action       TEXT NOT NULL,
  document_id  UUID,
  target_user  UUID,
  detail       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  prev_hash    TEXT NOT NULL,
  hash         TEXT NOT NULL
);

CREATE INDEX audit_log_document_idx ON audit_log (document_id, id);
CREATE INDEX audit_log_actor_idx ON audit_log (actor_id, id);

-- 1. Nobody can change or remove a row, not even the app's own database user.
CREATE FUNCTION audit_log_reject_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_reject_change();

CREATE TRIGGER audit_log_no_truncate
  BEFORE TRUNCATE ON audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION audit_log_reject_change();

-- 2. Every new row stores the hash of the row before it. The database
--    computes the hash and the timestamp, so the app cannot fake either.
--    Editing or removing an old row (for example by dropping the trigger
--    first) breaks the chain, and /api/audit/verify reports where.
CREATE FUNCTION audit_log_chain() RETURNS trigger AS $$
DECLARE
  last_hash TEXT;
BEGIN
  -- One insert at a time, so two requests cannot both link to the same row.
  PERFORM pg_advisory_xact_lock(727274);

  SELECT hash INTO last_hash FROM audit_log ORDER BY id DESC LIMIT 1;

  NEW.created_at := clock_timestamp();
  NEW.prev_hash  := COALESCE(last_hash, 'GENESIS');
  NEW.hash := encode(digest(
      NEW.prev_hash
      || '|' || NEW.id::text
      || '|' || COALESCE(NEW.actor_id::text, '')
      || '|' || NEW.action
      || '|' || COALESCE(NEW.document_id::text, '')
      || '|' || COALESCE(NEW.target_user::text, '')
      || '|' || NEW.detail::text
      || '|' || to_char(NEW.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'sha256'), 'hex');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_hash_chain
  BEFORE INSERT ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_chain();
