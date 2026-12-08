import { writeAudit } from "@/lib/audit";
import { withTransaction } from "@/lib/db";
import { badRequest, json, readJson, requireSameOrigin } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { normaliseEmail, passwordProblem } from "@/lib/validate";

export async function POST(request: Request) {
  const csrf = requireSameOrigin(request);
  if (csrf) return csrf;

  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON body.");

  const email = normaliseEmail(body.email);
  if (!email) return badRequest("Enter a valid email address.");
  const problem = passwordProblem(body.password);
  if (problem) return badRequest(problem);

  const passwordHash = await hashPassword(body.password as string);

  try {
    const user = await withTransaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id",
        [email, passwordHash],
      );
      const id = rows[0].id;
      await writeAudit({ actorId: id, action: "signup", detail: { email } }, tx);
      await createSession(id, tx);
      return { id, email };
    });
    return json({ user }, 201);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      return json({ error: "An account with this email already exists." }, 409);
    }
    throw error;
  }
}
