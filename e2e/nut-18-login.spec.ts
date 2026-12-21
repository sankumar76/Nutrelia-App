import { expect, test, type Page } from "@playwright/test";
import { clearLoginAttemptsOf } from "./support/db";
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  formAlert,
  isSessionCookie,
  loginThroughForm,
  openLogin,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { DIARY_URL, registerElsewhere, submit, t } from "./support/nut-18";
import { sideMenu } from "./support/shell";
import { WIDTHS } from "./support/viewports";

// NUT-18 / STORY-02.02 in a real browser on a production build, part 1: log in by User ID or email
// (AC-1), the one wrong-credentials answer (AC-3), empty fields (AC-4) and no open redirect (AC-5).
// Part 2 is `nut-18-logout-more.spec.ts`, part 3 `nut-18-login-a11y.spec.ts`. Seed and its guard
// (AC-8, AC-10) are integration tests.

test.use({ storageState: GUEST_STATE });

/** Credentials of a User ID with upper-case letters, registered once for the file. */
let user: Credentials;

test.beforeAll(async ({ browser, baseURL }) => {
  user = { ...uniqueCredentials("Login"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
});

// Each test starts with a clean log-in throttle for this user (NUT-97): this file fails many log-ins
// on one account, far past the limit of five in 15 minutes.
test.beforeEach(async () => {
  await clearLoginAttemptsOf(user.username);
});

test.describe("AC-1 log in by User ID or email, in any case", () => {
  test("has the title, one H1 and a link to create an account with no query", async ({ page }) => {
    await openLogin(page, "/more");
    await expect(page).toHaveTitle("Log in | Nutrelia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const link = page.getByRole("link", { name: "Create an account" });
    await expect(link).toHaveAttribute("href", "/register");
    await expect(page.getByText("New to Nutrelia?")).toBeVisible();
  });

  for (const [name, identifier] of [
    ["the User ID as typed", () => user.username],
    ["the User ID in lower case", () => user.username.toLowerCase()],
    ["the User ID in upper case", () => user.username.toUpperCase()],
    ["the email", () => user.email],
    ["the email in upper case", () => user.email.toUpperCase()],
    ["the User ID with spaces around it", () => `  ${user.username}  `],
  ] as const) {
    test(`logs in with ${name} and lands on today's Diary, showing the User ID as registered`, async ({
      page,
    }) => {
      await page.setViewportSize(WIDTHS.site1440);
      await loginThroughForm(page, identifier(), user.password);
      await expect(sideMenu(page)).toContainText(user.username);
    });
  }

  test("sets one session cookie that is HttpOnly, Lax, site-wide and lasts 24 hours", async ({
    page,
    browserName,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookies = (await page.context().cookies()).filter((cookie) =>
      isSessionCookie(cookie.name),
    );
    expect(cookies).toHaveLength(1);
    const [cookie] = cookies;
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.path).toBe("/");
    // WebKit reports a Lax cookie as "None" over plain http.
    if (browserName !== "webkit") expect(cookie?.sameSite).toBe("Lax");
    const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
    expect(lifetime).toBeGreaterThan(24 * 3600 - 120);
    expect(lifetime).toBeLessThan(24 * 3600 + 120);
  });

  test("a successful log-in never shows an alert while the Diary loads", async ({ page }) => {
    // The action redirects, and the browser sees that as a rejected call: it must not read as a fault.
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector('[role="alert"]') !== null) {
          localStorage.setItem("alertSeen", "yes");
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await openLogin(page);
    await page.evaluate(() => {
      localStorage.removeItem("alertSeen");
    });
    await fillLoginForm(page, user.username, user.password);
    await submit(page);
    await expect(page).toHaveURL(DIARY_URL);
    expect(await page.evaluate(() => localStorage.getItem("alertSeen"))).toBeNull();
  });

  test("a signed-in visitor on /login is sent on before any form shows", async ({ page }) => {
    await loginThroughForm(page, user.username, user.password);
    await page.goto("/login");
    await expect(page).toHaveURL(DIARY_URL);
    await page.goto("/login?next=/more");
    await expect(page).toHaveURL(/\/more$/);
    await page.goto("/login?next=//evil.example");
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("a cookie whose session was deleted counts as signed out and shows the form", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookies = await page.context().cookies();
    await page.context().clearCookies();
    const stale = cookies.find((cookie) => isSessionCookie(cookie.name));
    const tampered = `${stale?.name ?? ""}=${(stale?.value ?? "").slice(0, -4)}AAAA`;
    const response = await request.get(`${baseURL ?? ""}/login`, {
      headers: { cookie: tampered },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(200);
  });
});

test.describe("AC-3 the same answer for every failure", () => {
  async function failure(page: Page, identifier: string, password: string): Promise<string> {
    await openLogin(page);
    await fillLoginForm(page, identifier, password);
    await submit(page);
    const alert = formAlert(page);
    await expect(alert).toBeVisible();
    await expect(alert).toHaveText(t.errors.invalidCredentials);
    return (await alert.textContent()) ?? "";
  }

  test("an unknown ID, an unknown email and a wrong password show one text, keep the ID, clear the password and focus it", async ({
    page,
  }) => {
    const texts = [
      await failure(page, "nobody_here_x", "Wr0ng-password 1"),
      await failure(page, "nobody@example.test", "Wr0ng-password 1"),
      await failure(page, user.username, "Wr0ng-password 1"),
      await failure(page, user.email, "Wr0ng-password 1"),
    ];
    expect(new Set(texts).size).toBe(1);
    expect(texts[0]).toBe("That ID or password is not right. Check both and try again.");

    // After the last attempt (a known email): the ID is kept, the password is cleared and focused,
    // and neither field is marked invalid on its own.
    await expect(page.getByLabel("User ID or email")).toHaveValue(user.email);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    await expect(page.locator('[aria-invalid="true"]')).toHaveCount(0);
    await expect(formAlert(page)).toHaveCount(1);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("a value that is too long gets the same text", async ({ page }) => {
    await failure(page, "x".repeat(300), "Wr0ng-password 1");
    await failure(page, user.username, "x".repeat(200));
  });

  test("a good attempt after a bad one signs in", async ({ page }) => {
    await failure(page, user.username, "Wr0ng-password 1");
    await fillLoginForm(page, user.username, user.password);
    await submit(page);
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("the button is busy while the request runs and the spinner is not animated for reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openLogin(page);
    await fillLoginForm(page, user.username, "Wr0ng-password 1");
    await page.route("**/login*", async (route) => {
      if (route.request().method() === "POST") await new Promise((done) => setTimeout(done, 800));
      await route.continue();
    });
    await submit(page);
    const button = page.getByRole("button", { name: t.submitting });
    await expect(button).toBeDisabled();
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button.locator("svg")).toHaveCSS("animation-name", "none");
    await expect(formAlert(page)).toBeVisible();
    await expect(page.getByRole("button", { name: t.submit })).toBeEnabled();
  });
});

test.describe("AC-4 empty fields", () => {
  test("both empty: two messages in the one alert, focus on the User ID or email, no request", async ({
    page,
  }) => {
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await openLogin(page);
    await submit(page);
    const alert = formAlert(page);
    await expect(alert).toHaveCount(1);
    await expect(alert).toContainText(t.errors.identifierRequired);
    await expect(alert).toContainText(t.errors.passwordRequired);
    await expect(page.getByLabel("User ID or email")).toBeFocused();
    expect(posts).toEqual([]);
  });

  test("pressing the mouse on Log in keeps focus in the field being edited, so the first click is not lost (DEF-019)", async ({
    page,
  }) => {
    await openLogin(page);
    await page.getByLabel("User ID or email").fill(user.username);
    const password = page.getByLabel("Password", { exact: true });
    await password.focus();
    const box = await page.getByRole("button", { name: t.submit }).boundingBox();
    if (box === null) throw new Error("the Log in button has no box");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Without the fix, the press blurs the empty password field first and its message moves the button.
    await expect(password).toBeFocused();
    await page.mouse.up();
    await expect(formAlert(page)).toContainText(t.errors.passwordRequired);
    await expect(password).toBeFocused();
  });

  test("only the password empty: its message and focus on it", async ({ page }) => {
    await openLogin(page);
    await page.getByLabel("User ID or email").fill(user.username);
    await submit(page);
    await expect(formAlert(page)).toContainText(t.errors.passwordRequired);
    await expect(formAlert(page)).not.toContainText(t.errors.identifierRequired);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });

  test("spaces only in the ID count as empty", async ({ page }) => {
    await openLogin(page);
    await fillLoginForm(page, "   ", user.password);
    await submit(page);
    await expect(formAlert(page)).toContainText(t.errors.identifierRequired);
    await expect(page.getByLabel("User ID or email")).toBeFocused();
  });
});

test.describe("AC-5 no open redirect", () => {
  for (const [name, next, landing] of [
    ["a same-site page", "/more", /\/more$/],
    ["a Diary day", "/diary/2026-11-18", /\/diary\/2026-11-18$/],
    ["a protocol-relative URL", "//evil.example", DIARY_URL],
    ["an absolute URL", "https://evil.example", DIARY_URL],
    ["a backslash host", "/\\evil.example", DIARY_URL],
    ["an encoded absolute URL", "https%3A%2F%2Fevil.example", DIARY_URL],
    // SEC-02: dot segments collapse into `//evil.example` and must not be followed.
    ["dot segments before a second slash", "/.//evil.example", DIARY_URL],
    ["encoded dot segments before a second slash", "/%2e//evil.example", DIARY_URL],
    ["dot segments that reach the login page", "/./login", DIARY_URL],
    ["a javascript URL", "javascript:alert(1)", DIARY_URL],
    ["the login page itself", "/login", DIARY_URL],
    ["an API path", "/api/auth/sign-out", DIARY_URL],
  ] as const) {
    test(`next=${name} lands on the right page and never leaves the site`, async ({ page }) => {
      const strangers: string[] = [];
      await page.route(/^https?:\/\/(evil\.example|127\.0\.0\.2)/, async (route) => {
        strangers.push(route.request().url());
        await route.abort();
      });
      await openLogin(page, next);
      await fillLoginForm(page, user.username, user.password);
      await submit(page);
      await expect(page).toHaveURL(landing);
      expect(new URL(page.url()).origin).toBe(
        new URL(test.info().project.use.baseURL ?? "").origin,
      );
      expect(strangers).toEqual([]);
    });
  }

  test("a guest sent to /login by a page ends on that page after logging in", async ({ page }) => {
    await page.goto("/diary/2026-11-18");
    await expect(page).toHaveURL(/\/login\?next=\/diary\/2026-11-18$/);
    await waitForAppReady(page);
    await fillLoginForm(page, user.username, user.password);
    await submit(page);
    await expect(page).toHaveURL(/\/diary\/2026-11-18$/);
  });

  test("next survives a failed attempt", async ({ page }) => {
    await openLogin(page, "/more");
    await fillLoginForm(page, user.username, "Wr0ng-password 1");
    await submit(page);
    await expect(formAlert(page)).toBeVisible();
    await fillLoginForm(page, user.username, user.password);
    await submit(page);
    await expect(page).toHaveURL(/\/more$/);
  });
});
