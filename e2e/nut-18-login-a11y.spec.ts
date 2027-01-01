import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  formAlert,
  openLogin,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { clearLoginAttemptsOf } from "./support/db";
import { DIARY_URL, registerElsewhere, submit, t } from "./support/nut-18";

// NUT-18 / STORY-02.02 in a real browser on a production build, part 3: the log-in form's keyboard and
// screen-reader surface (AC-9).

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
    // Three axe runs and two log-in submits in one page: a 30 s load timeout on WebKit with two
    // workers (DEF-023 scope, C61, NUT-96).
    test.slow();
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
    // A quiet window: CSP and hydration errors arrive after load, and there is no event to wait for.
    await page.waitForTimeout(500);
    expect(problems).toEqual([]);
  });
});
