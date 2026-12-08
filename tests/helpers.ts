import { randomUUID } from "node:crypto";
import pg from "pg";

// The tests talk to a REAL running server over HTTP, exactly like a tester
// with a browser or curl would. Start it first (see README, "Tests").
export const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";

/** A logged-in browser: remembers its session cookie and sends our Origin. */
export class Client {
  cookie = "";
  constructor(public email: string, public id = "") {}

  async request(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("Origin", BASE);
    if (this.cookie) headers.set("Cookie", this.cookie);
    let body = init.body;
    if (init.json !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(init.json);
    }
    const res = await fetch(BASE + path, { ...init, headers, body, redirect: "manual" });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie?.startsWith("tv_session=")) this.cookie = setCookie.split(";")[0];
    return res;
  }

  get(path: string) {
    return this.request(path);
  }
  post(path: string, json: unknown) {
    return this.request(path, { method: "POST", json });
  }
  del(path: string) {
    return this.request(path, { method: "DELETE" });
  }

  async upload(filename: string, text: string, type = "text/plain"): Promise<string> {
    const form = new FormData();
    form.append("file", new Blob([text], { type }), filename);
    const res = await this.request("/api/documents", { method: "POST", body: form });
    if (res.status !== 201) throw new Error(`upload failed: ${res.status}`);
    return (await res.json()).document.id;
  }

  async share(docId: string, other: Client, level: "view" | "download") {
    return this.post(`/api/documents/${docId}/shares`, { email: other.email, level });
  }
}

/** Signs up a brand-new user with a unique email, so tests never clash. */
export async function newUser(name: string): Promise<Client> {
  const client = new Client(`${name}-${randomUUID().slice(0, 8)}@test.local`);
  const res = await client.post("/api/auth/signup", { email: client.email, password: "correct-horse-1" });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status}`);
  client.id = (await res.json()).user.id;
  return client;
}

/** Direct database access, only for the audit-log tamper tests. */
export function db() {
  return new pg.Client({ connectionString: process.env.DATABASE_URL });
}

export async function auditRows(documentId: string) {
  const client = db();
  await client.connect();
  try {
    const { rows } = await client.query(
      "SELECT action, actor_id, document_id, target_user, detail, created_at FROM audit_log WHERE document_id = $1 ORDER BY id",
      [documentId],
    );
    return rows as { action: string; actor_id: string | null; document_id: string; target_user: string | null; detail: Record<string, unknown>; created_at: Date }[];
  } finally {
    await client.end();
  }
}
