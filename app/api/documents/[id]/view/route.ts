import { refuse, writeAudit } from "@/lib/audit";
import { authorize } from "@/lib/authorize";
import { query } from "@/lib/db";
import { canPreview, fileResponse } from "@/lib/files";
import { json, requireUser } from "@/lib/http";

/** GET /api/documents/:id/view: shows the file in the browser. Needs view or download access. */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]/view">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "view");
  if (!access.ok) return refuse(user.id, id, "view");

  if (!canPreview(access.doc.mime_type)) {
    return json({ error: "This file type cannot be previewed in the browser." }, 415);
  }

  const [row] = await query<{ content: Buffer }>("SELECT content FROM documents WHERE id = $1", [id]);
  await writeAudit({ actorId: user.id, action: "view", documentId: id });
  return fileResponse(row.content, { filename: access.doc.filename, mimeType: access.doc.mime_type, kind: "inline" });
}
