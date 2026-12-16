import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  fillLoginForm,
  formAlert,
  openLogin,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { registerElsewhere } from "./support/nut-18";
import { expectSchemeApplied, SCHEMES } from "./support/theme";

// QA (NUT-97), accessibility of the locked log-in state beyond the developer's axe run (360 and 1440
// px): reflow at 320 px, the widths in between, one alert with the right semantics, and no
// animation when the alert appears under prefers-reduced-motion. docs/07-qa/NUT-97-test-cases.md
// AC19-01, AC19-03, AC19-05, AC19-06.

const login = messages.Auth.login;
const WRONG = "Wr0ng-password 1";

test.use({ storageState: GUEST_STATE });
test.setTimeout(90_000);

const passwordInput = (page: Page) => page.getByLabel("Password", { exact: true });
const logInButton = (page: Page) => page.getByRole("button", { name: login.submit });

async function lockedPage(
  page: Page,
  browser: Browser,
  baseURL: string | undefined,
): Promise<Credentials> {
  const user = { ...uniqueCredentials("QaA11y"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
  await openLogin(page);
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await fillLoginForm(page, user.username, WRONG);
    await logInButton(page).click();
    await expect(formAlert(page)).toHaveText(login.errors.invalidCredentials);
  }
  await fillLoginForm(page, user.username, WRONG);
  await passwordInput(page).press("Enter");
  await expect(formAlert(page)).toHaveText(login.errors.rateLimited);
  return user;
}

test.describe("AC19 locked log-in state", () => {
  test("AC19-03 reflow at 320 px: no sideways scroll, the alert and the button are inside the viewport", async ({
    page,
    browser,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await lockedPage(page, browser, baseURL);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    for (const locator of [formAlert(page), logInButton(page)]) {
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
    }
  });

  for (const width of [320, 768, 1024]) {
    for (const scheme of SCHEMES) {
      test(`AC19-01 axe on the locked state, ${scheme}, ${String(width)} px`, async ({
        page,
        browser,
        baseURL,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 800 });
        await lockedPage(page, browser, baseURL);
        await expectSchemeApplied(page, scheme);
        const violations = blockingViolations(await scanPage(page));
        expect(violations, describeViolations(violations)).toEqual([]);
      });
    }
  }

  test("AC19-05 one alert, once; the disabled password input and the aria-disabled button expose their state and the alert", async ({
    page,
    browser,
    baseURL,
  }) => {
    await lockedPage(page, browser, baseURL);
    await expect(formAlert(page)).toHaveCount(1);
    const alertId = await formAlert(page).getAttribute("id");
    expect(alertId).not.toBeNull();
    await expect(passwordInput(page)).toBeDisabled();
    await expect(passwordInput(page)).toHaveAttribute("aria-describedby", alertId ?? "");
    await expect(logInButton(page)).toHaveAttribute("aria-disabled", "true");
    await expect(logInButton(page)).toHaveAttribute("aria-describedby", alertId ?? "");
  });

  test("AC19-06 prefers-reduced-motion: the alert does not animate in", async ({
    page,
    browser,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await lockedPage(page, browser, baseURL);
    const motion = await formAlert(page).evaluate((element) => {
      const style = getComputedStyle(element);
      return { animationName: style.animationName, transitionDuration: style.transitionDuration };
    });
    expect(motion.animationName).toBe("none");
    expect(motion.transitionDuration.split(",").every((part) => part.trim() === "0s")).toBe(true);
  });
});
