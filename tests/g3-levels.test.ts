import { beforeAll, describe, expect, test } from "vitest";
import { Client, newUser } from "./helpers";

// G3: a user granted view cannot download, enforced on the server.
describe("G3: permission levels are enforced", () => {
  let owner: Client;
  let viewer: Client;
  let docId: string;

  beforeAll(async () => {
    owner = await newUser("owner");
    viewer = await newUser("viewer");
    docId = await owner.upload("notes.txt", "read only");
    await owner.share(docId, viewer, "view");
  });

  test("T8: a view-only user can view", async () => {
    const res = await viewer.get(`/api/documents/${docId}/view`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toMatch(/^inline/);
  });

  test("T7: a view-only user cannot download, even by calling the API directly", async () => {
    expect((await viewer.get(`/api/documents/${docId}/download`)).status).toBe(404);
  });

  test("T7: upgrading to download takes effect immediately, and downgrading too", async () => {
    await owner.share(docId, viewer, "download");
    expect((await viewer.get(`/api/documents/${docId}/download`)).status).toBe(200);
    await owner.share(docId, viewer, "view");
    expect((await viewer.get(`/api/documents/${docId}/download`)).status).toBe(404);
  });

  test("T7: script-capable files are never shown inline (stored XSS)", async () => {
    const htmlId = await owner.upload("page.html", "<script>alert(1)</script>", "text/html");
    expect((await owner.get(`/api/documents/${htmlId}/view`)).status).toBe(415);
    const dl = await owner.get(`/api/documents/${htmlId}/download`);
    expect(dl.headers.get("content-type")).toBe("application/octet-stream");
    expect(dl.headers.get("content-disposition")).toMatch(/^attachment/);
  });
});
