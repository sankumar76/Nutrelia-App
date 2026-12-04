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

// The monitor target (architecture section 6, probe rule): answers without touching the database.
// That it stays 200 while the database is down is proven in nut-12-ac6-health.spec.ts.
test.describe("GET /api/live", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  test("answers 200 { status: ok }, uncached, public and without cookies", async ({ request }) => {
    const response = await request.get("/api/live");

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers()["content-type"]).toContain("application/json");
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect(response.headers()["content-security-policy"]).toBeDefined();
  });
});
