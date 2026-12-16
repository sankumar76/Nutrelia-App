import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { scanPage, blockingViolations, describeViolations } from "./support/axe";
import {
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { ageEmailAttempts } from "./support/auth-attempts";
import { WIDTHS } from "./support/viewports";

// QA (NUT-97), the sign-up refusal in a real browser (UX 4.7.3, ruled in 0.9.6): one alert with the
// exact text, nothing created, values kept, focus on Create account, a shown password hidden again
// (QLT-06), no axe violation, and the refusal ending once the hour has passed (AC-16).
// docs/07-qa/NUT-97-test-cases.md v0.2.

const register = messages.Auth.register;
const MAX_PER_EMAIL = 5;

test.use({ storageState: GUEST_STATE });
test.setTimeout(90_000);

const createButton = (page: Page) => page.getByRole("button", { name: "Create account" });
const passwordInput = (page: Page) => page.getByLabel("Password", { exact: true });

/** One sign-up in its own clean context; returns the page so the caller can look at the answer. */
async function signUpOnce(
  browser: Browser,
  baseURL: string | undefined,
  credentials: Credentials,
  options: { readonly showPassword?: boolean } = {},
): Promise<Page> {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  const page = await context.newPage();
  await openRegister(page);
  await fillRegisterForm(page, credentials);
  if (options.showPassword === true) {
    await page.getByRole("button", { name: register.fields.password.show }).click();
    await expect(passwordInput(page)).toHaveAttribute("type", "text");
  }
  await createButton(page).click();
  return page;
}

/** Five attempts on one e-mail (the first creates, the rest are the generic conflict). */
async function fillTheEmailLimit(
  browser: Browser,
  baseURL: string | undefined,
  shared: Credentials,
): Promise<void> {
  for (let count = 1; count <= MAX_PER_EMAIL; count += 1) {
    const page = await signUpOnce(browser, baseURL, {
      ...shared,
      username: `${shared.username}_${String(count)}`,
    });
    if (count === 1) await expect(page).toHaveURL(/\/diary\//u);
    else await expect(formAlert(page)).toHaveText(register.errors.conflict);
    await page.context().close();
  }
}

test.describe("AC-15 the sign-up refusal (UX 4.7.3)", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "five sign-ups per test: run once, on Chromium");
  });

  test("AC15-02/03 the sixth sign-up on one e-mail: exact text once, nothing created, Create account enabled and focused, no countdown", async ({
    browser,
    baseURL,
  }) => {
    const shared = uniqueCredentials("QaMail");
    await fillTheEmailLimit(browser, baseURL, shared);
    const page = await signUpOnce(browser, baseURL, {
      ...shared,
      username: `${shared.username}_6`,
    });
    await expect(formAlert(page)).toHaveText(register.errors.rateLimited);
    await expect(formAlert(page)).toHaveCount(1);
    await expect(createButton(page)).toBeEnabled();
    await expect(createButton(page)).not.toHaveAttribute("aria-disabled", "true");
    await expect(createButton(page)).toBeFocused();
    await expect(page).toHaveURL(/\/register$/u);
    await expect(formAlert(page)).not.toContainText(/\d+:\d\d|minutes? left|seconds/u);
    await expect(page.getByLabel("Email")).toHaveValue(shared.email);
    await expect(passwordInput(page)).toHaveValue(shared.password);
    await page.context().close();
  });

  // DEF-031 / NUT-169: expected failure until fixed; remove `test.fail` in the fix commit.
  test("AC15-04 (QLT-06) after the refusal a shown password is hidden again", async ({
    browser,
    baseURL,
  }) => {
    test.fail(true, "DEF-031 / NUT-169: a shown password stays shown after the sign-up refusal");
    const shared = uniqueCredentials("QaShow");
    await fillTheEmailLimit(browser, baseURL, shared);
    const page = await signUpOnce(
      browser,
      baseURL,
      { ...shared, username: `${shared.username}_6` },
      { showPassword: true },
    );
    await expect(formAlert(page)).toHaveText(register.errors.rateLimited);
    await expect(passwordInput(page)).toHaveAttribute("type", "password");
    await page.context().close();
  });

  test("AC15-05 axe on the refused form, 360 and 1440 px", async ({ browser, baseURL }) => {
    const shared = uniqueCredentials("QaAxe");
    await fillTheEmailLimit(browser, baseURL, shared);
    const page = await signUpOnce(browser, baseURL, {
      ...shared,
      username: `${shared.username}_6`,
    });
    await expect(formAlert(page)).toHaveText(register.errors.rateLimited);
    for (const size of [WIDTHS.phone360, WIDTHS.site1440]) {
      await page.setViewportSize(size);
      const violations = blockingViolations(await scanPage(page));
      expect(violations, describeViolations(violations)).toEqual([]);
    }
    await page.context().close();
  });

  test("AC16-04 once the hour has passed the same e-mail is processed again (the refusal is not permanent)", async ({
    browser,
    baseURL,
  }) => {
    const shared = uniqueCredentials("QaHour");
    await fillTheEmailLimit(browser, baseURL, shared);
    const refused = await signUpOnce(browser, baseURL, {
      ...shared,
      username: `${shared.username}_6`,
    });
    await expect(formAlert(refused)).toHaveText(register.errors.rateLimited);
    await refused.context().close();

    expect(await ageEmailAttempts(shared.email, 3_600 + 30)).toBeGreaterThanOrEqual(MAX_PER_EMAIL);
    const again = await signUpOnce(browser, baseURL, {
      ...shared,
      username: `${shared.username}_7`,
    });
    // processed, not throttled: the address is taken, so the generic conflict, never the rate-limit text
    await expect(formAlert(again)).toHaveText(register.errors.conflict);
    await again.context().close();
  });
});
