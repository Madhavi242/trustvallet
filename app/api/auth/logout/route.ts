import { writeAudit } from "@/lib/audit";
import { json, requireUser } from "@/lib/http";
import { destroySession } from "@/lib/session";

export async function POST(request: Request) {
  const { user, error } = await requireUser(request);
  if (error) return error;

  await destroySession();
  await writeAudit({ actorId: user.id, action: "logout" });
  return json({ ok: true });
}
