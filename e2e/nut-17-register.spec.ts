import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import { countAccountsNamed, deleteSessionsOf } from "./support/db";
import {
  STRONG_PASSWORD,
  adultDateOfBirth,
  expectCheckEmail,
  fillRegisterFields,
  fillRegisterForm,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
  GUEST_STATE,
  formAlert,
} from "./support/auth";

// NUT-17 / STORY-02.01 in a real browser on a production build: the register page (AC-1 to AC-7,
// AC-10 is in nut-17-register-a11y.spec.ts), what the person sees and hears. The guest-only surface (redirects, no /api/auth, cookie
// flags) is in nut-17-auth-surface.spec.ts.

const t = messages.Auth.register;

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

  test("registers, confirms, logs in and lands on today's Diary with the User ID as typed in the menu", async ({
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

  test("a successful sign-up never flashes the error alert on its way to Check your email (QLT-01)", async ({
    page,
  }) => {
    await openRegister(page);
    await page.evaluate(() => {
      const seen: string[] = [];
      Reflect.set(window, "__formAlerts", seen);
      new MutationObserver(() => {
        const alert = document.querySelector('[data-slot="alert"][role="alert"]');
        if (alert !== null) seen.push(alert.textContent);
      }).observe(document.body, { childList: true, subtree: true });
    });
    await fillRegisterForm(page, uniqueCredentials("calm"));
    await submit(page);
    await expectCheckEmail(page);
    // The screen changes in place, which keeps the window, and so the observer's record.
    const seen: unknown = await page.evaluate(() => Reflect.get(window, "__formAlerts") as unknown);
    expect(seen).toEqual([]);
  });

  test("the inputs stay 14 px at desktop width (16 px below 768 px is in nut-115-field-text.spec.ts) and have the right type and autocomplete", async ({
    page,
  }) => {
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
      dateOfBirth: adultDateOfBirth(),
      password: STRONG_PASSWORD,
    });
    await submit(page);
    await expect(page.getByText(t.errors.usernameTaken).last()).toBeVisible();
    await expect(page.getByLabel("User ID")).toBeFocused();
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe("AC-6 an email that already has an account", () => {
  test("gets the same Check your email screen as a new address, and no second account (NUT-117 AC-1)", async ({
    page,
    browser,
    baseURL,
  }) => {
    const first = uniqueCredentials("dupe");
    await registerElsewhere(browser, baseURL, first);

    await openRegister(page);
    const second = uniqueCredentials("other");
    await fillRegisterForm(page, {
      username: second.username,
      email: first.email.toUpperCase(),
      dateOfBirth: adultDateOfBirth(),
      password: STRONG_PASSWORD,
    });
    await submit(page);
    await expectCheckEmail(page);
    await expect(formAlert(page)).toHaveCount(0);
    await expect(page.getByText(/exists|registered|in use|taken/i)).toHaveCount(0);
    expect(await countAccountsNamed(second.username)).toBe(0);
  });

  test("a server failure shows its own message and puts focus on the enabled button (QLT-02)", async ({
    page,
  }) => {
    await openRegister(page);
    await page.route("**/register", (route) =>
      route.request().method() === "POST" && route.request().headers()["next-action"] !== undefined
        ? route.abort("failed")
        : route.continue(),
    );
    await fillRegisterForm(page, uniqueCredentials());
    // Enter from the password field: the button is disabled while sending, so focus can only move
    // to it after the submit has ended.
    await page.getByLabel("Password", { exact: true }).press("Enter");
    await expect(formAlert(page)).toHaveText(t.errors.internal);
    const button = page.getByRole("button", { name: t.submit });
    await expect(button).toBeEnabled();
    await expect(button).toBeFocused();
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
    // Without scripts the consent tick box (a scripted button) cannot be ticked.
    await fillRegisterFields(page, credentials);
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

    // A `next` that points back at an auth page would loop: it falls back to the Diary (QLT-03).
    for (const loop of ["/register", "/register?next=/register", "/login"]) {
      const looped = await signedIn.request.get(`/register?next=${encodeURIComponent(loop)}`, {
        maxRedirects: 0,
      });
      expect(looped.headers()["location"], loop).toBe("/diary");
    }

    for (const unsafe of ["//evil.example", "https://evil.example", "/\\evil.example"]) {
      const refused = await signedIn.request.get(`/register?next=${encodeURIComponent(unsafe)}`, {
        maxRedirects: 0,
      });
      expect(refused.headers()["location"], unsafe).toBe("/diary");
    }
    await context.close();
    await page.close();
  });

  test("a validly signed cookie whose session row is gone counts as signed out (QLT-06)", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const page = await context.newPage();
    const credentials = uniqueCredentials("revoked");
    await registerThroughForm(page, credentials);
    expect(await deleteSessionsOf(credentials.username)).toBe(1);

    const form = await page.request.get("/register", { maxRedirects: 0 });
    expect(form.status()).toBe(200);
    expect(await form.text()).toContain("<form");

    const diary = await page.request.get("/diary", { maxRedirects: 0 });
    expect(diary.status()).toBe(307);
    expect(diary.headers()["location"]).toBe("/login?next=/diary");
    await context.close();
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
