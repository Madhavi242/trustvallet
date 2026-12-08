import { writeAudit } from "@/lib/audit";
import { withTransaction } from "@/lib/db";
import { listOwned, listSharedWith } from "@/lib/documents";
import { MAX_UPLOAD_BYTES, cleanFilename } from "@/lib/files";
import { badRequest, json, requireUser } from "@/lib/http";

/** GET /api/documents: what I own and what is shared with me right now. */
export async function GET(request: Request) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const [owned, shared] = await Promise.all([listOwned(user.id), listSharedWith(user.id)]);
  return json({ owned, shared });
}

/** POST /api/documents: upload one file (multipart field "file"). Private by default. */
export async function POST(request: Request) {
  const { user, error } = await requireUser(request);
  if (error) return error;

  // Reject oversized uploads before reading the body.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return json({ error: "File is larger than 4 MB." }, 413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Send the file as multipart/form-data.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return badRequest("Choose a file to upload.");
  if (file.size === 0) return badRequest("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) return json({ error: "File is larger than 4 MB." }, 413);

  const filename = cleanFilename(file.name);
  const mimeType = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type.toLowerCase() : "application/octet-stream";
  const content = Buffer.from(await file.arrayBuffer());

  const document = await withTransaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `INSERT INTO documents (owner_id, filename, mime_type, size_bytes, content)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [user.id, filename, mimeType, content.length, content],
    );
    const id = rows[0].id;
    await writeAudit({ actorId: user.id, action: "upload", documentId: id, detail: { filename, size: content.length } }, tx);
    return { id, filename, mimeType, size: content.length };
  });

  return json({ document }, 201);
}
