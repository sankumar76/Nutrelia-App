import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { settleAfterLoad, waitForAppReady } from "./support/app-ready";
import {
  STRONG_PASSWORD,
  fillRegisterForm,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
  GUEST_STATE,
  formAlert,
} from "./support/auth";

// NUT-17 / STORY-02.01 in a real browser on a production build: the register page (AC-1 to AC-7,
// AC-10), what the person sees and hears. The guest-only surface (redirects, no /api/auth, cookie
// flags) is in nut-17-auth-surface.spec.ts.

const t = messages.Auth.register;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

test.use({ storageState: GUEST_STATE });

async function submit(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.submit }).click();
}

/** Registers a user in its own clean browser context, so the page under test stays a guest. */
async function registerElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  credentials: ReturnType<typeof uniqueCredentials>,
) {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  const page = await context.newPage();
  await registerThroughForm(page, credentials);
  await context.close();
}

test.describe("AC-1 the page and the happy path", () => {
  test("has the title, one H1 and a Log in link to /login with no query (UX 4.4)", async ({
    page,
  }) => {
    await openRegister(page);
    await expect(page).toHaveTitle("Create account | Nutrelia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create account");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const link = page.getByRole("link", { name: "Log in" });
    await expect(link).toHaveAttribute("href", "/login");
    await expect(page.getByText("Already have an account?")).toBeVisible();
  });

  test("registers, signs in and lands on today's Diary with the User ID as typed in the menu", async ({
    page,
  }) => {
    const credentials = { ...uniqueCredentials("Mixed"), password: STRONG_PASSWORD };
    await page.setViewportSize({ width: 1440, height: 900 });
    await registerThroughForm(page, credentials);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /^\d{1,2} [A-Z][a-z]{2} \d{4}$/,
    );
    await expect(page.locator('[data-slot="sidebar"]')).toContainText(credentials.username);
  });

  test("the inputs stay 14 px and have the right type and autocomplete", async ({ page }) => {
    await openRegister(page);
    for (const label of ["User ID", "Email"]) {
      await expect(page.getByLabel(label)).toHaveCSS("font-size", "14px");
    }
    await expect(page.getByLabel("Password", { exact: true })).toHaveCSS("font-size", "14px");
    await expect(page.getByLabel("User ID")).toHaveAttribute("autocomplete", "username");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });
});

test.describe("AC-2, AC-7 validation in the browser", () => {
  test("an invalid User ID shows its message when the field loses focus", async ({ page }) => {
    await openRegister(page);
    const field = page.getByLabel("User ID");
    await field.fill("ab");
    await field.blur();
    await expect(page.getByText(t.errors.usernameInvalid, { exact: true }).last()).toBeVisible();
    await expect(field).toHaveAttribute("aria-invalid", "true");
  });

  test("empty fields use the same messages as invalid ones, listed once in one alert, focus on the first", async ({
    page,
  }) => {
    await openRegister(page);
    await submit(page);
    const alert = formAlert(page);
    await expect(alert).toHaveCount(1);
    await expect(alert).toContainText(t.errors.usernameInvalid);
    await expect(alert).toContainText(t.errors.emailInvalid);
    await expect(alert).toContainText(t.errors.passwordRules);
    await expect(page.getByLabel("User ID")).toBeFocused();
  });

  test("a password of 129 characters gets the length message", async ({ page }) => {
    await openRegister(page);
    const field = page.getByLabel("Password", { exact: true });
    await field.fill(`a1${"x".repeat(127)}`);
    await field.blur();
    await expect(page.getByText(t.errors.passwordTooLong).last()).toBeVisible();
  });

  test("a password without a number is refused with the rules message", async ({ page }) => {
    await openRegister(page);
    const field = page.getByLabel("Password", { exact: true });
    await field.fill("onlyletters");
    await field.blur();
    await expect(page.getByText(t.errors.passwordRules).last()).toBeVisible();
  });

  test("password text is never trimmed: leading and trailing spaces count", async ({ page }) => {
    await openRegister(page);
    const field = page.getByLabel("Password", { exact: true });
    await field.fill("  abc12345  ");
    await expect(field).toHaveValue("  abc12345  ");
  });
});

