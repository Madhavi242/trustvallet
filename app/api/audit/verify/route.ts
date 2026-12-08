import { verifyChain } from "@/lib/audit-read";
import { json, requireUser } from "@/lib/http";

/** GET /api/audit/verify: recomputes the hash chain and reports the first broken entry, if any. */
export async function GET(request: Request) {
  const { error } = await requireUser(request);
  if (error) return error;
  return json(await verifyChain());
}
