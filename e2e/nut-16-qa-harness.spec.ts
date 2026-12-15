import { expect, test, type Page } from "@playwright/test";
import { expectNoBlockingViolations } from "./support/axe";
import { armFocusRecorder, expectKeyboardStructure, linksAreTabbable } from "./support/keyboard";
import { readMotion } from "./support/motion";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { openRoute } from "./support/registry";
import { expectSchemeApplied } from "./support/theme";
import { GUEST, injectCss, openScreen, QA_SCREENS } from "./support/nut-16-qa";
import { WIDTHS } from "./support/viewports";

// "Test the tests" (docs/07-qa/NUT-16-test-cases.md section 1, mutation set M1 to M7, AC1-02, AC1-03,
// AC3-02, EXP-1). Each case breaks the REAL page in the browser, one defect at a time, then runs the
// DEVELOPER'S helper on it: the helper must report the defect. A helper that stays quiet is a defect
// of type test. Nothing here changes the app or the helpers: the mutation lives only in the open page.

const screen = (path: string) => {
  const found = QA_SCREENS.find((s) => s.path === path);
  if (found === undefined) throw new Error(path);
  return found;
};

test.describe("M1 to M6: a real defect injected into the real page is caught by the developer's helper", () => {
  test.use({ storageState: GUEST });

  test("M1 a 2000 px wide element on Register is reported at 360 and 1440 px (AC1-03)", async ({
    page,
  }) => {
    for (const size of [WIDTHS.phone360, WIDTHS.site1440]) {
      await openScreen(page, screen("/register"), size.width);
      await page.evaluate(() => {
        const wide = document.createElement("div");
        wide.style.cssText = "width:2000px;height:8px;background:#888";
        document.querySelector("main")?.append(wide);
      });
      expect(overflowProblem(await measureOverflow(page)), `at ${String(size.width)}`).toMatch(
        /exceeds clientWidth/u,
      );
    }
  });

  test("M1b the same element hidden behind overflow-x: hidden on html is still reported", async ({
    page,
  }) => {
    await openScreen(page, screen("/register"), 360);
    await page.evaluate(() => {
      document.documentElement.style.overflowX = "hidden";
      const wide = document.createElement("div");
      wide.style.cssText = "width:2000px;height:8px";
      document.querySelector("main")?.append(wide);
    });
    expect(overflowProblem(await measureOverflow(page))).toContain("hides sideways overflow");
  });

  test("M2 the show/hide password button without a name is reported as button-name (critical)", async ({
    page,
  }) => {
    await openScreen(page, screen("/register"), 360);
    await page.getByRole("button", { name: "Show password" }).evaluate((button) => {
      button.removeAttribute("aria-label");
      button.removeAttribute("title");
      button.replaceChildren(...[...button.querySelectorAll("svg")]);
    });
    await expect(expectNoBlockingViolations(page, "M2")).rejects.toThrow(
      /button-name \(critical\)/u,
    );
  });

  test.describe("M3 a text colour that fails contrast in dark only", () => {
    test.use({ colorScheme: "dark" });
    test("the Register error summary in dark with a dim text colour is reported as color-contrast", async ({
      page,
    }) => {
      await openScreen(page, screen("/register"), 360);
      await page.getByRole("button", { name: "Create account", exact: true }).click();
      const alert = page.locator('[data-slot="alert"][role="alert"]');
      await alert.waitFor();
      await expectSchemeApplied(page, "dark");
      await injectCss(
        page,
        '[data-slot="alert"][role="alert"], [data-slot="alert"][role="alert"] * { color: #3b2a2a !important; }',
      );
      await expect(expectNoBlockingViolations(page, "M3")).rejects.toThrow(
        /color-contrast \(serious\)/u,
      );
    });
  });

  test("M4 a page without its skip link is reported", async ({ page }) => {
    await openRoute(page, { name: "Register", path: "/register", auth: false }, WIDTHS.site1440);
    await page.getByRole("link", { name: "Skip to main content" }).evaluate((a) => {
      a.remove();
    });
    const linksTabbable = await linksAreTabbable(page);
    const plan = await armFocusRecorder(page, linksTabbable);
    expect(() => {
      expectKeyboardStructure(plan, undefined, linksTabbable);
    }).toThrow(/skip link/u);
  });

  test("M5 tabindex=3 on one input is reported", async ({ page }) => {
    await openRoute(page, { name: "Register", path: "/register", auth: false }, WIDTHS.site1440);
    await page.getByLabel("User ID", { exact: true }).evaluate((input) => {
      input.setAttribute("tabindex", "3");
    });
    const linksTabbable = await linksAreTabbable(page);
    const plan = await armFocusRecorder(page, linksTabbable);
    expect(() => {
      expectKeyboardStructure(plan, undefined, linksTabbable);
    }).toThrow(/positive tabindex/u);
  });

  test.describe("M6 a 300 ms transition that ignores reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("is listed by the reduced-motion reader on the Register button", async ({ page }) => {
      await openRoute(page, { name: "Register", path: "/register", auth: false }, WIDTHS.site1440);
      expect((await readMotion(page)).offenders).toEqual([]);
      await injectCss(page, "button { transition: background-color 300ms ease !important; }");
      const report = await readMotion(page);
      expect(report.offenders.length).toBeGreaterThan(0);
      expect(report.offenders.join("\n")).toMatch(/transition: 0\.3s/u);
    });
  });
});

test.describe("M7 and the vacuity guards (AC1-02): a wrong row is never scanned as a page", () => {
  test.use({ storageState: GUEST });

  test("M7 a typo in a registry path fails with the row name and both statuses", async ({
    page,
  }) => {
    await expect(
      openRoute(page, { name: "Regster typo", path: "/regsiter", auth: false }),
    ).rejects.toThrow(/Regster typo \(\/regsiter\): expected HTTP 200, got 404/u);
  });

  test("a signed-in row opened with a dead session (guest context) fails, it is not scanned as Log in", async ({
    page,
  }) => {
    await expect(
      openRoute(page, { name: "Dead session", path: "/more", auth: true }),
    ).rejects.toThrow(/Dead session \(\/more\): ended on \/login, expected \/more/u);
  });

  test("a row that expects 404 fails on a page that answers 200 (a 404 expectation cannot hide a real page)", async ({
    page,
  }) => {
    await expect(
      openRoute(page, { name: "Fake 404", path: "/register", auth: false, status: 404 }),
    ).rejects.toThrow(/expected HTTP 404, got 200/u);
  });

  test("a scan labelled dark that ran in light is refused", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openRoute(page, { name: "Register", path: "/register", auth: false });
    await expect(expectSchemeApplied(page, "dark")).rejects.toThrow();
  });
});

test.describe("AC3-02 the severity filter works in both directions on a real page", () => {
  test.use({ storageState: GUEST });
  test("a moderate-only defect (a second h1 on Log in) does not fail the helper; a serious one does", async ({
    page,
  }: {
    page: Page;
  }) => {
    await openScreen(page, screen("/login"), 360);
    await page.evaluate(() => {
      document
        .querySelector("main")
        ?.prepend(Object.assign(document.createElement("div"), { innerHTML: "<p>x</p>" }));
    });
    await expect(expectNoBlockingViolations(page, "clean change")).resolves.toBeDefined();
    await page.evaluate(() => {
      const b = document.createElement("button");
      b.id = "qa-unnamed";
      document.querySelector("main")?.append(b);
    });
    await expect(expectNoBlockingViolations(page, "serious change")).rejects.toThrow(
      /button-name/u,
    );
  });
});
