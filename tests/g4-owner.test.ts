import { beforeAll, describe, expect, test } from "vitest";
import { Client, newUser } from "./helpers";

// G4: only the owner (or an admin) can share, revoke or delete.
describe("G4: owners only", () => {
  let owner: Client;
  let bob: Client;
  let eve: Client;
  let docId: string;

  beforeAll(async () => {
    owner = await newUser("owner");
    bob = await newUser("bob");
    eve = await newUser("eve");
    docId = await owner.upload("contract.txt", "terms");
    await owner.share(docId, bob, "download");
  });

  test("T9: a user with download access cannot share it onward", async () => {
    expect((await bob.share(docId, eve, "download")).status).toBe(404);
    expect((await eve.get(`/api/documents/${docId}/view`)).status).toBe(404);
  });

  test("T10: a shared user cannot revoke anyone, list shares, read the trail or delete", async () => {
    expect((await bob.del(`/api/documents/${docId}/shares/${bob.id}`)).status).toBe(404);
    expect((await bob.get(`/api/documents/${docId}/shares`)).status).toBe(404);
    expect((await bob.get(`/api/documents/${docId}/audit`)).status).toBe(404);
    expect((await bob.del(`/api/documents/${docId}`)).status).toBe(404);
    // nothing changed: Bob still has his access and the file still exists
    expect((await bob.get(`/api/documents/${docId}/download`)).status).toBe(200);
  });

  test("T11: a stranger naming someone else's document id is refused everywhere", async () => {
    expect((await eve.share(docId, eve, "download")).status).toBe(404);
    expect((await eve.del(`/api/documents/${docId}/shares/${bob.id}`)).status).toBe(404);
    expect((await eve.del(`/api/documents/${docId}`)).status).toBe(404);
    expect((await bob.get(`/api/documents/${docId}/download`)).status).toBe(200);
  });

  test("T11: the owner cannot be tricked into sharing with an unknown account", async () => {
    const res = await owner.post(`/api/documents/${docId}/shares`, { email: "nobody@nowhere.test", level: "view" });
    expect(res.status).toBe(404);
    const bad = await owner.post(`/api/documents/${docId}/shares`, { email: eve.email, level: "owner" });
    expect(bad.status).toBe(400);
  });
});
