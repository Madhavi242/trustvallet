import { beforeAll, describe, expect, test } from "vitest";
import { auditRows, Client, db, newUser } from "./helpers";

// G5: every action writes exactly one entry, and entries cannot be changed.
describe("G5: complete, tamper-evident audit trail", () => {
  let owner: Client;
  let bob: Client;
  let eve: Client;
  let docId: string;

  beforeAll(async () => {
    owner = await newUser("owner");
    bob = await newUser("bob");
    eve = await newUser("eve");
    docId = await owner.upload("audit.txt", "logged");
  });

  test("T12: each action writes exactly one entry with actor, action, document and time", async () => {
    await owner.share(docId, bob, "download");
    await bob.get(`/api/documents/${docId}/view`);
    await bob.get(`/api/documents/${docId}/download`);
    await owner.del(`/api/documents/${docId}/shares/${bob.id}`);

    const rows = await auditRows(docId);
    expect(rows.map((r) => r.action)).toEqual(["upload", "share", "view", "download", "revoke"]);
    const actors = [owner.id, owner.id, bob.id, bob.id, owner.id];
    rows.forEach((row, i) => {
      expect(row.actor_id).toBe(actors[i]);
      expect(row.document_id).toBe(docId);
      expect(row.created_at).toBeInstanceOf(Date);
    });
    expect(rows[1].target_user).toBe(bob.id);
    expect(rows[4].target_user).toBe(bob.id);
  });

  test("T15: refused attempts are logged as 'denied'", async () => {
    await eve.get(`/api/documents/${docId}/download`);
    const rows = await auditRows(docId);
    const last = rows[rows.length - 1];
    expect(last.action).toBe("denied");
    expect(last.actor_id).toBe(eve.id);
    expect(last.detail.attempted).toBe("download");
  });

  test("T13: the database refuses UPDATE, DELETE and TRUNCATE on the audit log", async () => {
    const client = db();
    await client.connect();
    try {
      await expect(client.query("UPDATE audit_log SET action = 'edited' WHERE document_id = $1", [docId])).rejects.toThrow(/append-only/);
      await expect(client.query("DELETE FROM audit_log WHERE document_id = $1", [docId])).rejects.toThrow(/append-only/);
      await expect(client.query("TRUNCATE audit_log")).rejects.toThrow(/append-only/);
    } finally {
      await client.end();
    }
    expect((await auditRows(docId)).length).toBeGreaterThanOrEqual(6);
  });

  test("T13: the app has no way to edit or delete audit entries", async () => {
    expect((await owner.del("/api/audit")).status).toBe(405);
    expect((await owner.request("/api/audit", { method: "PUT" })).status).toBe(405);
  });

  test("T14: the hash chain verifies", async () => {
    const res = await owner.get("/api/audit/verify");
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.firstBrokenId).toBeNull();
  });

  test("T14: the app's audit view only shows a user their own documents and actions", async () => {
    const entries = (await (await eve.get("/api/audit")).json()).entries as { document_id: string | null; action: string }[];
    // Eve sees her own denied attempt, but not the upload/share/view/download of Owner's document.
    expect(entries.some((e) => e.document_id === docId && e.action === "denied")).toBe(true);
    expect(entries.some((e) => e.document_id === docId && e.action !== "denied")).toBe(false);
  });

  test("T16: failed and successful logins are both logged", async () => {
    const wrong = await new Client(owner.email).post("/api/auth/login", { email: owner.email, password: "wrong-password" });
    expect(wrong.status).toBe(401);
    const right = await new Client(owner.email).post("/api/auth/login", { email: owner.email, password: "correct-horse-1" });
    expect(right.status).toBe(200);

    const client = db();
    await client.connect();
    try {
      const { rows } = await client.query(
        "SELECT action FROM audit_log WHERE detail->>'email' = $1 AND action LIKE 'login%' ORDER BY id",
        [owner.email],
      );
      expect(rows.map((r) => r.action)).toEqual(["login_failed", "login"]);
    } finally {
      await client.end();
    }
  });
});
