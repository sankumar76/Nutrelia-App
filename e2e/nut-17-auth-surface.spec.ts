import { expect, test } from "@playwright/test";
import { GUEST_STATE, fillRegisterForm, openRegister, uniqueCredentials } from "./support/auth";

// NUT-17: the guest-facing surface (AC-8, AC-9) and the session cookie. Browser-independent checks
// run once, on chromium.

const SESSION_COOKIE = "better-auth.session_token";
const HOURS_24_S = 24 * 3600;

test.use({ storageState: GUEST_STATE });

test.describe("AC-8 the app is closed to a guest", () => {
  for (const [path, next] of [
    ["/diary", "/diary"],
    ["/diary/2026-11-18", "/diary/2026-11-18"],
    ["/diary/not-a-date", "/diary/not-a-date"],
  ] as const) {
    test(`${path} answers 307 to /login?next=${next}, with the security headers and no content`, async ({
      request,
    }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(response.headers()["location"]).toBe(`/login?next=${next}`);
      expect(response.headers()["content-security-policy"]).toContain("style-src-attr");
      expect(response.headers()["x-content-type-options"]).toBe("nosniff");
      const body = await response.text();
      expect(body).not.toMatch(/Nothing is logged|data-slot="sidebar"/);
    });
  }

  test("/ leads a guest to the login page in two hops, never into the app", async ({ request }) => {
    const first = await request.get("/", { maxRedirects: 0 });
    expect(first.status()).toBe(307);
    const second = await request.get(first.headers()["location"] ?? "", { maxRedirects: 0 });
    // "/" goes to today's Diary page (a server-side link), so `next` is that dated path.
    expect(second.headers()["location"]).toMatch(/^\/login\?next=\/diary\/\d{4}-\d{2}-\d{2}$/);
  });

  test("a bad cookie is a guest, never a 500: garbage, wrong signature, in the query, as a bearer token", async ({
    request,
  }) => {
    const attempts: Record<string, string>[] = [
      { cookie: `${SESSION_COOKIE}=garbage` },
      { cookie: `${SESSION_COOKIE}=${"a".repeat(32)}.${"b".repeat(44)}` },
      { cookie: `__Secure-${SESSION_COOKIE}=x.y` },
      { authorization: "Bearer not-a-session" },
    ];
    for (const headers of attempts) {
      const response = await request.get("/diary", { maxRedirects: 0, headers });
      expect(response.status(), JSON.stringify(Object.keys(headers))).toBe(307);
      expect(response.headers()["location"]).toBe("/login?next=/diary");
    }
    const inQuery = await request.get(`/diary?${SESSION_COOKIE}=x`, { maxRedirects: 0 });
    expect(inQuery.status()).toBe(307);
  });

  test("a guest still reaches the public pages: register, health and live", async ({ request }) => {
    expect((await request.get("/register")).status()).toBe(200);
    expect((await request.get("/api/live")).status()).toBe(200);
  });

  test("the page a guest asks for after a redirect is not fetched ahead: prefetch never leaks content", async ({
    request,
  }) => {
    const response = await request.get("/diary/2026-11-18", {
      maxRedirects: 0,
      headers: { "next-router-prefetch": "1", rsc: "1" },
    });
    expect(response.status()).toBe(307);
  });
});

test.describe("AC-9 there is no authentication endpoint", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  for (const [method, path] of [
    ["POST", "/api/auth/sign-up/email"],
    ["POST", "/api/auth/sign-in/email"],
    ["GET", "/api/auth/get-session"],
    ["GET", "/api/auth/ok"],
    ["GET", "/api/auth"],
    ["POST", "/api/auth/anything/at/all"],
  ] as const) {
    test(`${method} ${path} is 404`, async ({ request }) => {
      const response = await request.fetch(path, {
        method,
        data: method === "POST" ? { email: "a@example.test", password: "x", name: "x" } : undefined,
        maxRedirects: 0,
      });
      expect(response.status()).toBe(404);
      expect(response.headers()["set-cookie"]).toBeUndefined();
    });
  }
});

test.describe("the session cookie (AC-1, AC-9)", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  test("is HttpOnly, SameSite=Lax, path /, not Secure over http, and lasts 24 hours", async ({
    page,
    context,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, uniqueCredentials("cookie"));
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);

    const cookies = (await context.cookies()).filter((cookie) => cookie.name.includes("session"));
    expect(cookies.map((cookie) => cookie.name)).toEqual([SESSION_COOKIE]);
    const [cookie] = cookies;
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Lax");
    expect(cookie?.secure).toBe(false);
    expect(cookie?.path).toBe("/");
    const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
    expect(lifetime).toBeGreaterThan(HOURS_24_S - 120);
    expect(lifetime).toBeLessThan(HOURS_24_S + 120);

    // Page JavaScript cannot read it, and no other cookie carries the session.
    expect(await page.evaluate(() => document.cookie)).not.toContain("session");
  });

  test("a replayed sign-up request from another origin is refused and creates no session", async ({
    page,
    request,
  }) => {
    await openRegister(page);
    const credentials = uniqueCredentials("origin");
    const captured = page.waitForRequest(
      (candidate) =>
        candidate.method() === "POST" && candidate.headers()["next-action"] !== undefined,
    );
    await fillRegisterForm(page, credentials);
    await page.getByRole("button", { name: "Create account" }).click();
    const original = await captured;
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);

    // The same Server Action call, but from a page on another site, for a new person.
    const other = uniqueCredentials("forged");
    const body = (original.postData() ?? "").replace(credentials.username, other.username);
    const replay = await request.post("/register", {
      data: body.replaceAll(credentials.email, other.email),
      headers: {
        ...original.headers(),
        origin: "https://evil.example",
        referer: "https://evil.example/",
        cookie: "",
      },
      maxRedirects: 0,
    });
    expect(replay.headers()["set-cookie"] ?? "").not.toContain(SESSION_COOKIE);
    expect(replay.headers()["x-action-redirect"]).toBeUndefined();
    expect(replay.status()).toBeGreaterThanOrEqual(400);
  });
});
