import { getCurrentUser, type CurrentUser } from "./session";

const NO_STORE = { "Cache-Control": "no-store" };

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

export function badRequest(message: string): Response {
  return json({ error: message }, 400);
}

export function unauthorized(): Response {
  return json({ error: "Please log in." }, 401);
}

/**
 * Used for "no such document" AND "you may not touch it".
 * Answering both the same way means nobody can learn which IDs exist.
 */
export function notFound(): Response {
  return json({ error: "Not found." }, 404);
}

/**
 * CSRF protection for every request that changes something.
 * Browsers always send Origin on cross-site POST/DELETE, and a page on
 * another site cannot fake it, so we accept only our own origin.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Reads a JSON body. Requiring application/json also blocks plain cross-site HTML forms. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return null;
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

type Guarded = { user: CurrentUser; error?: undefined } | { user?: undefined; error: Response };

/** Refuses any changing request (POST, DELETE…) that did not come from our own site. */
export function requireSameOrigin(request: Request): Response | null {
  if (request.method === "GET" || request.method === "HEAD") return null;
  return isSameOrigin(request) ? null : json({ error: "Cross-site request refused." }, 403);
}

/**
 * First line of every protected route handler.
 * - changing requests must come from our own origin (CSRF)
 * - there must be a valid session (looked up in the database)
 */
export async function requireUser(request: Request): Promise<Guarded> {
  const csrf = requireSameOrigin(request);
  if (csrf) return { error: csrf };
  const user = await getCurrentUser();
  if (!user) return { error: unauthorized() };
  return { user };
}
