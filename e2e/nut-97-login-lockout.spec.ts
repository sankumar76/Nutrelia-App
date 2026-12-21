import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import { waitForRequestQuiet } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  fillRegisterForm,
  formAlert,
  openLogin,
  openRegister,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { readAuthAttempts } from "./support/db";
import { registerElsewhere } from "./support/nut-18";
import { expectSchemeApplied, SCHEMES } from "./support/theme";
import { WIDTHS } from "./support/viewports";

// NUT-97 / STORY-02.05 (AUTH-06) in a real browser: the locked log-in state of UX 4.7.2 on three
// engines at four widths, and, on Chromium, the keys no page shows (IP, unknown identifier, e-mail)
// and the table itself. The numbers, windows and orders are unit and integration tests.

const login = messages.Auth.login;
const register = messages.Auth.register;
const WRONG_PASSWORD = "Wr0ng-password 1";
const LOCK_TEXT = "Too many tries. For your safety, log in is paused for 15 minutes.";

test.use({ storageState: GUEST_STATE });
// Every test makes five wrong log-ins (five Argon2id checks) before the lock shows, and Firefox and
// WebKit are slower than Chromium on a busy machine: allow 90 s instead of 30 s for each test.
test.setTimeout(90_000);

/** The log-in form's own alert; Next's route announcer is also `role="alert"` and is not counted. */
const lockAlert = (page: Page) => formAlert(page);
const passwordInput = (page: Page) => page.getByLabel("Password", { exact: true });
const identifierInput = (page: Page) => page.getByLabel("User ID or email");
const logInButton = (page: Page) => page.getByRole("button", { name: login.submit });

async function newUser(browser: Browser, baseURL: string | undefined): Promise<Credentials> {
  const user = { ...uniqueCredentials("Lock"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
  return user;
}

/** Five wrong-password attempts, each answered with the ordinary refusal; the sixth is the lock. */
async function failFiveTimes(page: Page, identifier: string): Promise<void> {
  await openLogin(page);
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await fillLoginForm(page, identifier, WRONG_PASSWORD);
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(login.errors.invalidCredentials);
  }
}

/** Opens the form, makes five failures, then submits a sixth the way the caller wants. */
async function lockedPage(page: Page, identifier: string): Promise<void> {
  await failFiveTimes(page, identifier);
  await fillLoginForm(page, identifier, WRONG_PASSWORD);
  await passwordInput(page).press("Enter");
  await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
}

/** Counts the POSTs of Server Actions the page sends from now on. */
function countActionRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/login") count += 1;
  });
  return () => count;
}

