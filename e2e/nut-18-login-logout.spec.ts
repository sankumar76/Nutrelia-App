import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  formAlert,
  isSessionCookie,
  loginThroughForm,
  openLogin,
  registerThroughForm,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { WIDTHS, bottomBar, sideMenu } from "./support/shell";

// NUT-18 / STORY-02.02 in a real browser on a production build: log in by User ID or email (AC-1),
// the one wrong-credentials answer (AC-3), empty fields (AC-4), no open redirect (AC-5), log out
// (AC-6), the More page and the user card (AC-7) and the form's keyboard and screen-reader surface
// (AC-9). Seed and its guard (AC-8, AC-10) are integration tests.

const t = messages.Auth.login;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

test.use({ storageState: GUEST_STATE });

/** Registers a user in its own clean browser context, so the page under test stays a guest. */
async function registerElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  credentials: Credentials,
): Promise<void> {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  const page = await context.newPage();
  await registerThroughForm(page, credentials);
  await context.close();
}

async function submit(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.submit }).click();
}

/** Credentials of a User ID with upper-case letters, registered once for the file. */
let user: Credentials;

test.beforeAll(async ({ browser, baseURL }) => {
  user = { ...uniqueCredentials("Login"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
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

test.describe("AC-6 log out", () => {
  test("from More on a phone: the session row goes, the cookie is cleared, the person is on /login, Back does not show the Diary", async ({
    page,
    request,
    baseURL,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await loginThroughForm(page, user.username, user.password);
    await page.getByRole("link", { name: "More" }).click();
    await expect(page).toHaveURL(/\/more$/);
    const before = (await page.context().cookies()).find((cookie) => isSessionCookie(cookie.name));
    expect(before).toBeDefined();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    const after = (await page.context().cookies()).filter((cookie) => isSessionCookie(cookie.name));
    expect(after).toEqual([]);

    // The old cookie is dead on the server too: the session row was deleted.
    const replay = await request.get(`${baseURL ?? ""}/diary`, {
      headers: { cookie: `${before?.name ?? ""}=${before?.value ?? ""}` },
      maxRedirects: 0,
    });
    expect(replay.status()).toBe(307);
    expect(replay.headers()["location"]).toBe("/login?next=/diary");

    // Back must not show the Diary or More, in any browser.
    await page.goBack();
    await expect(page).toHaveURL(/\/login(\?next=\/more)?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
  });

  test("from the user card on a wide screen", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    await sideMenu(page).getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(
      (await page.context().cookies()).filter((cookie) => isSessionCookie(cookie.name)),
    ).toEqual([]);
  });

  test("a second tab with a stale page lands on /login too, with no error", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    const second = await page.context().newPage();
    await second.setViewportSize(WIDTHS.site1440);
    await second.goto("/diary");
    await waitForAppReady(second);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await second.getByRole("button", { name: "Log out" }).click();
    await expect(second).toHaveURL(/\/login(\?next=.*)?$/);
    await expect(second.getByRole("heading", { level: 1 })).toHaveText("Log in");
  });

  test("is a POST: a GET to the sign-out paths does nothing and /api/auth does not exist", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    for (const path of [
      "/api/auth/sign-out",
      "/api/auth/sign-in/email",
      "/api/auth/sign-in/username",
    ]) {
      expect((await request.get(`${baseURL ?? ""}${path}`)).status()).toBe(404);
      expect(
        (
          await request.post(`${baseURL ?? ""}${path}`, {
            data: {},
            headers: { origin: "https://evil.example" },
          })
        ).status(),
      ).toBe(404);
    }
    await page.goto("/diary");
    await expect(page).toHaveURL(DIARY_URL);
  });
});

test.describe("AC-7 More tab, /more and the user card", () => {
  test("phone: the bottom bar has Diary and More, More opens /more and is the current tab there", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await loginThroughForm(page, user.username, user.password);
    const bar = bottomBar(page);
    await expect(bar.getByRole("link")).toHaveText(["Diary", "More"]);
    await expect(bar.getByRole("link", { name: "Diary" })).toHaveAttribute("aria-current", "page");

    await bar.getByRole("link", { name: "More" }).click();
    await expect(page).toHaveURL(/\/more$/);
    await expect(page).toHaveTitle("More | Nutrelia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("More");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(bar.getByRole("link", { name: "More" })).toHaveAttribute("aria-current", "page");
    await expect(bar.locator('[aria-current="page"]')).toHaveCount(1);

    const list = page.locator("main ul");
    await expect(list.locator("li")).toHaveText(["Log out"]);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(1);
    const box = await page.getByRole("button", { name: "Log out" }).boundingBox();
    expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    await expect(page.locator('[data-slot="sidebar"]')).toBeHidden();
  });

  test("website: /more renders the same list with a 40 px button, the side menu, no bottom bar and no current item", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    await page.goto("/more");
    await waitForAppReady(page);
    await expect(page).toHaveURL(/\/more$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("More");
    await expect(sideMenu(page)).toBeVisible();
    await expect(bottomBar(page)).toBeHidden();
    await expect(sideMenu(page).locator('[aria-current="page"]')).toHaveCount(0);
    await expect(sideMenu(page).getByRole("link", { name: "More" })).toHaveCount(0);
    const button = page.locator("main").getByRole("button", { name: "Log out" });
    const box = await button.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBe(40);
  });

  test("website: the card shows the name, Signed in and a 32 px Log out", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    const card = sideMenu(page).getByRole("button", { name: "Log out" });
    await expect(card).toBeVisible();
    await expect(sideMenu(page)).toContainText("Signed in");
    const box = await card.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBe(32);
  });

  test("tablet rail: Log out is display none (not in the tab order), and appears when the menu is expanded", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize(WIDTHS.tablet768);
    await loginThroughForm(page, user.username, user.password);
    // A display:none element is not in the accessibility tree, so it is found by its text here.
    const logout = sideMenu(page).locator("button", { hasText: "Log out" });
    await expect(logout).toBeHidden();
    // The wrapper around the form (button, form, wrapper) is what the rail hides, so no tab stop is left.
    await expect(logout.locator("xpath=../..")).toHaveCSS("display", "none");

    await page.getByRole("button", { name: "Expand menu" }).click();
    await expect(logout).toBeVisible();
    await logout.focus();
    await expect(logout).toBeFocused();
    if (browserName !== "webkit") {
      // The last stop in the menu's tab order.
      await page.keyboard.press("Tab");
      await expect(logout).not.toBeFocused();
    }
    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect(logout).toBeHidden();
  });

  test("a guest asking for /more is sent to /login?next=/more", async ({ request, baseURL }) => {
    const response = await request.get(`${baseURL ?? ""}/more`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toBe("/login?next=/more");
    expect(await response.text()).not.toContain("Log out");
  });

  test("an authenticated page is not cacheable, so Back runs the guard again", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookies = await page.context().cookies();
    const header = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    for (const path of ["/more", "/diary/2026-11-18"]) {
      const response = await request.get(`${baseURL ?? ""}${path}`, {
        headers: { cookie: header },
      });
      expect(response.headers()["cache-control"]).toMatch(/no-store|no-cache|private/);
    }
  });
});

test.describe("AC-9 the form on screen, with keyboard and screen reader", () => {
  test("labels above the inputs and the right autocomplete, never off", async ({ page }) => {
    await openLogin(page);
    await expect(page.getByLabel("User ID or email")).toHaveAttribute("autocomplete", "username");
    await expect(page.getByLabel("User ID or email")).toHaveAttribute("type", "text");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
    await expect(page.locator('[autocomplete="off"]')).toHaveCount(0);
    const label = await page.getByText("User ID or email", { exact: true }).boundingBox();
    const input = await page.getByLabel("User ID or email").boundingBox();
    expect((label?.y ?? 0) + (label?.height ?? 0)).toBeLessThanOrEqual(input?.y ?? 0);
  });

  test("the show button toggles the type, keeps its name and reports aria-pressed", async ({
    page,
  }) => {
    await openLogin(page);
    const field = page.getByLabel("Password", { exact: true });
    const toggle = page.getByRole("button", { name: t.fields.password.show });
    await field.fill(user.password);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.click();
    await expect(field).toHaveAttribute("type", "text");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: t.fields.password.show })).toHaveCount(1);
    await expect(field).toHaveValue(user.password);
  });

  test("pasting is allowed and there is no length limit that stops it", async ({ page }) => {
    await openLogin(page);
    const field = page.getByLabel("Password", { exact: true });
    await field.fill("x".repeat(300));
    await expect(field).toHaveValue("x".repeat(300));
    await expect(page.locator("[maxlength]")).toHaveCount(0);
  });

  test("has no checkbox, no forgot-password link and no side menu or bottom bar", async ({
    page,
  }) => {
    await openLogin(page);
    await expect(page.locator('input[type="checkbox"], [role="checkbox"]')).toHaveCount(0);
    await expect(page.locator('a[href*="forgot"]')).toHaveCount(0);
    await expect(page.locator('[data-slot="sidebar"], [data-bottom-bar]')).toHaveCount(0);
  });

  test("a keyboard-only person can log in: type, Tab, type, Enter", async ({ page }) => {
    await openLogin(page);
    await page.getByLabel("User ID or email").focus();
    await page.keyboard.type(user.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(user.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("Tab order: skip link, ID or email, password, show button, Log in, Create an account", async ({
    page,
    browserName,
  }) => {
    // WebKit's default does not Tab to links (the skip link and the sign-up link).
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openLogin(page);
    const names: string[] = [];
    for (let stop = 0; stop < 6; stop += 1) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(() => {
          const element = document.activeElement;
          return (
            element?.getAttribute("aria-label") ??
            element?.textContent.trim() ??
            element?.getAttribute("name") ??
            ""
          );
        }),
      );
    }
    expect(names).toEqual([
      messages.Shell.skipLink,
      "",
      "",
      t.fields.password.show,
      t.submit,
      t.register.link,
    ]);
  });

  test("with JavaScript off, submitting never puts the credentials in the address", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL: baseURL ?? "",
      storageState: GUEST_STATE,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    await page.goto("/login");
    await fillLoginForm(page, user.username, user.password);
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await page.waitForLoadState("load");
    expect(page.url()).not.toContain(user.username);
    expect(page.url()).not.toContain(encodeURIComponent(user.password));
    expect(page.url()).not.toContain("password");
    await context.close();
  });

  test("has no axe violations, with and without errors showing", async ({ page }) => {
    await openLogin(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await submit(page);
    await expect(formAlert(page)).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await fillLoginForm(page, user.username, "Wr0ng-password 1");
    await submit(page);
    await expect(formAlert(page)).toHaveText(t.errors.invalidCredentials);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test("renders without a Content-Security-Policy violation and hydrates", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await openLogin(page);
    await page.waitForTimeout(500);
    expect(problems).toEqual([]);
  });
});
