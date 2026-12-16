import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE } from "./support/auth";
import {
  BREAKPOINT,
  control,
  expectFacts,
  factsOf,
  FORMS,
  login,
  PHONE,
  SITE,
  type Expectation,
} from "./support/field-text";

// NUT-115 AC-11 and AC-12 (assumption A-PO-115, pending Santhosh, C80): the text size and the box
// on touch screens at most 500 px high (a phone in landscape), and on tablets and desktops. The
// per-width checks (AC-1 to AC-7) are in nut-115-field-text.spec.ts. Cases that need a coarse
// pointer are skipped, with the reason, in an engine that cannot emulate one: never a pass.

test.use({ storageState: GUEST_STATE });

// ---- AC-11, AC-12 (assumption A-PO-115): touch contexts, tablets and desktops ---------------

interface Situation {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly touch: boolean;
  readonly expected: Expectation;
  /** The box height the width rule gives (40 px from 768 px, 44 px below). */
  readonly box: number;
}

const SITUATIONS: readonly Situation[] = [
  // AC-11: the new condition (width 768 or more, touch, at most 500 px high) and the width rule.
  { name: "844 x 390 touch", width: 844, height: 390, touch: true, expected: PHONE, box: 40 },
  { name: "932 x 430 touch", width: 932, height: 430, touch: true, expected: PHONE, box: 40 },
  { name: "667 x 375 touch", width: 667, height: 375, touch: true, expected: PHONE, box: 44 },
  // AC-12: tablets and desktops keep 14 px.
  { name: "1024 x 768 touch", width: 1024, height: 768, touch: true, expected: SITE, box: 40 },
  { name: "768 x 1024 mouse", width: 768, height: 1024, touch: false, expected: SITE, box: 40 },
  { name: "1280 x 800 mouse", width: 1280, height: 800, touch: false, expected: SITE, box: 40 },
  { name: "1280 x 400 mouse", width: 1280, height: 400, touch: false, expected: SITE, box: 40 },
  { name: "900 x 500 mouse", width: 900, height: 500, touch: false, expected: SITE, box: 40 },
];

/**
 * A fresh context for one situation. Touch means `isMobile` (it is what makes `(pointer: coarse)`
 * match in Chromium) plus `hasTouch`; Playwright's Firefox cannot emulate `isMobile`.
 */
async function contextFor(
  browser: Browser,
  baseURL: string | undefined,
  browserName: string,
  situation: Pick<Situation, "width" | "height" | "touch">,
): Promise<BrowserContext> {
  return browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    storageState: GUEST_STATE,
    viewport: { width: situation.width, height: situation.height },
    ...(situation.touch ? { hasTouch: true, isMobile: browserName !== "firefox" } : {}),
  });
}

/**
 * The emulation guard: a touch case is only evidence if the page really sees the pointer the
 * situation names. When it does not, the caller skips (a stated engine limit, never a pass).
 */
async function pointerIsAsExpected(page: Page, situation: Situation): Promise<boolean> {
  const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  return coarse === situation.touch;
}

for (const situation of SITUATIONS) {
  test(`AC-11/AC-12 (A-PO-115): ${situation.name}: ${situation.expected.size} text in a ${String(situation.box)} px box on /register and /login`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await contextFor(browser, baseURL, browserName, situation);
    try {
      const page = await context.newPage();
      for (const form of FORMS) {
        await page.goto(form.path);
        await waitForAppReady(page);
        // 667 x 375 and the AC-12 cases hold by width or by a tall window whatever the pointer;
        // only the two short touch contexts of AC-11 need the coarse pointer to mean anything.
        const needsPointer = situation.width >= BREAKPOINT && situation.expected === PHONE;
        test.skip(
          needsPointer && !(await pointerIsAsExpected(page, situation)),
          `engine-limit: ${situation.name} needs a coarse pointer and this engine reports a fine one, so the case is not evidence here`,
        );
        for (const label of form.labels) {
          const field = control(page, label);
          await expectFacts(
            field,
            { ...situation.expected, height: situation.box },
            `${form.path} ${label} (${situation.name})`,
          );
          await field.focus();
          await expectFacts(
            field,
            { ...situation.expected, height: situation.box },
            `${form.path} ${label} focused (${situation.name})`,
          );
        }
        // Errors: an invalid field has a 2 px border, which must not grow the box either.
        await page.getByRole("button", { name: form.submit }).click();
        for (const label of form.labels) {
          await expect(control(page, label)).toHaveAttribute("aria-invalid", "true");
          const facts = await factsOf(control(page, label));
          expect(facts.size, `${label} invalid (${situation.name})`).toBe(situation.expected.size);
          expect(facts.clipped, `${label} invalid clipped (${situation.name})`).toBe(false);
          if (situation.expected === PHONE) {
            expect(facts.height, `${label} invalid height (${situation.name})`).toBe(situation.box);
          }
        }
      }
    } finally {
      await context.close();
    }
  });
}

test("AC-11 (A-PO-115): the height condition switches between 500 and 501 px on a touch screen", async ({
  browser,
  baseURL,
  browserName,
}) => {
  const context = await contextFor(browser, baseURL, browserName, {
    width: 844,
    height: 500,
    touch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("/login");
    await waitForAppReady(page);
    const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    test.skip(
      !coarse,
      "engine-limit: this engine reports a fine pointer, so the height boundary is not testable here",
    );
    const field = control(page, login.fields.identifier.label);
    for (const [height, size] of [
      [499, "16px"],
      [500, "16px"],
      [501, "14px"],
      [390, "16px"],
      [768, "14px"],
    ] as const) {
      await page.setViewportSize({ width: 844, height });
      expect((await factsOf(field)).size, `844 x ${String(height)} touch`).toBe(size);
    }
    // Below 768 px wide the width rule keeps 16 px whatever the height.
    await page.setViewportSize({ width: 767, height: 900 });
    expect((await factsOf(field)).size).toBe("16px");
  } finally {
    await context.close();
  }
});
