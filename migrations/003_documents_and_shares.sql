-- Documents and who they are shared with.

CREATE TABLE documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),  -- random, cannot be guessed
  owner_id    UUID NOT NULL REFERENCES users(id),
  filename    TEXT NOT NULL,
  mime_type   TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL CHECK (size_bytes >= 0),
  content     BYTEA NOT NULL,           -- the file itself; never served from a public URL
  deleted_at  TIMESTAMPTZ,              -- soft delete keeps audit rows meaningful
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX documents_owner_idx ON documents (owner_id) WHERE deleted_at IS NULL;

-- One row = one person may use one document at one level.
-- Revoke deletes the row, so the next request is refused (guarantee G2).
CREATE TABLE shares (
  document_id UUID NOT NULL REFERENCES documents(id),
  user_id     UUID NOT NULL REFERENCES users(id),
  level       TEXT NOT NULL CHECK (level IN ('view', 'download')),
  granted_by  UUID NOT NULL REFERENCES users(id),
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);

CREATE INDEX shares_user_idx ON shares (user_id);
