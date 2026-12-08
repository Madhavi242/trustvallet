import { beforeAll, describe, expect, test } from "vitest";
import { BASE, Client, newUser } from "./helpers";

// G1: a user cannot reach a document that is not shared with them, by any route.
describe("G1: no unauthorised access", () => {
  let owner: Client;
  let eve: Client;
  let docId: string;

  beforeAll(async () => {
    owner = await newUser("owner");
    eve = await newUser("eve");
    docId = await owner.upload("secret.txt", "top secret");
  });

  test("T1: owner can view and download their own document", async () => {
    expect((await owner.get(`/api/documents/${docId}/view`)).status).toBe(200);
    const res = await owner.get(`/api/documents/${docId}/download`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("top secret");
  });

  test("T1: another user gets 404 on every route for a document they were never given", async () => {
    for (const path of [
      `/api/documents/${docId}`,
      `/api/documents/${docId}/view`,
      `/api/documents/${docId}/download`,
      `/api/documents/${docId}/shares`,
      `/api/documents/${docId}/audit`,
      `/documents/${docId}`,
    ]) {
      const res = await eve.get(path);
      expect(res.status, path).toBe(404);
      expect(await res.text(), path).not.toContain("top secret");
    }
  });

  test("T2: the document does not appear in another user's lists", async () => {
    const body = await (await eve.get("/api/documents")).json();
    expect(body.owned).toEqual([]);
    expect(body.shared).toEqual([]);
  });

  test("T3: no session means 401 from the API", async () => {
    const anon = new Client("anon");
    expect((await anon.get(`/api/documents/${docId}/download`)).status).toBe(401);
    expect((await anon.get(`/api/documents`)).status).toBe(401);
  });

  test("T3: a forged session cookie is refused", async () => {
    const forged = new Client("forged");
    forged.cookie = "tv_session=not-a-real-token";
    expect((await forged.get(`/api/documents/${docId}/download`)).status).toBe(401);
  });

  test("T4: guessed and malformed ids answer 404 without errors", async () => {
    for (const id of ["00000000-0000-4000-8000-000000000000", "1", "../../etc/passwd", "' OR 1=1 --"]) {
      expect((await eve.get(`/api/documents/${encodeURIComponent(id)}/download`)).status, id).toBe(404);
    }
  });

  test("T4: cross-site requests are refused (CSRF)", async () => {
    const res = await fetch(`${BASE}/api/documents/${docId}/shares`, {
      method: "POST",
      headers: { Cookie: owner.cookie, Origin: "https://evil.example", "Content-Type": "application/json" },
      body: JSON.stringify({ email: eve.email, level: "download" }),
    });
    expect(res.status).toBe(403);
    expect((await eve.get(`/api/documents/${docId}/view`)).status).toBe(404);
  });
});
