import { refuse, writeAudit } from "@/lib/audit";
import { authorize } from "@/lib/authorize";
import { withTransaction } from "@/lib/db";
import { listShares } from "@/lib/documents";
import { json, requireUser } from "@/lib/http";

/** GET /api/documents/:id: details. Owners and admins also see who has access. */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "view");
  if (!access.ok) return refuse(user.id, id, "details");

  const canManage = access.level === "owner" || access.level === "admin";
  return json({
    document: access.doc,
    yourAccess: access.level,
    shares: canManage ? await listShares(id) : undefined,
  });
}

/** DELETE /api/documents/:id: owner or admin only (G4). Removes all shares too. */
export async function DELETE(request: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "delete");
  if (!access.ok) return refuse(user.id, id, "delete");

  await withTransaction(async (tx) => {
    await tx.query("DELETE FROM shares WHERE document_id = $1", [id]);
    // Soft delete: the bytes are wiped, the row stays so old audit entries still make sense.
    await tx.query("UPDATE documents SET deleted_at = now(), content = ''::bytea WHERE id = $1", [id]);
    await writeAudit({ actorId: user.id, action: "delete", documentId: id, detail: { filename: access.doc.filename } }, tx);
  });
  return json({ ok: true });
}
