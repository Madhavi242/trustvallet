import { refuse, writeAudit } from "@/lib/audit";
import { authorize } from "@/lib/authorize";
import { withTransaction } from "@/lib/db";
import { json, notFound, requireUser } from "@/lib/http";
import { isUuid } from "@/lib/validate";

/**
 * DELETE /api/documents/:id/shares/:userId: revoke. Owner or admin only (G4).
 * Deleting the share row is the whole revoke: every route re-checks the
 * shares table on each request, so the very next request is refused (G2).
 */
export async function DELETE(request: Request, ctx: RouteContext<"/api/documents/[id]/shares/[userId]">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id, userId } = await ctx.params;

  const access = await authorize(user, id, "revoke");
  if (!access.ok) return refuse(user.id, id, "revoke");
  if (!isUuid(userId)) return notFound();

  const removed = await withTransaction(async (tx) => {
    const result = await tx.query<{ level: string }>(
      "DELETE FROM shares WHERE document_id = $1 AND user_id = $2 RETURNING level",
      [id, userId],
    );
    if (result.rowCount === 0) return false;
    await writeAudit(
      { actorId: user.id, action: "revoke", documentId: id, targetUserId: userId, detail: { previousLevel: result.rows[0].level } },
      tx,
    );
    return true;
  });

  return removed ? json({ ok: true }) : notFound();
}
