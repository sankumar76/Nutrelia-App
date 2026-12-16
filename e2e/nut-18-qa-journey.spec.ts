import { request } from "node:http";
import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { clearLoginAttemptsOf } from "./support/db";
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  isSessionCookie,
  loginThroughForm,
  openLogin,
  registerThroughForm,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { deleteUser, sessionCountOf } from "./support/qa-nut18";

// NUT-18 QA (independent of the developer's e2e/nut-18-login-logout.spec.ts): the risks the plan
// calls out that a happy-path spec does not reach. R-3 hostile `next` values in each engine, R-4
// bfcache and Back after logout, R-6 pre-hydration submit, R-9 logout is POST-only and cross-site
// proof, stale and foreign cookies, double submit, Unicode look-alikes through the real form, and
// the security headers of the new surface. Cases AC1-04, AC1-05, AC1-09, AC5-03, AC5-07, AC6-03,
// AC6-04, AC6-05, SEC-03, SEC-04, SEC-05, SEC-07 of docs/07-qa/NUT-18-test-cases.md.

const WRONG = messages.Auth.login.errors.invalidCredentials;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/u;

test.use({ storageState: GUEST_STATE });

async function registerElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  c: Credentials,
): Promise<void> {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  try {
    await registerThroughForm(await context.newPage(), c);
  } finally {
    await context.close();
  }
}

let user: Credentials;
test.beforeAll(async ({ browser, baseURL }) => {
  user = { ...uniqueCredentials("QaJ"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
});

// Each test starts with a clean log-in throttle for this user (NUT-97): this file fails many log-ins
// on one account, far past the limit of five in 15 minutes.
test.beforeEach(async () => {
  await clearLoginAttemptsOf(user.username);
});

async function guardEvil(page: Page): Promise<string[]> {
  const hits: string[] = [];
  await page.route(/^https?:\/\/(evil\.example|127\.0\.0\.2|attacker\.test)/u, async (route) => {
    hits.push(route.request().url());
    await route.abort();
  });
  return hits;
}

test.describe("AC5-03 hostile next values in this engine (R-3)", () => {
  // Typed into the address bar exactly as an attacker would put them in a link.
  const hostile = [
    "///evil.example",
    "%5C%5Cevil.example",
    "/%5Cevil.example",
    "/%09/evil.example",
    "/%0a/evil.example",
    "/%0d/evil.example",
    "%2F%2Fevil.example",
    "http:evil.example",
    "http:/evil.example",
    "HTTPS://EVIL.EXAMPLE",
    "%20//evil.example",
    "data:text/html,x",
    "//127.0.0.2/x",
    "/login?next=//evil.example",
    "//attacker.test%2F%2e%2e",
  ];
  for (const next of hostile) {
    test(`next=${next} never leaves the site`, async ({ page, baseURL }) => {
      const strangers = await guardEvil(page);
      await openLogin(page, next);
      await fillLoginForm(page, user.username, user.password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page).toHaveURL(DIARY_URL);
      expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? "").origin);
      expect(strangers).toEqual([]);
    });
  }

  // Same-site values that are real paths: the browser must stay on the origin.
  for (const next of ["/%2Fevil.example", "/diary?x=1#a"]) {
    test(`same-site look-alike next=${next} stays on the origin (recorded)`, async ({
      page,
      baseURL,
    }) => {
      const strangers = await guardEvil(page);
      await openLogin(page, next);
      await fillLoginForm(page, user.username, user.password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page.waitForURL((url) => !url.pathname.startsWith("/login"));
      expect(strangers, "requests to a foreign host after the log-in").toEqual([]);
      expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? "").origin);
    });
  }

  // DEF-022 / SEC-02 (G6 security review): dot segments that collapse to `//host`. The server check
  // accepts them (same origin once resolved); the redirect then hands `//evil.example` to the browser's
  // navigation and the person leaves the site. Fixed in 2e64285.
  for (const next of [
    "/.//evil.example",
    "/%2e//evil.example",
    "/..//evil.example",
    "/a/..//evil.example",
  ]) {
    test(`DEF-022 next=${next} never leaves the site`, async ({ page }) => {
      const strangers = await guardEvil(page);
      await openLogin(page, next);
      await fillLoginForm(page, user.username, user.password);
      await page.getByRole("button", { name: "Log in" }).click();
      await page
        .waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15_000 })
        .catch(() => undefined);
      expect(strangers, "requests to a foreign host after the log-in").toEqual([]);
    });
  }

  test("AC5-07 the guard hands a hostile path to the login page without an off-site Location", async ({
    baseURL,
  }) => {
    const target = new URL(baseURL ?? "");
    for (const path of ["//evil.example/x", "/%5Cevil.example", "/\\evil.example"]) {
      // node:http sends the request-target exactly as written; fetch/APIRequest would resolve it as a URL.
      const { status, location } = await new Promise<{ status: number; location: string }>(
        (resolve, reject) => {
          const req = request({
            host: target.hostname,
            port: target.port,
            path,
            method: "GET",
            headers: { host: target.host },
          });
          req.on("response", (res) => {
            res.resume();
            resolve({
              status: res.statusCode ?? 0,
              location: res.headers["location"] ?? "",
            });
          });
          req.on("error", reject);
          req.end();
        },
      );
      if (location !== "")
        expect(location.startsWith("/") && !location.startsWith("//")).toBe(true);
      expect(status).toBeLessThan(500);
    }
  });
});

