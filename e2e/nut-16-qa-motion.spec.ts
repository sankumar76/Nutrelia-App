import { expect, test, type Page } from "@playwright/test";
import { STRONG_PASSWORD } from "./support/auth";
import { acceptConsent } from "./support/consent";
import { GUEST, openScreen, QA_SCREENS, STATES, type QaScreen } from "./support/nut-16-qa";

// QA end-to-end cases for NUT-16 AC-5 with QA's OWN reader (strict "0 or none", no 0.01 ms
// exemption, no spinner exemption, PO ruling 14731): AC5-01, AC5-02, AC5-03, AC5-04 of
// docs/07-qa/NUT-16-test-cases.md. Includes the states the registry cannot reach: the submit
// button's spinner while the action runs, the error summary, the password strength meter.

const screenOf = (path: string): QaScreen => {
  const found = QA_SCREENS.find((s) => s.path === path);
  if (found === undefined) throw new Error(path);
  return found;
};

interface Motion {
  readonly offenders: string[];
  readonly running: number;
  readonly scrollBehavior: string;
  readonly reduce: boolean;
}

async function motion(page: Page): Promise<Motion> {
  return page.evaluate(() => {
    const zero = (list: string): boolean =>
      list.split(",").every((v) => parseFloat(v) * (v.trim().endsWith("ms") ? 0.001 : 1) === 0);
    const offenders: string[] = [];
    for (const el of document.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"] as const) {
        const s = getComputedStyle(el, pseudo);
        const where = `${el.tagName.toLowerCase()}${el.id === "" ? "" : `#${el.id}`}${pseudo ?? ""}`;
        if (s.animationName !== "none" && !zero(s.animationDuration))
          offenders.push(`${where} animation ${s.animationName} ${s.animationDuration}`);
        if (s.transitionProperty !== "none" && !zero(s.transitionDuration))
          offenders.push(`${where} transition ${s.transitionDuration}`);
      }
    }
    return {
      offenders: offenders.slice(0, 15),
      running: document.getAnimations().length,
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      reduce: matchMedia("(prefers-reduced-motion: reduce)").matches,
    };
  });
}

/** Holds the Server Action response so the pending state can be observed. */
async function delayActions(page: Page, path: string, ms: number): Promise<void> {
  await page.route(`**${path}`, async (route) => {
    if (route.request().headers()["next-action"] === undefined) return route.continue();
    await new Promise((done) => setTimeout(done, ms));
    return route.continue();
  });
}

test.describe("AC5-01/02 every screen and state computes no motion under reduce", () => {
  test.use({ reducedMotion: "reduce", storageState: GUEST });

  for (const state of STATES) {
    test(`${state.name}: no animation, no transition, scroll-behavior auto, nothing running`, async ({
      page,
    }) => {
      await openScreen(page, screenOf(state.screen), 1440);
      await state.drive(page);
      const report = await motion(page);
      expect(report.reduce).toBe(true);
      expect(report.offenders).toEqual([]);
      expect(report.scrollBehavior).toBe("auto");
      expect(report.running).toBe(0);
    });
  }

  test("the password strength meter does not animate its fill while typing each strength", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/register"), 360);
    const password = page.getByLabel("Password", { exact: true });
    for (const value of ["a", "abcdefg1", "Abcdefg1xyz", STRONG_PASSWORD]) {
      await password.fill(value);
      expect((await motion(page)).offenders, value).toEqual([]);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    }
  });

  for (const path of ["/register", "/login"]) {
    test(`${path}: the submit button's spinner is a static icon while the action runs (AC5-04, no exemption)`, async ({
      page,
    }) => {
      await openScreen(page, screenOf(path), 360);
      await delayActions(page, path, 1_500);
      const submit = page.getByRole("button", {
        name: path === "/register" ? "Create account" : "Log in",
        exact: true,
      });
      if (path === "/register") {
        await page.getByLabel("User ID", { exact: true }).fill("qa16_spin");
        await page.getByLabel("Email", { exact: true }).fill("qa16.spin@example.test");
        await page.getByLabel("Date of birth", { exact: true }).fill("1990-01-15");
      } else {
        await page.getByLabel("User ID or email", { exact: true }).fill("qa16_spin");
      }
      await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
      if (path === "/register") await acceptConsent(page);
      await submit.click();
      const busy = page.locator('button[aria-busy="true"]');
      await expect(busy).toBeVisible();
      await expect(busy).toBeDisabled();
      const spinner = busy.locator("svg");
      await expect(spinner).toHaveCSS("animation-name", "none");
      const report = await motion(page);
      expect(report.offenders).toEqual([]);
      expect(report.running).toBe(0);
    });
  }
});

test.describe("AC5-03 sensitivity: with no preference the same reader sees the spinner spin", () => {
  test.use({ reducedMotion: "no-preference", storageState: GUEST });
  test("Log in pending shows a running spin animation, so the reduce result above is not a blind spot", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/login"), 360);
    await delayActions(page, "/login", 2_000);
    await page.getByLabel("User ID or email", { exact: true }).fill("qa16_spin");
    await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    const spinner = page.locator('button[aria-busy="true"] svg');
    await expect(spinner).toBeVisible();
    await expect(spinner).toHaveCSS("animation-name", "spin");
    const report = await motion(page);
    expect(report.reduce).toBe(false);
    expect(report.running).toBeGreaterThan(0);
    expect(report.offenders.length).toBeGreaterThan(0);
  });
});
