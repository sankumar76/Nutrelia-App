import { expect, test } from "@playwright/test";
import { DEV_ROUTES } from "./dev-routes";
import { devPagesAuthorization, E2E_DEV_PAGES_KEY } from "./support/dev-pages-key";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// NUT-98 AC-6 (C46): the DEV_PAGES_KEY gate on every /dev/* route, on the real wire. A `ci` server
// started with a throwaway key; request-only, so it runs once on Chromium (architecture 9.2 tactic 2).
// The decision table and the bypass spellings are unit-tested in src/server/security/dev-pages-gate.test.ts and
// src/proxy.test.ts; the route list is guarded by tests/config/dev-routes-guard.test.ts.

test.skip(({ browserName }) => browserName !== "chromium", "request-only: run once");

const BASE_PORT = "3360";
const CHALLENGE = 'Basic realm="Nutrelia dev pages", charset="UTF-8"';
const WRONG_KEY = `${E2E_DEV_PAGES_KEY}-wrong`;

let server: VariantServer;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  server = await startVariantServer(variantPort(BASE_PORT), {
    APP_ENV: "ci",
    DEV_PAGES_KEY: E2E_DEV_PAGES_KEY,
  });
});
test.afterAll(({ browserName }) => {
  // Other engines skip the whole file, so beforeAll never started a server (DEF-041).
  if (browserName === "chromium") server.stop();
});

// The paths the spec asks for: each route as listed, plus the spellings of the first one that the
// gate must still catch (encoded first segment, upper case).
const PATHS = [...DEV_ROUTES, "/%64ev/outbox", "/DEV/outbox", "/dev/does-not-exist"] as const;

for (const path of PATHS) {
  test.describe(`AC-6 ${path}`, () => {
    test("without credentials: an empty 401 with the challenge, the CSP, a request ID and no cache", async ({
      request,
    }) => {
      const response = await request.get(`${server.origin}${path}`, { maxRedirects: 0 });
      expect(response.status()).toBe(401);
      const headers = response.headers();
      expect(headers["www-authenticate"]).toBe(CHALLENGE);
      expect(headers["cache-control"]).toBe("no-store");
      expect(headers["content-security-policy"]).toMatch(/nonce-/);
      // C100 (architecture section 8, "Proxy order with the request ID"): a fresh generated ID, like every response.
      expect(headers["x-request-id"]).toMatch(/^[A-Za-z0-9:_-]{8,128}$/);
      // The fixed security headers of next.config.ts are on the 401 as well.
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(await response.text()).toBe("");
      expect(headers["set-cookie"]).toBeUndefined();
    });

    test("with a wrong key: the same 401", async ({ request }) => {
      const response = await request.get(`${server.origin}${path}`, {
        headers: { authorization: devPagesAuthorization(WRONG_KEY) },
        maxRedirects: 0,
      });
      expect(response.status()).toBe(401);
      expect(await response.text()).toBe("");
    });

    test("with the right key: past the gate (the page, or the normal 404 for an unknown path)", async ({
      request,
    }) => {
      const response = await request.get(`${server.origin}${path}`, {
        headers: { authorization: devPagesAuthorization() },
        maxRedirects: 0,
      });
      expect(response.status()).not.toBe(401);
      expect(response.headers()["www-authenticate"]).toBeUndefined();
      // `/%64ev/...` and `/DEV/...` are not the route's own spelling: Next.js answers 404 for them,
      // never the page of another spelling. `/dev/fail` is past the gate when it fails (NUT-153 AC-7).
      const own = DEV_ROUTES.includes(path);
      const open = path === "/dev/fail" ? 500 : 200;
      expect(response.status()).toBe(own ? open : 404);
    });
  });
}

test("AC-6 a Server Action post and an RSC request are gated like a document", async ({
  request,
}) => {
  const action = await request.post(`${server.origin}/dev/outbox`, {
    headers: { "next-action": "00".repeat(20), "content-type": "text/plain" },
    data: "[]",
  });
  expect(action.status()).toBe(401);
  const rsc = await request.get(`${server.origin}/dev/outbox`, {
    headers: { rsc: "1", "next-router-prefetch": "1" },
  });
  expect(rsc.status()).toBe(401);
});

test("AC-6 other paths are not gated", async ({ request }) => {
  for (const path of ["/api/live", "/login", "/developer", "/dev-tools"]) {
    expect((await request.get(`${server.origin}${path}`)).status(), path).not.toBe(401);
  }
});

test("AC-6 never echoes the key or the supplied password", async ({ request }) => {
  const supplied = "SENTINEL_SUPPLIED_PASSWORD_91c";
  const response = await request.get(`${server.origin}/dev/outbox`, {
    headers: { authorization: devPagesAuthorization(supplied) },
  });
  const text = JSON.stringify(response.headers()) + (await response.text());
  expect(text).not.toContain(supplied);
  expect(text).not.toContain(E2E_DEV_PAGES_KEY);
});

test("AC-6 a real browser answers the prompt with the key and renders the page", async ({
  browser,
}) => {
  const context = await browser.newContext({
    httpCredentials: { username: "e2e", password: E2E_DEV_PAGES_KEY, origin: server.origin },
  });
  const page = await context.newPage();
  const response = await page.goto(`${server.origin}/dev/outbox`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.close();
});