test.describe("AC1-05 look-alike identifiers through the real form", () => {
  for (const identifier of [
    "san\u212Aumar",
    "İSTANBUL_1",
    "ＳａｎＫｕｍａｒ",
    "ſankumar",
    "qa\u200Bj",
    "x\u200By",
  ]) {
    test(`${JSON.stringify(identifier)} is the one wrong-credentials answer`, async ({ page }) => {
      const before = await sessionCountOf(user.username);
      await openLogin(page);
      await fillLoginForm(page, identifier, user.password);
      await page.getByRole("button", { name: "Log in" }).click();
      await expect(page.locator('[data-slot="alert"][role="alert"]')).toContainText(WRONG);
      await expect(page).toHaveURL(/\/login$/u);
      expect(await sessionCountOf(user.username)).toBe(before);
    });
  }
});

test.describe("AC1-09 double submit with a slow server", () => {
  test("one request, one session, one landing and no error flash", async ({ page }) => {
    const before = await sessionCountOf(user.username);
    let posts = 0;
    await page.route("**/login", async (route) => {
      if (route.request().method() === "POST") {
        posts += 1;
        await new Promise((done) => setTimeout(done, 1_500));
      }
      await route.continue();
    });
    await openLogin(page);
    await fillLoginForm(page, user.username, user.password);
    const button = page.getByRole("button", { name: "Log in" });
    await button.dblclick();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(DIARY_URL, { timeout: 15_000 });
    expect(posts).toBe(1);
    expect(await sessionCountOf(user.username)).toBe(before + 1);
  });
});

test.describe("SEC-03 / AC9-11 credentials never reach a URL, even before hydration", () => {
  test("Enter pressed with scripts blocked does not put the identifier or password in the address", async ({
    page,
  }) => {
    await page.route(/\/_next\/static\/.*\.js/u, (route) => route.abort());
    await page.goto("/login");
    await page.getByLabel("User ID or email").fill(user.username);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.keyboard.press("Enter");
    await page.waitForLoadState("load");
    const url = decodeURIComponent(page.url());
    expect(url).not.toContain(user.password);
    expect(url).not.toContain(user.username);
    expect(page.url()).not.toMatch(/[?&](identifier|password)=/u);
  });
});

test.describe("AC6 log out in this engine", () => {
  test("AC6-03 Back after logout never shows the Diary, even from the back/forward cache (R-4)", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.addEventListener("pageshow", (event) => {
        const log: string[] = JSON.parse(sessionStorage.getItem("qaPageshow") ?? "[]");
        const text = document.body.innerText;
        log.push(
          `${String(event.persisted)}|${location.pathname}|${String(/Signed in|Diary/u.test(text))}`,
        );
        sessionStorage.setItem("qaPageshow", JSON.stringify(log));
      });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginThroughForm(page, user.username, user.password);
    const diaryPath = new URL(page.url()).pathname;
    await page.locator('[data-slot="sidebar"]').getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/u);
    await page.goBack();
    await page.waitForLoadState("load");
    await page.waitForTimeout(500);
    // Whatever the engine did, the page it ended on must be the login page, never the Diary.
    expect(new URL(page.url()).pathname).not.toBe(diaryPath);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0);
    const log: string[] = JSON.parse(
      (await page.evaluate(() => sessionStorage.getItem("qaPageshow"))) ?? "[]",
    );
    // A restored (persisted) document that shows signed-in text is the privacy defect of R-4.
    for (const entry of log) {
      const [persisted, path, signedInText] = entry.split("|");
      if (persisted === "true" && path === diaryPath) expect(signedInText, entry).toBe("false");
    }
    // Forward must not resurrect the session either.
    await page.goForward();
    await page.waitForLoadState("load");
    await expect(page).toHaveURL(/\/login(\?next=.*)?$/u);
  });

  test("AC6-04 two tabs: a stale page in tab B lands on /login, quietly", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const a = await context.newPage();
    const errors: string[] = [];
    await a.setViewportSize({ width: 1440, height: 900 });
    await loginThroughForm(a, user.username, user.password);
    const b = await context.newPage();
    b.on("pageerror", (e) => errors.push(e.message));
    await b.setViewportSize({ width: 1440, height: 900 });
    await b.goto("/more");
    await waitForAppReady(b);
    await a.locator('[data-slot="sidebar"]').getByRole("button", { name: "Log out" }).click();
    await expect(a).toHaveURL(/\/login$/u);
    await b.locator("main").getByRole("button", { name: "Log out" }).click();
    await expect(b).toHaveURL(/\/login$/u);
    expect(errors).toEqual([]);
    await context.close();
  });

  test("AC6-05 GET to every sign-out path does nothing and /api/auth does not exist", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookie = (await page.context().cookies())
      .filter((c) => isSessionCookie(c.name))
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    for (const path of [
      "/api/auth/sign-out",
      "/api/auth/sign-in/email",
      "/api/auth/sign-in/username",
      "/api/auth/get-session",
      "/logout",
      "/more/logout",
    ]) {
      const response = await request.get(`${baseURL ?? ""}${path}`, {
        headers: { cookie },
        maxRedirects: 0,
      });
      expect([404, 405], path).toContain(response.status());
    }
    for (const path of [
      "/api/auth/sign-in/email",
      "/api/auth/sign-in/username",
      "/api/auth/sign-out",
    ]) {
      const response = await request.post(`${baseURL ?? ""}${path}`, {
        headers: { cookie, origin: baseURL ?? "", "content-type": "application/json" },
        data: { email: user.email, username: user.username, password: user.password },
      });
      expect(response.status(), path).toBe(404);
    }
    const still = await request.get(`${baseURL ?? ""}/diary`, {
      headers: { cookie },
      maxRedirects: 0,
    });
    expect(still.status()).toBeLessThan(400);
  });

  test("SEC-04 a cross-site POST of the logout form is refused and the session stays", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookie = (await page.context().cookies())
      .filter((c) => isSessionCookie(c.name))
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
    const html = await (await request.get(`${baseURL ?? ""}/more`, { headers: { cookie } })).text();
    const actionId = /name="\$ACTION_ID_([0-9a-f]+)"/u.exec(html)?.[1];
    expect(actionId, "the Log out form carries a server action id").toBeDefined();
    const body = { [`$ACTION_ID_${actionId ?? ""}`]: "" };
    for (const origin of ["https://evil.example", "null"]) {
      const response = await request.post(`${baseURL ?? ""}/more`, {
        headers: { cookie, origin },
        multipart: body,
        maxRedirects: 0,
      });
      // The framework answers a foreign origin with an error, never with the logout redirect.
      expect(response.headers()["set-cookie"] ?? "", origin).not.toMatch(
        /Max-Age=0|expires=Thu, 01 Jan 1970/iu,
      );
    }
    const still = await request.get(`${baseURL ?? ""}/more`, {
      headers: { cookie },
      maxRedirects: 0,
    });
    expect(still.status()).toBe(200);
    expect(await sessionCountOf(user.username)).toBeGreaterThan(0);
  });
});

