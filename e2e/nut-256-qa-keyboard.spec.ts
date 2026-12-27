import { devices, expect, test, type Page } from "@playwright/test";
import { GUEST_STATE } from "./support/auth";
import { control, FORMS, type Form } from "./support/field-text";
import {
  expectBox,
  expectedBox,
  fact,
  measure,
  openContext,
  openForm,
  requireCoarse,
} from "./support/nut-256-qa";

// NUT-256 / DEF-046, QA cases TB-1 to TB-6, PH-2, PH-6, PH-7, DK-2, KS-1 and KS-2 (trace:
// NUT-115 Q29-AC-11 and Q29-AC-12 as extended). The keyboard is emulated by a height-only resize of a
// focused field; a real Android keyboard is the carried device item (C69 step 8), not covered here.

test.use({ storageState: GUEST_STATE });

interface Sequence {
  readonly id: string;
  readonly width: number;
  readonly heights: readonly number[];
  readonly touch: boolean;
}

/** A named Playwright device, so width and height come from the installed table. */
function device(id: string, name: string, keyboard: readonly number[]): Sequence {
  const view = devices[name]?.viewport;
  if (view === undefined) throw new Error(`Playwright has no device ${name}`);
  return {
    id: `${id} ${name}`,
    width: view.width,
    heights: [view.height, ...keyboard, view.height],
    touch: true,
  };
}

const touch = (id: string, width: number, heights: readonly number[]): Sequence => ({
  id,
  width,
  heights,
  touch: true,
});

const SEQUENCES: readonly Sequence[] = [
  touch("TB-1 1280x800", 1280, [800, 700, 600, 501, 500, 450, 300, 800]),
  touch("TB-2 1024x768", 1024, [768, 600, 450, 400, 768]),
  touch("TB-3 1180x820", 1180, [820, 450, 820]),
  touch("TB-3 1366x1024", 1366, [1024, 450, 1024]),
  touch("TB-4 800x1280", 800, [1280, 700, 600, 501, 1280]),
  touch("TB-4 768x1024", 768, [1024, 700, 600, 501, 1024]),
  device("TB-5", "Galaxy Tab S4 landscape", [450, 400]),
  device("TB-5", "iPad Pro 11 landscape", [450, 400]),
  device("TB-5", "iPad (gen 7) landscape", [450, 400]),
  device("TB-5", "Galaxy Tab S4", [450, 400]),
  // Gray zone, ruled 16 px by UX 4.6.1 v0.9.15 (W = 1023).
  touch("TB-6 960x600", 960, [600, 501, 500, 300, 600]),
  touch("TB-6 998x448", 998, [448, 300, 448]),
  touch("TB-6 933x600", 933, [600, 500, 600]),
  touch("TB-6 1023x600", 1023, [600, 500, 600]),
  touch("PH-2 390x844", 390, [844, 400, 844]),
  touch("PH-6 844x390", 844, [390, 200, 390]),
  touch("PH-7 932x430", 932, [430, 300, 430]),
  { id: "DK-2 1280x800 mouse", width: 1280, heights: [800, 450, 300, 800], touch: false },
];

/** Characters typed one per step: the value must be exactly what was typed (KS-1). */
async function runSequence(
  page: Page,
  form: Form,
  sequence: Sequence,
  engine: string,
): Promise<void> {
  const label = form.labels[0] ?? "";
  const field = control(page, label);
  await field.focus();
  await page.keyboard.type("abc");
  let typed = "abc";
  const tops = new Map<string, number>();
  for (const [index, height] of sequence.heights.entries()) {
    await page.setViewportSize({ width: sequence.width, height });
    await page.keyboard.type(String(index));
    typed += String(index);
    const cell = `${sequence.id} ${form.path} step ${String(index)} (${String(sequence.width)}x${String(height)})`;
    const expected = expectedBox(sequence.width, height, sequence.touch);
    for (const name of form.labels) {
      const facts = await measure(page, name);
      fact(engine, cell, name, facts);
      expectBox(facts, expected, `${cell} ${name}`);
      const top = tops.get(name) ?? facts.top;
      tops.set(name, top);
      expect.soft(facts.top, `field top ${cell} ${name}`).toBe(top);
    }
    await expect.soft(field, `focus kept ${cell}`).toBeFocused();
    await expect.soft(field, `value kept ${cell}`).toHaveValue(typed);
  }
}

for (const sequence of SEQUENCES) {
  for (const form of FORMS) {
    test(`NUT-256 ${sequence.id} ${form.path}: keyboard sequence keeps size, box, focus and value (Q29-AC-11/12, KS-1)`, async ({
      browser,
      baseURL,
      browserName,
    }) => {
      const context = await openContext(browser, baseURL, browserName, {
        width: sequence.width,
        height: sequence.heights[0] ?? 0,
        touch: sequence.touch,
      });
      try {
        const page = await context.newPage();
        await openForm(page, form);
        if (sequence.touch) await requireCoarse(page, browserName);
        await runSequence(page, form, sequence, browserName);
      } finally {
        await context.close();
      }
    });
  }
}

// ---- KS-2: no transient flip while the window is resized quickly ------------------------------

const SAMPLED: readonly (Sequence & { readonly size: string })[] = [
  { ...touch("KS-2 TB-1", 1280, [800, 450, 800, 500, 300, 501, 800]), size: "14px" },
  { ...touch("KS-2 TB-2", 1024, [768, 400, 768, 500, 450, 768]), size: "14px" },
  { id: "KS-2 DK-2", width: 1280, heights: [800, 450, 300, 800], touch: false, size: "14px" },
  { ...touch("KS-2 PH-2", 390, [844, 400, 844, 500, 844]), size: "16px" },
];

for (const sequence of SAMPLED) {
  test(`NUT-256 ${sequence.id}: every animation frame reads ${sequence.size} during quick resizes`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await openContext(browser, baseURL, browserName, {
      width: sequence.width,
      height: sequence.heights[0] ?? 0,
      touch: sequence.touch,
    });
    try {
      const page = await context.newPage();
      const form = FORMS[1];
      if (form === undefined) throw new Error("no login form");
      await openForm(page, form);
      if (sequence.touch) await requireCoarse(page, browserName);
      await control(page, form.labels[0] ?? "").focus();
      await page.evaluate(() => {
        const seen: string[] = [];
        Reflect.set(window, "__sizes", seen);
        const sample = () => {
          const active = document.activeElement;
          seen.push(active === null ? "none" : getComputedStyle(active).fontSize);
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      for (const height of sequence.heights) {
        await page.setViewportSize({ width: sequence.width, height });
        await page.evaluate(
          () =>
            new Promise((done) => {
              requestAnimationFrame(() => requestAnimationFrame(done));
            }),
        );
      }
      const sizes = await page.evaluate(() => {
        const seen: unknown = Reflect.get(window, "__sizes");
        return Array.isArray(seen) ? seen.map(String) : [];
      });
      console.log(
        `SAMPLES|${browserName}|${sequence.id}|${String(sizes.length)}|${[...new Set(sizes)].join(",")}`,
      );
      expect(sizes.length).toBeGreaterThanOrEqual(sequence.heights.length);
      expect([...new Set(sizes)]).toEqual([sequence.size]);
    } finally {
      await context.close();
    }
  });
}
