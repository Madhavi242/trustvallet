import { writeAudit } from "@/lib/audit";
import { query, withTransaction } from "@/lib/db";
import { badRequest, json, readJson, requireSameOrigin } from "@/lib/http";
import { checkPassword } from "@/lib/password";
import { createSession, destroySession } from "@/lib/session";
import { normaliseEmail } from "@/lib/validate";

const MAX_FAILURES = 5;
const WINDOW_MINUTES = 15;

export async function POST(request: Request) {
  const csrf = requireSameOrigin(request);
  if (csrf) return csrf;

  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON body.");
  const email = normaliseEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return badRequest("Enter your email and password.");

  // Brute-force limit: count recent failures for this email in the audit log.
  const [{ failures }] = await query<{ failures: number }>(
    `SELECT count(*)::int AS failures FROM audit_log
      WHERE action = 'login_failed' AND detail->>'email' = $1
        AND created_at > now() - make_interval(mins => $2)`,
    [email, WINDOW_MINUTES],
  );
  if (failures >= MAX_FAILURES) {
    await writeAudit({ actorId: null, action: "login_blocked", detail: { email } });
    return json({ error: `Too many failed attempts. Try again in ${WINDOW_MINUTES} minutes.` }, 429);
  }

  const users = await query<{ id: string; email: string; role: string; password_hash: string }>(
    "SELECT id, email, role, password_hash FROM users WHERE email = $1",
    [email],
  );
  const user = users[0];
  const ok = await checkPassword(password, user?.password_hash ?? null);

  if (!user || !ok) {
    // The actor is unknown (whoever typed the password), so actor_id stays empty;
    // target_user records which account was tried, when it exists.
    await writeAudit({ actorId: null, action: "login_failed", targetUserId: user?.id ?? null, detail: { email } });
    // Same message for "no such account" and "wrong password".
    return json({ error: "Email or password is incorrect." }, 401);
  }

  await destroySession(); // drop any older session this browser had
  await withTransaction(async (tx) => {
    await createSession(user.id, tx);
    await writeAudit({ actorId: user.id, action: "login", detail: { email } }, tx);
  });
  return json({ user: { id: user.id, email: user.email, role: user.role } });
}