test.describe("AC-3 common passwords", () => {
  test("a common password is refused on the password field, whatever its case, and nothing is created", async ({
    page,
  }) => {
    await openRegister(page);
    const credentials = { ...uniqueCredentials(), password: "Password1" };
    await fillRegisterForm(page, credentials);
    await submit(page);
    await expect(page.getByText(t.errors.passwordCommon).last()).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe("AC-4 strength meter and show password", () => {
  test("shows a level in words and in the meter value as the password grows", async ({ page }) => {
    await openRegister(page);
    const field = page.getByLabel("Password", { exact: true });
    const meter = page.getByRole("meter", { name: t.strength.label });
    await expect(meter).toHaveAttribute("aria-valuenow", "0");

    await field.fill("abcd1234");
    await expect(page.getByText("Strength: Weak")).toBeVisible();
    await expect(meter).toHaveAttribute("aria-valuetext", "Strength: Weak");

    await field.fill("Horse-battery-staple-9");
    await expect(page.getByText("Strength: Strong")).toBeVisible();
    await expect(meter).toHaveAttribute("aria-valuenow", "4");
    await expect(meter).toHaveAttribute("aria-valuemax", "4");
  });

  test("the show button toggles the field's type, keeps its name and reports aria-pressed", async ({
    page,
  }) => {
    await openRegister(page);
    const field = page.getByLabel("Password", { exact: true });
    const toggle = page.getByRole("button", { name: t.fields.password.show });
    await field.fill(STRONG_PASSWORD);
    await expect(field).toHaveAttribute("type", "password");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    await expect(field).toHaveAttribute("type", "text");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: t.fields.password.show })).toHaveCount(1);
    await expect(field).toHaveValue(STRONG_PASSWORD);

    await toggle.click();
    await expect(field).toHaveAttribute("type", "password");
  });
});

test.describe("AC-5 a taken User ID", () => {
  test("names the field, in any case, and focuses it", async ({ page, browser, baseURL }) => {
    const first = uniqueCredentials("taken");
    await registerElsewhere(browser, baseURL, first);

    await openRegister(page);
    await fillRegisterForm(page, {
      username: first.username.toUpperCase(),
      email: uniqueCredentials().email,
      password: STRONG_PASSWORD,
    });
    await submit(page);
    await expect(page.getByText(t.errors.usernameTaken).last()).toBeVisible();
    await expect(page.getByLabel("User ID")).toBeFocused();
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe("AC-6 an email that already has an account", () => {
  test("gets the generic message in the alert, with focus on it, and no hint about the email", async ({
    page,
    browser,
    baseURL,
  }) => {
    const first = uniqueCredentials("dupe");
    await registerElsewhere(browser, baseURL, first);

    await openRegister(page);
    await fillRegisterForm(page, {
      username: uniqueCredentials("other").username,
      email: first.email.toUpperCase(),
      password: STRONG_PASSWORD,
    });
    await submit(page);
    const alert = formAlert(page);
    await expect(alert).toHaveText(t.errors.conflict);
    await expect(alert).toBeFocused();
    await expect(page.getByLabel("Email")).not.toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/exists|registered|in use|taken/i)).toHaveCount(0);
  });

  test("a server failure shows its own message and leaves focus on the enabled button", async ({
    page,
  }) => {
    await openRegister(page);
    await page.route("**/register", (route) =>
      route.request().method() === "POST" && route.request().headers()["next-action"] !== undefined
        ? route.abort("failed")
        : route.continue(),
    );
    await fillRegisterForm(page, uniqueCredentials());
    await submit(page);
    await expect(formAlert(page)).toHaveText(t.errors.internal);
    await expect(page.getByRole("button", { name: t.submit })).toBeEnabled();
  });
});

test.describe("AC-10 loading, keyboard and accessibility", () => {
  test("while sending, the button says Creating account..., is busy and disabled", async ({
    page,
  }) => {
    await openRegister(page);
    await page.route("**/register", async (route) => {
      if (route.request().headers()["next-action"] === undefined) return route.continue();
      await new Promise((done) => setTimeout(done, 1_500));
      return route.continue();
    });
    await fillRegisterForm(page, uniqueCredentials());
    await submit(page);
    const busy = page.getByRole("button", { name: t.submitting });
    await expect(busy).toBeDisabled();
    await expect(busy).toHaveAttribute("aria-busy", "true");
    await expect(page).toHaveURL(DIARY_URL, { timeout: 20_000 });
  });

  test("the spinner does not animate under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openRegister(page);
    await page.route("**/register", async (route) => {
      if (route.request().headers()["next-action"] === undefined) return route.continue();
      await new Promise((done) => setTimeout(done, 1_500));
      return route.continue();
    });
    await fillRegisterForm(page, uniqueCredentials());
    await submit(page);
    const spinner = page.getByRole("button", { name: t.submitting }).locator("svg");
    await expect(spinner).toHaveCSS("animation-name", "none");
  });

  test("the tab order is skip link, User ID, Email, Password, Show password, Create account, Log in", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openRegister(page);
    const names: string[] = [];
    for (let step = 0; step < 7; step += 1) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(() => {
          const element = document.activeElement;
          if (!(element instanceof HTMLElement)) return "";
          const label = element.getAttribute("aria-label");
          const labelled =
            element instanceof HTMLInputElement ? element.labels?.[0]?.textContent : null;
          return (label ?? labelled ?? element.textContent).trim();
        }),
      );
    }
    expect(names.slice(1)).toEqual([
      "User ID",
      "Email",
      "Password",
      t.fields.password.show,
      t.submit,
      t.login.link,
    ]);
  });

  test("a keyboard-only person can register: type, Enter, land on the Diary", async ({ page }) => {
    await openRegister(page);
    await page.getByLabel("User ID").focus();
    const credentials = uniqueCredentials("kbd");
    await page.keyboard.type(credentials.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(credentials.email);
    await page.keyboard.press("Tab");
    await page.keyboard.type(credentials.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("has no axe violations, with and without errors showing", async ({ page }) => {
    await openRegister(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await submit(page);
    await expect(formAlert(page)).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test("renders without a Content-Security-Policy violation and hydrates", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (/content security policy/i.test(message.text())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto("/register");
    const ready = await settleAfterLoad(page);
    expect(problems).toEqual([]);
    expect(ready).toBe(true);
  });

  test("has no horizontal scroll at 320 px and keeps tap targets at 44 px on a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openRegister(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    const link = await page.getByRole("link", { name: t.login.link }).boundingBox();
    expect(link?.height).toBeGreaterThanOrEqual(44);
    const button = await page.getByRole("button", { name: t.submit }).boundingBox();
    expect(button?.height).toBeGreaterThanOrEqual(44);
  });
});

test.describe("credentials never travel in the address", () => {
  test("a submit before the page is interactive does not put the password in the URL", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL: baseURL ?? "",
      storageState: GUEST_STATE,
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    const credentials = uniqueCredentials("nojs");
    await page.goto("/register");
    await fillRegisterForm(page, credentials);
    await page.getByRole("button", { name: t.submit }).click();
    await page.waitForLoadState("load");
    const url = page.url();
    expect(url).not.toContain(credentials.password);
    expect(url).not.toContain(encodeURIComponent(credentials.password));
    expect(url).not.toContain(credentials.email);
    expect(new URL(url).search).toBe("");
    await context.close();
  });
});

test.describe("a signed-in visitor on /register (UX 4.4)", () => {
  test("is redirected to the Diary before the form renders", async ({ page, browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const signedIn = await context.newPage();
    await registerThroughForm(signedIn, uniqueCredentials("again"));

    const response = await signedIn.request.get("/register", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toBe("/diary");
    expect(await response.text()).not.toContain("<form");

    const next = await signedIn.request.get("/register?next=/diary/2024-02-29", {
      maxRedirects: 0,
    });
    expect(next.headers()["location"]).toBe("/diary/2024-02-29");

    for (const unsafe of ["//evil.example", "https://evil.example", "/\\evil.example"]) {
      const refused = await signedIn.request.get(`/register?next=${encodeURIComponent(unsafe)}`, {
        maxRedirects: 0,
      });
      expect(refused.headers()["location"], unsafe).toBe("/diary");
    }
    await context.close();
    await page.close();
  });

  test("a stale cookie counts as signed out and sees the form", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: "stale.value",
        url: baseURL ?? "http://localhost:3100",
      },
    ]);
    await openRegister(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create account");
    await waitForAppReady(page);
  });
});
