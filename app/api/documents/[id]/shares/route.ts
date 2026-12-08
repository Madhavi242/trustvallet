import { refuse, writeAudit } from "@/lib/audit";
import { authorize } from "@/lib/authorize";
import { query, withTransaction } from "@/lib/db";
import { listShares } from "@/lib/documents";
import { badRequest, json, readJson, requireUser } from "@/lib/http";
import { normaliseEmail } from "@/lib/validate";

/** GET /api/documents/:id/shares: who has access. Owner or admin only. */
export async function GET(request: Request, ctx: RouteContext<"/api/documents/[id]/shares">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  const access = await authorize(user, id, "share");
  if (!access.ok) return refuse(user.id, id, "list_shares");
  return json({ shares: await listShares(id) });
}

/**
 * POST /api/documents/:id/shares  { email, level: "view" | "download" }
 * Owner or admin only (G4). Sharing again with the same person changes their level.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/documents/[id]/shares">) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  const { id } = await ctx.params;

  // Authorise BEFORE looking at the body, so a non-owner learns nothing.
  const access = await authorize(user, id, "share");
  if (!access.ok) return refuse(user.id, id, "share");

  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON body.");
  const email = normaliseEmail(body.email);
  if (!email) return badRequest("Enter a valid email address.");
  if (body.level !== "view" && body.level !== "download") return badRequest("Level must be view or download.");
  const level = body.level;

  const [target] = await query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
  if (!target) return json({ error: "No TrustVault account uses that email." }, 404);
  if (target.id === access.doc.owner_id) return badRequest("The owner already has full access.");

  await withTransaction(async (tx) => {
    await tx.query(
      `INSERT INTO shares (document_id, user_id, level, granted_by) VALUES ($1, $2, $3, $4)
       ON CONFLICT (document_id, user_id) DO UPDATE SET level = EXCLUDED.level, granted_by = EXCLUDED.granted_by, granted_at = now()`,
      [id, target.id, level, user.id],
    );
    await writeAudit({ actorId: user.id, action: "share", documentId: id, targetUserId: target.id, detail: { email, level } }, tx);
  });

  return json({ share: { userId: target.id, email, level } }, 201);
}
