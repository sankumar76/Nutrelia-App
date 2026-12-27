import { expect, test, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE } from "./support/auth";
import { GALLERY } from "./support/gallery";
import { contextOptionsFor, openRoute } from "./support/registry";
import { ROUTES } from "./routes";

// NUT-115 QA additions (black box, QA's own numbers from UX 4.1, 4.6, 4.6.1): gaps the developer
// spec leaves. It never mentions `aria-required` or the all-required line (NUT-107/108).
//   1. Every typed-text control on every registry route, not only Register and Log in (AC-1, AC-2;
//      R-3: a later form that forgets the shared component is reported by adding a registry row).
//      The selector is a deny-list of non-text input types, so a new input type is counted, not
//      skipped.
//   2. The gallery inputs (default, invalid, disabled) in landscape touch, with their box heights
//      (AC-11, AC-6) and the other text staying its size (AC-5).
//   3. The emulation guard per engine (AC-11 evidence label): an engine that cannot produce a coarse
//      pointer reports "skipped", never "passed".
// AC-8 (real iPhone) is a human check and is never claimed from here.

const PHONE = { size: "16px", box: 44 } as const;
const SITE = { size: "14px", box: 40 } as const;

/** Inputs that take typed or picked text, plus textarea, select and the combobox role. */
const TYPED_TEXT_CONTROLS = [
  "main input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button])",
  ":not([type=submit]):not([type=reset]):not([type=image]):not([type=range]):not([type=color])",
  ":not([type=file]), main textarea, main select, main [role=combobox]",
].join("");

interface Measured {
  readonly size: string;
  readonly height: number;
  readonly clipped: boolean;
  readonly where: string;
}

async function measureFields(page: Page, selector: string): Promise<Measured[]> {
  return page.evaluate((query) => {
    return [...document.querySelectorAll(query)].map((element) => ({
      size: getComputedStyle(element).fontSize,
      height: element.getBoundingClientRect().height,
      clipped: element.scrollHeight > element.clientHeight,
      where: `${element.tagName.toLowerCase()}[type=${element.getAttribute("type") ?? ""}]#${element.id}`,
    }));
  }, selector);
}

// ---- 1. Every registry route -----------------------------------------------------------------

for (const route of ROUTES) {
  test.describe(`registry: ${route.name}`, () => {
    test.use(contextOptionsFor(route));

    test("AC-1, AC-2: every typed-text control is 16 px at 360 and 14 px at 1280", async ({
      page,
    }) => {
      for (const [width, expected] of [
        [360, PHONE],
        [767, PHONE],
        [768, SITE],
        [1280, SITE],
      ] as const) {
        await openRoute(page, route, { width, height: 900 });
        const fields = await measureFields(page, TYPED_TEXT_CONTROLS);
        // A page with a form must show at least its required fields, or the selector is wrong and
        // the check would pass on nothing.
        expect(fields.length, `controls on ${route.name} @${String(width)}`).toBeGreaterThanOrEqual(
          route.requiredFields?.length ?? 0,
        );
        for (const field of fields) {
          expect(field.size, `${field.where} @${String(width)}`).toBe(expected.size);
          expect(field.clipped, `clipped ${field.where} @${String(width)}`).toBe(false);
          // The box follows the width rule; an invalid field (2 px border) may be 1 px taller at
          // 14 px, the same as before this story (21 + 16 + 4 = 41), never more.
          expect(field.height, `height ${field.where} @${String(width)}`).toBeGreaterThanOrEqual(
            expected.box,
          );
          expect(field.height, `height ${field.where} @${String(width)}`).toBeLessThanOrEqual(
            expected.box + (expected === SITE ? 1 : 0),
          );
        }
      }
    });
  });
}

// ---- 2. The gallery in landscape touch --------------------------------------------------------

const GALLERY_FIELDS = [
  { id: "gallery-default", state: "default" },
  { id: "gallery-invalid", state: "invalid" },
  { id: "gallery-disabled", state: "disabled" },
] as const;

