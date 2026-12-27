import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE } from "./support/auth";
import { control, FORMS, type Form } from "./support/field-text";
import { GALLERY } from "./support/gallery";
import {
  expectBox,
  expectedBox,
  fact,
  measure,
  openContext,
  openForm,
  requireCoarse,
} from "./support/nut-256-qa";

// NUT-256 / DEF-046, QA static cells PH-1, PH-3 to PH-5, PH-8, BW-1 to BW-4, DK-1, DK-3, DK-4 and the
// checks UB-1, UB-2 and A11Y-1 (trace: NUT-115 Q29-AC-11 and Q29-AC-12 as extended). W = 1023.

test.use({ storageState: GUEST_STATE });

type Cell = readonly [id: string, width: number, height: number, touch: boolean];

const CELLS: readonly Cell[] = [
  ["PH-1", 390, 844, true],
  ["PH-3", 844, 390, true],
  ["PH-4", 932, 430, true],
  ["PH-5", 667, 375, true],
  ["PH-9 iPhone Pro Max", 956, 440, true],
  ["PH-8 h499", 844, 499, true],
  ["PH-8 h500", 844, 500, true],
  ["PH-8 h501", 844, 501, true],
  ["PH-8 h768", 844, 768, true],
  ["AC-11 960x430", 960, 430, true],
  ["AC-11 1023x450", 1023, 450, true],
  ["BW-1 h450", 1023, 450, true],
  ["BW-1 h500", 1023, 500, true],
  ["BW-2 h450", 1024, 450, true],
  ["BW-2 h500", 1024, 500, true],
  ["BW-2 h400", 1024, 400, true],
  ["BW-3 w1023", 1023, 501, true],
  ["BW-3 w1024", 1024, 501, true],
  ["BW-4 w767", 767, 450, true],
  ["BW-4 w768", 768, 450, true],
  ["TB static", 1280, 450, true],
  ["DK-1", 1280, 800, false],
  ["DK-1b", 1440, 900, false],
  ["DK-2b", 900, 500, false],
  ["DK-2c", 1280, 400, false],
  ["DK-3 w767", 767, 800, false],
  ["DK-3 w768", 768, 800, false],
  ["DK-4", 360, 800, false],
];

/** Default state, then invalid state after an empty submit (UB-1). */
async function checkForm(page: Page, form: Form, cell: Cell, engine: string): Promise<void> {
  const [id, width, height, touch] = cell;
  const expected = expectedBox(width, height, touch);
  const where = `${id} ${form.path} (${String(width)}x${String(height)}${touch ? " touch" : ""})`;
  for (const label of form.labels) {
    const facts = await measure(page, label);
    fact(engine, where, label, facts);
    expectBox(facts, expected, `${where} ${label}`);
  }
  await page.getByRole("button", { name: form.submit }).click();
  for (const label of form.labels) {
    await expect(control(page, label)).toHaveAttribute("aria-invalid", "true");
    const facts = await measure(page, label);
    fact(engine, `${where} invalid`, label, facts);
    expect.soft(facts.size, `invalid size ${where} ${label}`).toBe(expected.size);
    expect.soft(facts.clipped, `invalid clipped ${where} ${label}`).toBe(false);
    // At 14 px an invalid box may be 1 px taller (NUT-115 AC-6 baseline); at 16 px it may not.
    const extra = expected.size === "14px" ? 1 : 0;
    expect
      .soft(facts.height, `invalid box ${where} ${label}`)
      .toBeGreaterThanOrEqual(expected.height);
    expect
      .soft(facts.height, `invalid box ${where} ${label}`)
      .toBeLessThanOrEqual(expected.height + extra);
  }
}

for (const cell of CELLS) {
  const [id, width, height, touch] = cell;
  test(`NUT-256 ${id} ${String(width)}x${String(height)}${touch ? " touch" : " mouse"}: default and invalid fields on both forms (Q29-AC-11/12, UB-1)`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await openContext(browser, baseURL, browserName, { width, height, touch });
    try {
      const page = await context.newPage();
      for (const form of FORMS) {
        await openForm(page, form);
        // A fine pointer would give the right size for the wrong reason in these cells.
        if (touch && width >= 768 && height <= 500) await requireCoarse(page, browserName);
        await checkForm(page, form, cell, browserName);
      }
    } finally {
      await context.close();
    }
  });
}

