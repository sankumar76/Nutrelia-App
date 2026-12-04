import { expect, test } from "@playwright/test";

// AC-6 against the built app and the real database (CI service container or `npm run db:up`).
// The unreachable-database case runs in tests/integration/health.test.ts, where the URL can change.
test.describe("AC-6 GET /api/health", () => {
  // An API route, not a page: run it once, not once per browser project.
  test.skip(({ browserName }) => browserName !== "chromium");

  test("answers 200 { status: ok, db: ok }, uncached, public and without cookies", async ({
    request,
  }) => {
    const response = await request.get("/api/health");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", db: "ok" });
    expect(response.headers()["content-type"]).toContain("application/json");
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(response.headers()["set-cookie"]).toBeUndefined();
  });

  test("keeps the security headers on the API route", async ({ request }) => {
    const response = await request.get("/api/health");

    expect(response.headers()["content-security-policy"]).toBeDefined();
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });
});
