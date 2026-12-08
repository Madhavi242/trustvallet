import { refuse, writeAudit } from "@/lib/audit";
import { authorize } from "@/lib/authorize";
import { query } from "@/lib/db";
import { fileResponse } from "@/lib/files";
import { requireUser } from "@/lib/http";

/** GET /api/documents/:id/download: owner, admin, or a 'download' share only (G3). */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]/download">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "download");
  if (!access.ok) return refuse(user.id, id, "download");

  const [row] = await query<{ content: Buffer }>("SELECT content FROM documents WHERE id = $1", [id]);
  await writeAudit({ actorId: user.id, action: "download", documentId: id });
  return fileResponse(row.content, { filename: access.doc.filename, mimeType: access.doc.mime_type, kind: "attachment" });
}
