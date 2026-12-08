import { listAudit } from "@/lib/audit-read";
import { json, requireUser } from "@/lib/http";

/**
 * GET /api/audit?documentId=&action=
 * Admins read everything; everyone else reads entries about their own
 * documents and their own actions. Read-only: there is no route that edits
 * or deletes audit entries, and the database refuses it anyway.
 */
export async function GET(request: Request) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const url = new URL(request.url);
  const entries = await listAudit(user, {
    documentId: url.searchParams.get("documentId") ?? undefined,
    action: url.searchParams.get("action") ?? undefined,
  });
  return json({ entries });
}