for (const [name, size] of [
  ["360", WIDTHS.phone360],
  ["768", WIDTHS.tablet768],
  ["1024", WIDTHS.site1024],
  ["1440", WIDTHS.site1440],
] as const) {
  test.describe(`locked log-in state at ${name} px (UX 4.7.2)`, () => {
    test("the sixth wrong attempt locks the form: one alert, a disabled password with its value, an aria-disabled button, an editable User ID", async ({
      page,
      browser,
      baseURL,
    }) => {
      await page.setViewportSize(size);
      const user = await newUser(browser, baseURL);
      await lockedPage(page, user.username);

      await expect(lockAlert(page)).toHaveCount(1);
      const alertId = await lockAlert(page).getAttribute("id");
      expect(alertId).not.toBeNull();

      await expect(passwordInput(page)).toBeDisabled();
      await expect(passwordInput(page)).toHaveValue(WRONG_PASSWORD);
      await expect(passwordInput(page)).toHaveAttribute("aria-describedby", alertId ?? "");

      const button = logInButton(page);
      await expect(button).toHaveAttribute("aria-disabled", "true");
      // Playwright reads aria-disabled as disabled, so ask the DOM property: not natively disabled.
      await expect(button).toHaveJSProperty("disabled", false);
      await expect(button).toHaveText(login.submit);
      await expect(button).toHaveAttribute("aria-describedby", alertId ?? "");
      await expect(button.locator("svg")).toHaveCount(0);

      await expect(identifierInput(page)).toBeEditable();
      await expect(identifierInput(page)).toHaveValue(user.username);

      // No countdown, no reset control (UX 4.7.2), and no sideways scroll.
      await expect(lockAlert(page)).not.toContainText(/\d+:\d\d|seconds|minutes left/u);
      await expect(page.getByRole("button", { name: /reset/iu })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /reset|forgot/iu })).toHaveCount(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test("a press, Space, Enter on the button and Enter in the User ID field send no request (so no row is written)", async ({
      page,
      browser,
      baseURL,
    }) => {
      await page.setViewportSize(size);
      const user = await newUser(browser, baseURL);
      await lockedPage(page, user.username);
      const requests = countActionRequests(page);

      const button = logInButton(page);
      // Forced: Playwright would otherwise refuse to click an aria-disabled button, which is the point.
      for (let press = 0; press < 3; press += 1) await button.click({ force: true });
      await button.focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("Enter");
      await identifierInput(page).focus();
      await page.keyboard.press("Enter");
      await waitForRequestQuiet(page);

      expect(requests()).toBe(0);
      await expect(lockAlert(page)).toHaveCount(1);
      await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    });
  });
}

test.describe("focus when the lock arrives (UX 4.7.2)", () => {
  test("from the password input, focus moves to the User ID field, never to the page or the alert", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await lockedPage(page, user.username);
    await expect(identifierInput(page)).toBeFocused();
    await expect(lockAlert(page)).not.toBeFocused();
  });

  test("a mouse click on Log in leaves focus in the password input, so it moves to the User ID field (UX 4.7.2, QLT-08)", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG_PASSWORD);
    await passwordInput(page).focus();
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    await expect(identifierInput(page)).toBeFocused();
  });

  test("from the Show password button, focus moves to the User ID field too, never to the page (UX 4.7.2, QLT-12)", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG_PASSWORD);
    await page.getByRole("button", { name: /show password/i }).focus();
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    await expect(identifierInput(page)).toBeFocused();
  });

  test("from the button, focus stays on the button", async ({ page, browser, baseURL }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG_PASSWORD);
    await logInButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    await expect(logInButton(page)).toBeFocused();
  });
});

test.describe("the lock lives on the server, not in the page", () => {
  test("a reload gives a fresh form, and the right password is still refused with the lock text", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await lockedPage(page, user.username);
    await page.reload();
    await expect(lockAlert(page)).toHaveCount(0);
    await expect(passwordInput(page)).toBeEnabled();
    await fillLoginForm(page, user.username, user.password);
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    await expect(page).toHaveURL(/\/login$/u);
  });

  test("an unknown User ID is locked with the very same answer as a real one", async ({ page }) => {
    const unknown = `nobody_${uniqueCredentials("x").username}`;
    await lockedPage(page, unknown);
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
  });
});

