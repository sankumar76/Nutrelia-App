import { expect, test } from "@playwright/test";
import { GUEST_STATE } from "./support/auth";

// NUT-116 AC-1 against the built app (architecture section 9.3 "Request ID"): every response carries
// a well-formed `x-request-id`; a client-sent value is never echoed; the ID is never in the page.
// Request-only checks (CI budget, architecture section 9.2 tactic 2): they run once, on Chromium.
test.use({ storageState: GUEST_STATE });
test.describe("NUT-116 AC-1 request ID", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  const WELL_FORMED = /^[A-Za-z0-9:_-]{8,128}$/;
  const PAGES = ["/login", "/register", "/api/live", "/qa-missing-116"];

  for (const path of PAGES) {
    test(`${path} answers with a well-formed x-request-id`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.headers()["x-request-id"]).toMatch(WELL_FORMED);
    });
  }

  test("two requests get two different IDs", async ({ request }) => {
    const first = await request.get("/api/live");
    const second = await request.get("/api/live");
    expect(first.headers()["x-request-id"]).not.toBe(second.headers()["x-request-id"]);
  });

  test("a client-sent x-request-id or x-vercel-id is never echoed or trusted off Vercel", async ({
    request,
  }) => {
    const sentRequestId = "client-chosen-id-0001";
    const sentVercelId = "sin1::iad1::client-chosen-0002";
    const response = await request.get("/api/live", {
      headers: { "x-request-id": sentRequestId, "x-vercel-id": sentVercelId },
    });
    const id = response.headers()["x-request-id"];
    expect(id).toMatch(WELL_FORMED);
    expect(id).not.toBe(sentRequestId);
    expect(id).not.toBe(sentVercelId);
  });

  test("the ID of a response is not in its HTML (ux-spec 4.8.1)", async ({ request }) => {
    for (const path of ["/login", "/qa-missing-116"]) {
      const response = await request.get(path, { maxRedirects: 0 });
      const id = response.headers()["x-request-id"];
      expect(id).toMatch(WELL_FORMED);
      expect(await response.text()).not.toContain(id);
    }
  });
});
