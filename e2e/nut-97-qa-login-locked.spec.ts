import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForRequestQuiet } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  formAlert,
  openLogin,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { ageAccountAttempts, readAccountAttempts } from "./support/auth-attempts";
import { registerElsewhere } from "./support/nut-18";

// QA (NUT-97), log-in lock in a real browser, beyond the developer's own spec: the focus rules of
// UX 4.7.2 as ruled in 0.9.6 (mouse and keyboard), the show-password control while locked (QLT-05),
// the lock lifting after the window (AC-6), a success row (AC-7) and the absence of a Retry-After
// header (AC-18 (b)). docs/07-qa/NUT-97-test-cases.md v0.2.

const login = messages.Auth.login;
const WRONG = "Wr0ng-password 1";
const LOCK_TEXT = login.errors.rateLimited;
const WINDOW_SECONDS = 900;

test.use({ storageState: GUEST_STATE });
test.setTimeout(90_000);

const passwordInput = (page: Page) => page.getByLabel("Password", { exact: true });
const identifierInput = (page: Page) => page.getByLabel("User ID or email");
const logInButton = (page: Page) => page.getByRole("button", { name: login.submit });
const showButton = (page: Page) => page.getByRole("button", { name: login.fields.password.show });

async function newUser(browser: Browser, baseURL: string | undefined): Promise<Credentials> {
  const user = { ...uniqueCredentials("QaLock"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
  return user;
}

/** Five wrong attempts, each answered with the ordinary refusal, by mouse click on Log in. */
async function failFiveTimes(page: Page, identifier: string): Promise<void> {
  await openLogin(page);
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await fillLoginForm(page, identifier, WRONG);
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(login.errors.invalidCredentials);
  }
}

test.describe("AC-1 focus and controls when the lock arrives (UX 4.7.2, ruled in 0.9.6)", () => {
  test("AC1-07 a mouse click on Log in: focus moves to the User ID field, not to the page or the alert", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    await expect(identifierInput(page)).toBeFocused();
    await expect(formAlert(page)).not.toBeFocused();
  });

  test("AC1-07 Space on the focused Log in button keeps focus on the button", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await logInButton(page).focus();
    await page.keyboard.press("Space");
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    await expect(logInButton(page)).toBeFocused();
  });

  // DEF-031 / NUT-169: fixed, the expected-failure marker is removed.
  test("AC1-14 (QLT-05) the Show password button is disabled while locked, and a shown password is hidden again", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await showButton(page).click();
    await expect(passwordInput(page)).toHaveAttribute("type", "text");
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    await expect(passwordInput(page)).toHaveAttribute("type", "password");
    await expect(showButton(page)).toBeDisabled();
    // QLT-12: a disabled control never keeps the focus.
    await expect(showButton(page)).not.toBeFocused();
  });

  test("AC1-15 (QLT-12) focus on the Show password button when the lock arrives moves to the User ID field, not to the page", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await showButton(page).focus();
    await expect(showButton(page)).toBeFocused();
    // requestSubmit leaves the focus where it is (a click on Log in would move it to that button).
    await page.evaluate(() => {
      document.querySelector("form")?.requestSubmit();
    });
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    await expect(showButton(page)).toBeDisabled();
    await expect(identifierInput(page)).toBeFocused();
    await expect(formAlert(page)).not.toBeFocused();
  });

  // DEF-031 / NUT-169: fixed, the expected-failure marker is removed.
  test("AC19-04 keyboard in the locked state: the disabled password input is skipped, the aria-disabled button is reachable, nothing traps focus", async ({
    page,
    browser,
    baseURL,
    browserName,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await passwordInput(page).press("Enter");
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    await identifierInput(page).focus();
    const reached: string[] = [];
    for (let step = 0; step < 2; step += 1) {
      await page.keyboard.press("Tab");
      reached.push(
        await page.evaluate(() => {
          const element = document.activeElement;
          return `${element?.tagName ?? "none"}:${element?.getAttribute("aria-label") ?? element?.textContent.trim() ?? ""}`;
        }),
      );
    }
    // UX 4.7.2 Tab order: User ID, (password skipped while disabled), Log in, then the page link.
    // Show password is disabled too (QLT-05), so the first stop after User ID is the Log in button.
    // WebKit does not Tab to links by default (same rule as nut-15-app-shell-pages): there the second
    // Tab leaves the page, which is the no-trap proof, and only the first stop is compared.
    const expected = [`BUTTON:${login.submit}`, "A:Create an account"];
    expect(browserName === "webkit" ? reached.slice(0, 1) : reached).toEqual(
      browserName === "webkit" ? expected.slice(0, 1) : expected,
    );
  });
});

test.describe("AC-6 and AC-7 the lock and the success row, read from the database (Chromium)", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "database checks run once, on Chromium");
  });

  test("AC6-06 once the five failures are older than 15 minutes the correct password logs in; five rows exist and are not true", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, user.password);
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);

    const before = await readAccountAttempts(user.username);
    // five failures plus the refused sixth: every row is a failure row
    expect(before.length).toBe(6);
    expect(before.every((row) => !row.success)).toBe(true);

    expect(await ageAccountAttempts(user.username, WINDOW_SECONDS + 30)).toBe(6);
    await page.reload();
    await waitForRequestQuiet(page);
    await fillLoginForm(page, user.username, user.password);
    await logInButton(page).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/u);
  });

  test("AC7-03 a successful log-in is recorded as a true ACCOUNT row and never a failure", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    await openLogin(page);
    await fillLoginForm(page, user.username, user.password);
    await logInButton(page).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/u);
    const rows = await readAccountAttempts(user.username);
    expect(rows.length).toBe(1);
    expect(rows[0]?.success).toBe(true);
  });

  test("AC18-18 (b) no response of the log-in lock carries a Retry-After header", async ({
    page,
    browser,
    baseURL,
  }) => {
    const user = await newUser(browser, baseURL);
    const headers: Record<string, string>[] = [];
    page.on("response", (response) => {
      if (response.request().method() === "POST") headers.push(response.headers());
    });
    await failFiveTimes(page, user.username);
    await fillLoginForm(page, user.username, WRONG);
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(LOCK_TEXT);
    expect(headers.length).toBeGreaterThanOrEqual(6);
    for (const set of headers) expect(Object.keys(set)).not.toContain("retry-after");
  });
});
