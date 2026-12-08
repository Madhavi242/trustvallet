import { beforeAll, describe, expect, test } from "vitest";
import { Client, newUser } from "./helpers";

// G2: once access is revoked, every path is refused straight away.
describe("G2: revoke means revoked, immediately", () => {
  let owner: Client;
  let bob: Client;
  let docId: string;

  beforeAll(async () => {
    owner = await newUser("owner");
    bob = await newUser("bob");
    docId = await owner.upload("plan.txt", "the plan");
  });

  test("T5: download works, owner revokes, the same URL is refused on the next request", async () => {
    expect((await owner.share(docId, bob, "download")).status).toBe(201);
    expect((await bob.get(`/api/documents/${docId}/download`)).status).toBe(200);

    expect((await owner.del(`/api/documents/${docId}/shares/${bob.id}`)).status).toBe(200);

    for (const path of [`/api/documents/${docId}/download`, `/api/documents/${docId}/view`, `/api/documents/${docId}`, `/documents/${docId}`]) {
      expect((await bob.get(path)).status, path).toBe(404);
    }
  });

  test("T6: the revoked document disappears from 'shared with me'", async () => {
    const body = await (await bob.get("/api/documents")).json();
    expect(body.shared.map((d: { id: string }) => d.id)).not.toContain(docId);
  });

  test("T6: revoking twice answers 404 and sharing again restores access", async () => {
    expect((await owner.del(`/api/documents/${docId}/shares/${bob.id}`)).status).toBe(404);
    await owner.share(docId, bob, "view");
    expect((await bob.get(`/api/documents/${docId}/view`)).status).toBe(200);
  });

  test("T6: deleting a document removes access for everyone", async () => {
    expect((await owner.del(`/api/documents/${docId}`)).status).toBe(200);
    expect((await bob.get(`/api/documents/${docId}/view`)).status).toBe(404);
    expect((await owner.get(`/api/documents/${docId}/view`)).status).toBe(404);
  });
});