// ---- UB-1 gallery and UB-2 everything else on the page ----------------------------------------

const VIEWS = [
  { id: "TB-1 1280x450", width: 1280, height: 450, size: "14px" },
  { id: "PH-3 844x390", width: 844, height: 390, size: "16px" },
] as const;

for (const view of VIEWS) {
  test(`NUT-256 UB-1 ${view.id}: gallery default, invalid and disabled boxes are 40 px`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await openContext(browser, baseURL, browserName, { ...view, touch: true });
    try {
      const page = await context.newPage();
      await page.goto(GALLERY);
      await waitForAppReady(page);
      await requireCoarse(page, browserName);
      for (const state of ["default", "invalid", "disabled"]) {
        const facts = await page.locator(`#gallery-${state}`).evaluate((element) => ({
          size: getComputedStyle(element).fontSize,
          height: element.getBoundingClientRect().height,
          clipped: element.scrollHeight > element.clientHeight,
        }));
        console.log(
          `FACT|${browserName}|${view.id} gallery|${state}|${facts.size}|${String(facts.height)}`,
        );
        const extra = state === "invalid" && view.size === "14px" ? 1 : 0;
        expect.soft(facts.size, `${state} size`).toBe(view.size);
        expect.soft(facts.height, `${state} box`).toBeGreaterThanOrEqual(40);
        expect.soft(facts.height, `${state} box`).toBeLessThanOrEqual(40 + extra);
        expect.soft(facts.clipped, `${state} clipped`).toBe(false);
      }
    } finally {
      await context.close();
    }
  });
}

/** Sizes of everything that is not field text, plus the placeholder and a revealed password. */
async function surroundings(page: Page, form: Form) {
  await page.getByRole("button", { name: form.submit }).click();
  await expect(control(page, form.labels[0] ?? "")).toHaveAttribute("aria-invalid", "true");
  const sizes = await page.evaluate(() => {
    const read = (query: string) => [
      ...new Set([...document.querySelectorAll(query)].map((e) => getComputedStyle(e).fontSize)),
    ];
    const first = document.querySelector("form input");
    first?.setAttribute("placeholder", "Placeholder text");
    return {
      labels: read("form label"),
      hints: read('[data-slot="field-description"]'),
      errors: read('[data-slot="field-error"]'),
      placeholder: first === null ? "" : getComputedStyle(first, "::placeholder").fontSize,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  await page.getByRole("button", { name: form.password.show }).click();
  const shown = await measure(page, form.password.label);
  return { ...sizes, shownPassword: shown.size };
}

for (const form of FORMS) {
  test(`NUT-256 UB-2 ${form.path}: labels, hints, errors, placeholder, shown password unchanged at 1280x450 and 800`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await openContext(browser, baseURL, browserName, {
      width: 1280,
      height: 800,
      touch: true,
    });
    try {
      const page = await context.newPage();
      await openForm(page, form);
      await requireCoarse(page, browserName);
      const tall = await surroundings(page, form);
      await page.setViewportSize({ width: 1280, height: 450 });
      await openForm(page, form);
      const short = await surroundings(page, form);
      console.log(
        `UB2|${browserName}|${form.path}|${JSON.stringify(tall)}|${JSON.stringify(short)}`,
      );
      expect.soft(short.labels).toEqual(["14px"]);
      expect.soft(short.errors).toEqual(["12px"]);
      expect.soft(short.placeholder).toBe("14px");
      expect.soft(short.shownPassword).toBe("14px");
      expect.soft(short.overflow).toBe(false);
      expect.soft(short).toEqual(tall);
    } finally {
      await context.close();
    }
  });
}

// ---- A11Y-1 ------------------------------------------------------------------------------------

for (const [width, height] of [
  [1280, 450],
  [390, 400],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test(`NUT-256 A11Y-1 axe /login ${String(width)}x${String(height)} touch ${scheme}`, async ({
      browser,
      baseURL,
      browserName,
    }) => {
      const context = await openContext(browser, baseURL, browserName, {
        width,
        height,
        touch: true,
      });
      try {
        const page = await context.newPage();
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto("/login");
        await waitForAppReady(page);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const blocking = violations.filter((v) =>
          ["serious", "critical", "moderate"].includes(v.impact ?? ""),
        );
        expect(blocking.map((v) => v.id)).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}
