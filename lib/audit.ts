import { pool, type Queryable } from "./db";
import { notFound } from "./http";
import { isUuid } from "./validate";

export type AuditAction =
  | "signup"
  | "login"
  | "login_failed"
  | "login_blocked"
  | "logout"
  | "upload"
  | "view"
  | "download"
  | "share"
  | "revoke"
  | "delete"
  | "denied";

export type AuditEntry = {
  actorId: string | null;
  action: AuditAction;
  documentId?: string | null;
  targetUserId?: string | null;
  detail?: Record<string, unknown>;
};

/**
 * Records a refused attempt (wrong user, revoked, view-only trying to download…)
 * and returns the same 404 that a missing document gets.
 */
export async function refuse(actorId: string, documentId: string, attempted: string): Promise<Response> {
  const valid = isUuid(documentId);
  await writeAudit({
    actorId,
    action: "denied",
    documentId: valid ? documentId : null,
    detail: valid ? { attempted } : { attempted, rawId: String(documentId).slice(0, 80) },
  });
  return notFound();
}

/**
 * Appends one row to the audit log. Pass the transaction client when the
 * action itself is a database change, so both are saved together or not at all.
 * The database sets the timestamp and the hash; see migrations/002_audit_log.sql.
 */
export async function writeAudit(entry: AuditEntry, db: Queryable = pool): Promise<void> {
  await db.query(
    `INSERT INTO audit_log (actor_id, action, document_id, target_user, detail)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      entry.actorId,
      entry.action,
      entry.documentId ?? null,
      entry.targetUserId ?? null,
      JSON.stringify(entry.detail ?? {}),
    ],
  );
}
