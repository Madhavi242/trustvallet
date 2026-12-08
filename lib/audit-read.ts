import { query } from "./db";
import type { CurrentUser } from "./session";
import { isUuid } from "./validate";

export type AuditRow = {
  id: string;
  created_at: Date;
  action: string;
  actor_email: string | null;
  document_id: string | null;
  filename: string | null;
  target_email: string | null;
  detail: Record<string, unknown>;
  hash: string;
};

export type AuditFilters = { documentId?: string; action?: string; limit?: number };

/**
 * Audit entries this user may read:
 *  - admin: everything
 *  - everyone else: entries about documents they own, their own actions, and actions
 *    aimed at them (failed logins on their account, shares given to them)
 */
export function listAudit(user: CurrentUser, filters: AuditFilters = {}): Promise<AuditRow[]> {
  return selectAudit(user.role === "admin" ? null : user.id, filters);
}

/** Every entry about one document. Call only after authorize(user, id, "audit") succeeded. */
export function listAuditForDocument(documentId: string): Promise<AuditRow[]> {
  return selectAudit(null, { documentId });
}

/** restrictTo = a user id to limit to their documents and actions, or null for no limit. */
async function selectAudit(restrictTo: string | null, filters: AuditFilters): Promise<AuditRow[]> {
  const params: unknown[] = [];
  const where: string[] = [];

  if (restrictTo) {
    params.push(restrictTo);
    where.push(`(a.actor_id = $${params.length}
                 OR a.target_user = $${params.length}
                 OR a.document_id IN (SELECT id FROM documents WHERE owner_id = $${params.length}))`);
  }
  if (filters.documentId && isUuid(filters.documentId)) {
    params.push(filters.documentId);
    where.push(`a.document_id = $${params.length}`);
  }
  if (filters.action && /^[a-z_]{1,30}$/.test(filters.action)) {
    params.push(filters.action);
    where.push(`a.action = $${params.length}`);
  }
  params.push(Math.min(Math.max(filters.limit ?? 200, 1), 500));

  return query<AuditRow>(
    `SELECT a.id::text, a.created_at, a.action, actor.email AS actor_email, a.document_id,
            d.filename, target.email AS target_email, a.detail, a.hash
       FROM audit_log a
       LEFT JOIN users actor  ON actor.id  = a.actor_id
       LEFT JOIN users target ON target.id = a.target_user
       LEFT JOIN documents d  ON d.id      = a.document_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY a.id DESC
      LIMIT $${params.length}`,
    params,
  );
}

export type ChainResult = { ok: boolean; entries: number; firstBrokenId: string | null; checkedAt: Date };

/**
 * Recomputes every hash in the database with the same formula as the insert
 * trigger (migrations/002_audit_log.sql) and checks each row points at the
 * row before it. An edited, removed or inserted-out-of-order row breaks it.
 */
export async function verifyChain(): Promise<ChainResult> {
  const [result] = await query<{ entries: number; first_broken: string | null }>(
    `WITH chain AS (
       SELECT id, prev_hash, hash,
              COALESCE(lag(hash) OVER (ORDER BY id), 'GENESIS') AS expected_prev,
              encode(digest(
                  prev_hash
                  || '|' || id::text
                  || '|' || COALESCE(actor_id::text, '')
                  || '|' || action
                  || '|' || COALESCE(document_id::text, '')
                  || '|' || COALESCE(target_user::text, '')
                  || '|' || detail::text
                  || '|' || to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
                'sha256'), 'hex') AS expected_hash
         FROM audit_log
     )
     SELECT count(*)::int AS entries,
            (SELECT id::text FROM chain
              WHERE prev_hash <> expected_prev OR hash <> expected_hash
              ORDER BY id LIMIT 1) AS first_broken
       FROM chain`,
  );
  return { ok: result.first_broken === null, entries: result.entries, firstBrokenId: result.first_broken, checkedAt: new Date() };
}