test.describe("axe on the locked state", () => {
  for (const scheme of SCHEMES) {
    for (const size of [WIDTHS.phone360, WIDTHS.site1440]) {
      test(`no serious or critical violation, ${scheme}, ${String(size.width)} px`, async ({
        page,
        browser,
        baseURL,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize(size);
        const user = await newUser(browser, baseURL);
        await lockedPage(page, user.username);
        await expectSchemeApplied(page, scheme);
        const violations = blockingViolations(await scanPage(page));
        expect(violations, describeViolations(violations)).toEqual([]);
      });
    }
  }
});

// The refused sign-up form is browser behaviour (focus, enabled state, kept values), so it runs on
// every engine (architecture 9.2 T2); it sends no `x-forwarded-for` and reads no database.
test.describe("a refused sign-up", () => {
  test("a sixth sign-up with one e-mail is refused: one alert, nothing created, Create account enabled, values kept and focused", async ({
    browser,
    baseURL,
  }) => {
    const shared = uniqueCredentials("Mail");
    const attempt = async (username: string): Promise<{ page: Page; context: BrowserContext }> => {
      const context = await browser.newContext({
        baseURL: baseURL ?? "",
        storageState: GUEST_STATE,
      });
      const page = await context.newPage();
      await openRegister(page);
      await fillRegisterForm(page, { ...shared, username });
      await page.getByRole("button", { name: "Create account" }).click();
      return { page, context };
    };
    for (let count = 1; count <= 5; count += 1) {
      const { page, context } = await attempt(`${shared.username}_${String(count)}`);
      // The first creates the account and goes to the Diary; the rest are the generic conflict.
      if (count === 1) await expect(page).toHaveURL(/\/diary\//u);
      else await expect(formAlert(page)).toHaveText(register.errors.conflict);
      await context.close();
    }
    const { page, context } = await attempt(`${shared.username}_6`);
    await expect(formAlert(page)).toHaveText(register.errors.rateLimited);
    await expect(formAlert(page)).toHaveCount(1);
    const create = page.getByRole("button", { name: "Create account" });
    await expect(create).toBeEnabled();
    await expect(create).not.toHaveAttribute("aria-disabled", "true");
    await expect(create).toBeFocused();
    await expect(page.getByLabel("Email")).toHaveValue(shared.email);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue(shared.password);
    await expect(page).toHaveURL(/\/register$/u);
    await context.close();
  });
});

// What a page cannot show: the keys behind the answer, and the table. Chromium only: the specs
// send their own `x-forwarded-for` and read the database (architecture 9.2, tactic 2).
test.describe("keys and table (Chromium)", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "API and database checks run once, on Chromium");
  });

  /** A context whose requests carry one client address, as the platform's proxy would add it. */
  async function contextFrom(browser: Browser, baseURL: string | undefined, address: string) {
    return browser.newContext({
      baseURL: baseURL ?? "",
      storageState: GUEST_STATE,
      extraHTTPHeaders: { "x-forwarded-for": address },
    });
  }
  /** An address from the benchmarking range, different on every run. */
  const randomAddress = () =>
    `198.18.${String(Math.floor(Math.random() * 256))}.${String(1 + Math.floor(Math.random() * 254))}`;

  test("the IP key locks six different unknown IDs from one address with the same answer; another address is not locked", async ({
    browser,
    baseURL,
  }) => {
    const address = randomAddress();
    const context: BrowserContext = await contextFrom(browser, baseURL, address);
    const page = await context.newPage();
    await openLogin(page);
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await fillLoginForm(page, `nobody_${uniqueCredentials("ip").username}`, WRONG_PASSWORD);
      await logInButton(page).click();
      await expect(lockAlert(page)).toHaveText(login.errors.invalidCredentials);
    }
    await fillLoginForm(page, `nobody_${uniqueCredentials("ip").username}`, WRONG_PASSWORD);
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(LOCK_TEXT);
    await context.close();

    const other = await contextFrom(browser, baseURL, randomAddress());
    const otherPage = await other.newPage();
    await openLogin(otherPage);
    await fillLoginForm(otherPage, `nobody_${uniqueCredentials("ip").username}`, WRONG_PASSWORD);
    await logInButton(otherPage).click();
    await expect(lockAlert(otherPage)).toHaveText(login.errors.invalidCredentials);
    await other.close();
  });

  test("the table holds only 64-character hashes: no User ID, e-mail or address in clear", async ({
    browser,
    baseURL,
  }) => {
    const address = randomAddress();
    const context = await contextFrom(browser, baseURL, address);
    const page = await context.newPage();
    const user = await newUser(browser, baseURL);
    await openLogin(page);
    await fillLoginForm(page, user.username, WRONG_PASSWORD);
    await logInButton(page).click();
    await expect(lockAlert(page)).toHaveText(login.errors.invalidCredentials);
    await context.close();

    const rows = await readAuthAttempts();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.keyHash).toMatch(/^[0-9a-f]{64}$/u);
    const text = JSON.stringify(rows);
    for (const secret of [user.username, user.email, address]) {
      expect(text.toLowerCase()).not.toContain(secret.toLowerCase());
    }
  });

  test("the hosted daily cap is off on ci: a sign-up writes no GLOBAL row", async ({
    browser,
    baseURL,
  }) => {
    await newUser(browser, baseURL);
    const rows = await readAuthAttempts();
    expect(rows.some((row) => row.keyType === "GLOBAL")).toBe(false);
    expect(rows.some((row) => row.action === "SIGNUP" && row.keyType === "EMAIL")).toBe(true);
  });
});
