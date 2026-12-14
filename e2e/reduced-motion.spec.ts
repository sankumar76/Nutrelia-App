import { expect, test } from "@playwright/test";
import { DIARY_PATH, ROUTES } from "./routes";
import { waitForAppReady } from "./support/app-ready";
import { readMotion } from "./support/motion";
import { contextOptionsFor, openRoute, titleFor } from "./support/registry";
import { SCAN_WIDTHS, WIDTHS } from "./support/viewports";

// NUT-16 AC-5 (NFR-05, UX section 8): with `prefers-reduced-motion: reduce` no animation, transition
// or shimmer runs on any registry row, and smooth scrolling is off. Components must not wait for
// `animationend` or `transitionend`.

for (const route of ROUTES) {
  test.describe(`AC-5 reduced motion: ${route.name}`, () => {
    test.use({ ...contextOptionsFor(route), reducedMotion: "reduce" });

    for (const size of SCAN_WIDTHS) {
      test(titleFor(route, size, " computes no animation and no transition"), async ({ page }) => {
        await openRoute(page, route, size);
        const report = await readMotion(page);
        expect(report.reduceMatches, "the browser reports reduce").toBe(true);
        expect(report.offenders, "elements that would animate or transition").toEqual([]);
        expect(report.scrollBehavior).toBe("auto");
        expect(report.running, "running animations").toBe(0);
      });
    }
  });
}

/** The window property that counts transitions and animations started in the menu test. */
const STARTED_COUNTER_KEY = "__nutTransitions";

test.describe("AC-5 the reader can see motion (negative) and components stay still", () => {
  test.use({ viewport: WIDTHS.site1440 });

  test("the same reader finds transitions with no preference and none with reduce", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(DIARY_PATH);
    await waitForAppReady(page);
    const free = await readMotion(page);
    expect(free.reduceMatches).toBe(false);
    expect(
      free.offenders.length,
      "motion exists when the user has not asked for less",
    ).toBeGreaterThan(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    const calm = await readMotion(page);
    expect(calm.reduceMatches).toBe(true);
    expect(calm.offenders).toEqual([]);
  });

  test("a spinner is a static icon under reduce and spins otherwise", async ({ page }) => {
    // The submit-button spinner of the forms uses the same `animate-spin` utility (the class the
    // stylesheet already holds for the toast loader); the form states join when those screens land.
    await page.goto(DIARY_PATH);
    await waitForAppReady(page);
    const spinnerAnimation = (): Promise<string> =>
      page.evaluate(() => {
        const spinner = document.createElement("span");
        spinner.className = "animate-spin";
        document.body.append(spinner);
        const name = getComputedStyle(spinner).animationName;
        spinner.remove();
        return name;
      });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await spinnerAnimation(), "the sensitivity check: it does spin").toBe("spin");
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await spinnerAnimation()).toBe("none");
  });

  test("collapsing the menu starts no transition and no animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(DIARY_PATH);
    await waitForAppReady(page);
    await page.evaluate((key) => {
      Reflect.set(window, key, 0);
      for (const type of ["transitionrun", "animationstart"]) {
        document.addEventListener(
          type,
          () => Reflect.set(window, key, Number(Reflect.get(window, key)) + 1),
          true,
        );
      }
    }, STARTED_COUNTER_KEY);
    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect(page.getByRole("button", { name: "Expand menu" })).toBeVisible();
    const started = await page.evaluate(
      (key) => Number(Reflect.get(window, key)),
      STARTED_COUNTER_KEY,
    );
    expect(started, "transitions or animations started").toBe(0);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});