test("AC-11, AC-6, AC-5 (A-PO-115): gallery inputs in landscape touch are 16 px in a 40 px box, labels and hints keep their size", async ({
  browser,
  baseURL,
  browserName,
}) => {
  const context = await browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    storageState: GUEST_STATE,
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: browserName !== "firefox",
  });
  try {
    const page = await context.newPage();
    await page.goto(GALLERY);
    await waitForAppReady(page);
    const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
    test.info().annotations.push({
      type: "emulation",
      description: `${browserName}: (pointer: coarse) is ${String(coarse)} at 844 x 390`,
    });
    // Not evidence without a coarse pointer: reported as skipped, never as passed.
    test.skip(
      !coarse,
      `${browserName} cannot emulate a coarse pointer here (A-PO-115 evidence gap)`,
    );
    for (const { id, state } of GALLERY_FIELDS) {
      const field = page.locator(`#${id}`);
      const facts = await field.evaluate((element) => ({
        size: getComputedStyle(element).fontSize,
        line: getComputedStyle(element).lineHeight,
        height: element.getBoundingClientRect().height,
        clipped: element.scrollHeight > element.clientHeight,
      }));
      expect(facts.size, `${state} size`).toBe("16px");
      expect(facts.line, `${state} line height`).toBe("24px");
      expect(facts.height, `${state} box`).toBe(40);
      expect(facts.clipped, `${state} clipped`).toBe(false);
    }
    // The text around the field does not grow (AC-5, AC11-05).
    const around = await page.evaluate(() => {
      const size = (query: string) =>
        [...document.querySelectorAll(query)].map((element) => getComputedStyle(element).fontSize);
      return {
        labels: size(
          'label[for="gallery-default"], label[for="gallery-invalid"], label[for="gallery-disabled"]',
        ),
        hints: size('[data-slot="field-description"]'),
        errors: size('[data-slot="field-error"]'),
      };
    });
    expect(around.labels.length, "labels found").toBe(3);
    expect(new Set(around.labels)).toEqual(new Set(["14px"]));
    expect(around.hints.length, "hints found").toBeGreaterThan(0);
    expect(new Set(around.hints)).toEqual(new Set(["12px"]));
    expect(around.errors.length, "errors found").toBeGreaterThan(0);
    expect(new Set(around.errors)).toEqual(new Set(["12px"]));
  } finally {
    await context.close();
  }
});

test("AC-6: gallery input boxes by width, default 44/40 px and invalid at most 1 px more at 14 px", async ({
  page,
}) => {
  for (const [width, expected] of [
    [360, PHONE],
    [767, PHONE],
    [768, SITE],
    [1280, SITE],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(GALLERY);
    await waitForAppReady(page);
    for (const { id, state } of GALLERY_FIELDS) {
      const facts = await page.locator(`#${id}`).evaluate((element) => ({
        size: getComputedStyle(element).fontSize,
        height: element.getBoundingClientRect().height,
      }));
      expect(facts.size, `${state} @${String(width)}`).toBe(expected.size);
      const extra = state === "invalid" && expected === SITE ? 1 : 0;
      expect(facts.height, `${state} box @${String(width)}`).toBeGreaterThanOrEqual(expected.box);
      expect(facts.height, `${state} box @${String(width)}`).toBeLessThanOrEqual(
        expected.box + extra,
      );
    }
  }
});

// ---- 3. Emulation guard per engine ------------------------------------------------------------

test("AC-11 evidence: this engine can show a coarse pointer at 844 x 390 (Chromium must)", async ({
  browser,
  baseURL,
  browserName,
}) => {
  const context = await browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    storageState: GUEST_STATE,
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: browserName !== "firefox",
  });
  try {
    const page = await context.newPage();
    await page.goto("/login");
    await waitForAppReady(page);
    const media = await page.evaluate(() => ({
      coarse: matchMedia("(pointer: coarse)").matches,
      short: matchMedia("(pointer: coarse) and (max-height: 500px) and (max-width: 1023px)")
        .matches,
      size: getComputedStyle(document.querySelector("input") ?? document.body).fontSize,
    }));
    test.info().annotations.push({
      type: "emulation",
      description: `${browserName}: coarse=${String(media.coarse)}, short-touch=${String(media.short)}, first input ${media.size}`,
    });
    if (browserName === "chromium") {
      expect(media.coarse, "Chromium isMobile gives a coarse pointer").toBe(true);
      expect(media.short).toBe(true);
      expect(media.size).toBe("16px");
    } else {
      test.skip(!media.coarse, `${browserName}: no coarse pointer, AC-11 landscape not emulable`);
      expect(media.short).toBe(true);
      expect(media.size).toBe("16px");
    }
  } finally {
    await context.close();
  }
});