test.describe("SEC-05 stale and foreign cookies end on /login without a 500", () => {
  test("garbage, tampered and a deleted user's cookie", async ({ browser, baseURL, request }) => {
    const victim = { ...uniqueCredentials("QaDel"), password: STRONG_PASSWORD };
    await registerElsewhere(browser, baseURL, victim);
    const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const page = await context.newPage();
    await loginThroughForm(page, victim.username, victim.password);
    const real = (await context.cookies()).find((c) => isSessionCookie(c.name));
    await context.close();
    expect(real).toBeDefined();
    const name = real?.name ?? "";
    const value = real?.value ?? "";
    const cookies = [
      `${name}=garbage`,
      `${name}=${value.slice(0, -4)}AAAA`,
      `${name}=`,
      `${name}=${"a".repeat(4_000)}`,
    ];
    expect(await deleteUser(victim.username)).toBe(1);
    cookies.push(`${name}=${value}`); // validly signed, user gone
    for (const cookie of cookies) {
      for (const path of ["/diary", "/more"]) {
        const response = await request.get(`${baseURL ?? ""}${path}`, {
          headers: { cookie },
          maxRedirects: 0,
        });
        expect(response.status(), `${path} with ${cookie.slice(0, 30)}`).toBe(307);
        expect(response.headers()["location"]).toMatch(/^\/login/u);
      }
    }
  });
});

test.describe("SEC-07 headers on the new surface", () => {
  test("/login, /more (guest redirect) and the login page of a guest", async ({
    request,
    baseURL,
  }) => {
    for (const path of ["/login", "/more"]) {
      const response = await request.get(`${baseURL ?? ""}${path}`, { maxRedirects: 0 });
      const h = response.headers();
      expect(h["x-content-type-options"], path).toBe("nosniff");
      expect(h["x-frame-options"] ?? h["content-security-policy"], path).toMatch(
        /DENY|frame-ancestors 'none'/iu,
      );
      expect(h["referrer-policy"], path).toBeTruthy();
      expect(h["permissions-policy"], path).toBeTruthy();
      expect(h["x-powered-by"], path).toBeUndefined();
    }
    const login = await request.get(`${baseURL ?? ""}/login`);
    expect(login.headers()["content-security-policy"]).toMatch(/nonce-/u);
    expect(login.headers()["cache-control"] ?? "").not.toMatch(/\bpublic\b|s-maxage/u);
  });

  test("responses that set the cookie are not cacheable", async ({ page }) => {
    const responses: { url: string; cache: string }[] = [];
    page.on("response", (r) => {
      if (r.request().method() === "POST")
        responses.push({ url: r.url(), cache: r.headers()["cache-control"] ?? "" });
    });
    await loginThroughForm(page, user.username, user.password);
    expect(responses.length).toBeGreaterThan(0);
    for (const r of responses) expect(r.cache, r.url).toMatch(/no-store|no-cache|private/u);
  });
});
