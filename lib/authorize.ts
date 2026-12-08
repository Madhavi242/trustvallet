import { query } from "./db";
import type { CurrentUser } from "./session";
import { isUuid } from "./validate";

/**
 * THE access check. Every route that touches a document calls this first,
 * on the server, against the database, on every request. Nothing is cached,
 * so a revoked share stops working on the very next request (G2).
 *
 *   view      owner, admin, or anyone with a share (view or download)
 *   download  owner, admin, or a share with level = 'download'      (G3)
 *   share / revoke / delete / audit   owner or admin only            (G4)
 */
export type DocAction = "view" | "download" | "share" | "revoke" | "delete" | "audit";

export type DocRow = {
  id: string;
  owner_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  created_at: Date;
};

export type Access =
  | { ok: true; doc: DocRow; isOwner: boolean; level: "owner" | "admin" | "view" | "download" }
  | { ok: false };

const OWNER_ONLY: DocAction[] = ["share", "revoke", "delete", "audit"];

export async function authorize(user: CurrentUser, docId: string, action: DocAction): Promise<Access> {
  // A malformed id can never match; refuse before touching the database.
  if (!isUuid(docId)) return { ok: false };

  const [doc] = await query<DocRow>(
    `SELECT id, owner_id, filename, mime_type, size_bytes, created_at
       FROM documents WHERE id = $1 AND deleted_at IS NULL`,
    [docId],
  );
  if (!doc) return { ok: false };

  if (doc.owner_id === user.id) return { ok: true, doc, isOwner: true, level: "owner" };
  if (user.role === "admin") return { ok: true, doc, isOwner: false, level: "admin" };

  // Not the owner: only view/download are ever possible, and only with a share.
  if (OWNER_ONLY.includes(action)) return { ok: false };

  const [share] = await query<{ level: "view" | "download" }>(
    "SELECT level FROM shares WHERE document_id = $1 AND user_id = $2",
    [docId, user.id],
  );
  if (!share) return { ok: false };
  if (action === "download" && share.level !== "download") return { ok: false };

  return { ok: true, doc, isOwner: false, level: share.level };
}
