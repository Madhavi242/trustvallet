import { refuse } from "@/lib/audit";
import { listAuditForDocument } from "@/lib/audit-read";
import { authorize } from "@/lib/authorize";
import { json, requireUser } from "@/lib/http";

/** GET /api/documents/:id/audit: the trail for one document. Owner or admin only. */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]/audit">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "audit");
  if (!access.ok) return refuse(user.id, id, "audit");

  // The owner sees every entry about their document, including other people's views.
  const entries = await listAuditForDocument(id);
  return json({ entries });
}
