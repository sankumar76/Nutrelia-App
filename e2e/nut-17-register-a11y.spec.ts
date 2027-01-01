import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { settleAfterLoad } from "./support/app-ready";
import {
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  uniqueCredentials,
} from "./support/auth";
import { CONSENT_LABEL, consentBox } from "./support/consent";

// NUT-17 / STORY-02.01, AC-10: loading, keyboard and accessibility of the register page on a
// production build. Split from nut-17-register.spec.ts to keep each spec file under 400 lines.

const t = messages.Auth.register;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

test.use({ storageState: GUEST_STATE });

async function submit(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.submit }).click();
}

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

  test("the tab order is skip link, User ID, Email, Date of birth, Password, Show password, consent, privacy notice, Create account, Log in", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openRegister(page);
    // A native date field is one control with a tab stop per part (month, day, year; Firefox adds
    // its calendar button), so the stops are collected until the Log in link and the parts of the
    // one control are counted as one.
    const names: string[] = [];
    for (let step = 0; step < 16 && names.at(-1) !== t.login.link; step += 1) {
      await page.keyboard.press("Tab");
      const name = await page.evaluate(() => {
        const element = document.activeElement;
        if (!(element instanceof HTMLElement)) return "";
        const label = element.getAttribute("aria-label");
        const labelled =
          element instanceof HTMLInputElement || element instanceof HTMLButtonElement
            ? element.labels?.[0]?.textContent
            : null;
        return (label ?? labelled ?? element.textContent).trim();
      });
      if (name !== names.at(-1)) names.push(name);
    }
    expect(names.slice(1)).toEqual([
      "User ID",
      "Email",
      "Date of birth",
      "Password",
      t.fields.password.show,
      CONSENT_LABEL,
      messages.Legal.consent.link,
      t.submit,
      t.login.link,
    ]);
  });

  test("a keyboard-only person can register: type, Enter, land on the Diary", async ({
    page,
    browserName,
  }) => {
    await openRegister(page);
    await page.getByLabel("User ID").focus();
    const credentials = uniqueCredentials("kbd");
    await page.keyboard.type(credentials.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(credentials.email);
    await page.keyboard.press("Tab");
    // The date field takes the digits in the order of the browser's locale (en-US: month, day,
    // year), each part moving on by itself.
    const [year = "", month = "", day = ""] = credentials.dateOfBirth.split("-");
    // Playwright's WebKit build has no date parts (the field takes the digits as plain text), so
    // there the value is set directly; the Tab order and the submit are still by keyboard.
    if (browserName === "webkit")
      await page.getByLabel("Date of birth").fill(credentials.dateOfBirth);
    else await page.keyboard.type(`${month}${day}${year}`);
    await expect(page.getByLabel("Date of birth")).toHaveValue(credentials.dateOfBirth);
    // Tab leaves the date field for the password (Firefox has its calendar button in between).
    for (let step = 0; step < 3; step += 1) {
      await page.keyboard.press("Tab");
      if (
        await page
          .getByLabel("Password", { exact: true })
          .evaluate((el) => el === document.activeElement)
      )
        break;
    }
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    await page.keyboard.type(credentials.password);
    // Show password, then the consent tick box: Space ticks it; Enter on a tick box does nothing.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(consentBox(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(consentBox(page)).toBeChecked();
    await page.getByLabel("Password", { exact: true }).focus();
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
