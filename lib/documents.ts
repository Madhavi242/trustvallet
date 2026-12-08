import { query } from "./db";

export type OwnedDoc = {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: Date;
  share_count: number;
};

export type SharedDoc = {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: Date;
  owner_email: string;
  level: "view" | "download";
};

export type ShareRow = { user_id: string; email: string; level: "view" | "download"; granted_at: Date };

export function listOwned(userId: string) {
  return query<OwnedDoc>(
    `SELECT d.id, d.filename, d.mime_type, d.size_bytes, d.created_at,
            (SELECT count(*)::int FROM shares s WHERE s.document_id = d.id) AS share_count
       FROM documents d
      WHERE d.owner_id = $1 AND d.deleted_at IS NULL
      ORDER BY d.created_at DESC`,
    [userId],
  );
}

/** Only documents with a share row for this user right now. */
export function listSharedWith(userId: string) {
  return query<SharedDoc>(
    `SELECT d.id, d.filename, d.mime_type, d.size_bytes, d.created_at, u.email AS owner_email, s.level
       FROM shares s
       JOIN documents d ON d.id = s.document_id AND d.deleted_at IS NULL
       JOIN users u ON u.id = d.owner_id
      WHERE s.user_id = $1
      ORDER BY s.granted_at DESC`,
    [userId],
  );
}

export function listShares(documentId: string) {
  return query<ShareRow>(
    `SELECT s.user_id, u.email, s.level, s.granted_at
       FROM shares s JOIN users u ON u.id = s.user_id
      WHERE s.document_id = $1
      ORDER BY s.granted_at`,
    [documentId],
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
