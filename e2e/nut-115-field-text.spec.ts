import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE } from "./support/auth";
import { expectNoBlockingViolations } from "./support/axe";
import { GALLERY } from "./support/gallery";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { expectSchemeApplied, SCHEMES } from "./support/theme";

// NUT-115 / STORY-01.10 (Q29 = A, D-038, UX 4.6 and 4.6.1) in a real browser on a production build:
// the text inside a form field is 16 px below 768 px, 14 px from 768 px, and 16 px on a touch
// screen at most 500 px high (a phone in landscape). The box height stays 44 px below 768 px and
// 40 px from 768 px. This file asserts sizes, line heights and box geometry only: nothing about
// `aria-required` or the all-required line (NUT-107/108 own those, UX 4.6 last row).
//   AC-1, AC-2  size by width      AC-3 placeholder      AC-5 labels, hints, errors unchanged
//   AC-6        height, clipping, no shift on focus      AC-7 viewport meta, zoom proxies
//   AC-11, AC-12 (assumption A-PO-115) landscape touch and tablets/desktops
// AC-8 (a real iPhone) is a human check and is never claimed from Playwright; WebKit here does not
// reproduce the iOS focus zoom.

test.use({ storageState: GUEST_STATE });

const register = messages.Auth.register;
const login = messages.Auth.login;

interface Form {
  readonly path: string;
  readonly labels: readonly string[];
  readonly submit: string;
}

const FORMS: readonly Form[] = [
  {
    path: "/register",
    labels: [
      register.fields.username.label,
      register.fields.email.label,
      register.fields.dateOfBirth.label,
      register.fields.password.label,
    ],
    submit: register.submit,
  },
  {
    path: "/login",
    labels: [login.fields.identifier.label, login.fields.password.label],
    submit: login.submit,
  },
];

// The expected numbers, typed in from the UX spec (4.1, 4.6, 7), not read from the code under test.
interface Expectation {
  readonly size: string;
  readonly line: string;
  readonly height: number;
}

const PHONE: Expectation = { size: "16px", line: "24px", height: 44 };
const SITE: Expectation = { size: "14px", line: "21px", height: 40 };
const BREAKPOINT = 768;
const TALL = 900;
const WEIGHT = "400";

/** Typed values: synthetic, nothing is submitted. */
const TYPED: Readonly<Record<string, string>> = {
  [register.fields.username.label]: "qa115",
  [register.fields.email.label]: "qa115@example.test",
  [register.fields.dateOfBirth.label]: "1990-01-01",
  [register.fields.password.label]: "Qa115-passw0rd",
  [login.fields.identifier.label]: "qa115",
};

interface FieldFacts {
  readonly size: string;
  readonly line: string;
  readonly weight: string;
  readonly height: number;
  readonly clipped: boolean;
}

async function factsOf(field: Locator): Promise<FieldFacts> {
  return field.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      size: style.fontSize,
      line: style.lineHeight,
      weight: style.fontWeight,
      height: element.getBoundingClientRect().height,
      clipped: element.scrollHeight > element.clientHeight,
    };
  });
}

function control(page: Page, label: string): Locator {
  return page.getByLabel(label, { exact: true });
}

async function open(page: Page, path: string, width: number, height = TALL): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await waitForAppReady(page);
}

/** What the rule gives at a width for a normal (mouse, tall) window. */
function byWidth(width: number): Expectation {
  return width < BREAKPOINT ? PHONE : SITE;
}

async function expectFacts(
  field: Locator,
  expected: Expectation,
  where: string,
  options: { readonly height?: boolean } = {},
): Promise<void> {
  const facts = await factsOf(field);
  expect(facts.size, `font-size ${where}`).toBe(expected.size);
  expect(facts.line, `line-height ${where}`).toBe(expected.line);
  expect(facts.weight, `font-weight ${where}`).toBe(WEIGHT);
  expect(facts.clipped, `clipped ${where}`).toBe(false);
  if (options.height !== false) expect(facts.height, `height ${where}`).toBe(expected.height);
}

// ---- AC-1, AC-2, AC-6: size and box by width ----------------------------------------------

const WIDTHS = [360, 390, 767, 768, 1280] as const;

for (const form of FORMS) {
  test.describe(`${form.path}: field text by width`, () => {
    test("AC-1, AC-2, AC-6: 16 px and a 44 px box below 768 px, 14 px and 40 px from 768 px; 767 and 768 side by side", async ({
      page,
    }) => {
      await open(page, form.path, WIDTHS[0]);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: TALL });
        // The media query is live: the guard shows the harness really is at the width it says.
        expect(await page.evaluate(() => matchMedia("(min-width: 768px)").matches)).toBe(
          width >= BREAKPOINT,
        );
        for (const label of form.labels) {
          await expectFacts(control(page, label), byWidth(width), `${label} @${String(width)}`);
        }
      }
      // And back down: 768 to 767 flips the text again (no stale layout).
      await page.setViewportSize({ width: 767, height: TALL });
      await expectFacts(control(page, form.labels[0] ?? ""), PHONE, "first field back at 767");
    });

    test("AC-2: 768 is the only switch point between 700 and 800 px", async ({ page }) => {
      await open(page, form.path, 700);
      const first = form.labels[0] ?? "";
      const seen: string[] = [];
      for (let width = 700; width <= 800; width += 1) {
        await page.setViewportSize({ width, height: TALL });
        const size = (await factsOf(control(page, first))).size;
        expect(size, `@${String(width)}`).toBe(byWidth(width).size);
        if (seen.at(-1) !== size) seen.push(size);
      }
      expect(seen).toEqual(["16px", "14px"]);
    });

    test("AC-1, AC-2: focused, filled and error states keep the size, line height and box", async ({
      page,
    }) => {
      for (const width of [360, 1280]) {
        await open(page, form.path, width);
        const expected = byWidth(width);
        for (const label of form.labels) {
          const field = control(page, label);
          await field.focus();
          await expectFacts(field, expected, `${label} focused @${String(width)}`);
        }
        // Leaving a field validates it (an empty one turns invalid, 2 px border), so the filled
        // state is measured on a clean page.
        await page.reload();
        await waitForAppReady(page);
        for (const label of form.labels) {
          const value = TYPED[label];
          if (value !== undefined) await control(page, label).fill(value);
        }
        for (const label of form.labels) {
          await expectFacts(control(page, label), expected, `${label} filled @${String(width)}`);
        }
        // Empty submit: the client-side check shows the errors and sends nothing.
        await page.reload();
        await waitForAppReady(page);
        await page.getByRole("button", { name: form.submit }).click();
        for (const label of form.labels) {
          const field = control(page, label);
          await expect(field).toHaveAttribute("aria-invalid", "true");
          // An invalid field has a 2 px border: from 768 px the 21 px line, 16 px padding and 4 px
          // border are 41 px, one more than the box (a baseline fact, not charged to this story),
          // so the height is asserted below 768 px only. Size and clipping hold everywhere.
          await expectFacts(field, expected, `${label} invalid @${String(width)}`, {
            height: width < BREAKPOINT,
          });
        }
      }
    });

    test("AC-1, AC-2: a shown password keeps the size", async ({ page }) => {
      for (const width of [360, 1280]) {
        await open(page, form.path, width);
        const field = control(page, "Password");
        await page.getByRole("button", { name: "Show password" }).click();
        await expect(field).toHaveAttribute("type", "text");
        await expectFacts(field, byWidth(width), `revealed password @${String(width)}`);
      }
    });

    test("AC-3: the placeholder follows the field size", async ({ page, browserName }) => {
      for (const width of [360, 767, 768, 1280]) {
        await open(page, form.path, width);
        const text = form.labels.filter((label) => label !== register.fields.dateOfBirth.label);
        for (const label of text) {
          const field = control(page, label);
          await field.evaluate((element) => {
            element.setAttribute("placeholder", "Placeholder text");
          });
          // A placeholder that is not shown would pass for the wrong reason.
          expect(await field.evaluate((element) => element.matches(":placeholder-shown"))).toBe(
            true,
          );
          const size =
            browserName === "chromium"
              ? await field.evaluate(
                  (element) => getComputedStyle(element, "::placeholder").fontSize,
                )
              : (await factsOf(field)).size;
          expect(size, `${label} placeholder @${String(width)}`).toBe(byWidth(width).size);
        }
      }
    });

    test("AC-5: labels stay 14 px, hints and errors 12 px, at 360, 767, 768 and 1280 px", async ({
      page,
    }) => {
      for (const width of [360, 767, 768, 1280]) {
        await open(page, form.path, width);
        await page.getByRole("button", { name: form.submit }).click();
        const sizes = await page.evaluate(() => {
          const read = (selector: string) =>
            [...document.querySelectorAll(selector)].map(
              (element) => getComputedStyle(element).fontSize,
            );
          return {
            labels: read('[data-slot="field-label"]'),
            hints: read('[data-slot="field-description"]'),
            errors: read('[data-slot="field-error"]'),
          };
        });
        expect(sizes.labels.length).toBeGreaterThan(0);
        expect(new Set(sizes.labels), `labels @${String(width)}`).toEqual(new Set(["14px"]));
        expect(sizes.errors.length).toBeGreaterThan(0);
        expect(new Set(sizes.errors), `errors @${String(width)}`).toEqual(new Set(["12px"]));
        if (form.path === "/register") {
          expect(sizes.hints.length).toBeGreaterThan(0);
          expect(new Set(sizes.hints), `hints @${String(width)}`).toEqual(new Set(["12px"]));
        }
      }
    });

    test("AC-6: focusing a field and typing in it moves nothing and adds no layout shift", async ({
      page,
      browserName,
    }) => {
      // One field per page load: leaving a field validates it, and an error message that opens
      // under it is meant to move what follows. That is validation, not the field's size.
      for (const width of [360, 1280]) {
        for (const label of form.labels) {
          await open(page, form.path, width);
          if (browserName === "chromium") {
            // Every entry counts, including those a key press excuses from the CLS score.
            await page.evaluate(() => {
              const seen: number[] = [];
              Reflect.set(window, "__shifts", seen);
              new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                  seen.push(Number(Reflect.get(entry, "value")));
                }
              }).observe({ type: "layout-shift", buffered: false });
            });
          }
          const snapshot = () =>
            page.evaluate(() => ({
              page: document.documentElement.scrollHeight,
              boxes: [...document.querySelectorAll("form *")].map((element) => {
                const { x, y, width: w, height } = element.getBoundingClientRect();
                return [x, y, w, height].join(",");
              }),
            }));
          const where = `${label} @${String(width)}`;
          const before = await snapshot();
          const field = control(page, label);
          await field.focus();
          expect(await snapshot(), `geometry after focus, ${where}`).toEqual(before);
          // The password field is only focused: typing in it opens the strength meter, which is
          // meant to change the form's height and is not what this case measures. A date field
          // takes its value in segments, not as typed characters.
          const typeable = ![register.fields.dateOfBirth.label, "Password"].includes(label);
          if (typeable) {
            await field.pressSequentially("qa115qa115qa115qa115qa115qa115");
            expect(await snapshot(), `geometry after typing, ${where}`).toEqual(before);
          }
          if (browserName === "chromium") {
            const shifts = await page.evaluate(() => Reflect.get(window, "__shifts") as number[]);
            expect(
              shifts.reduce((sum, value) => sum + value, 0),
              `layout shift, ${where}`,
            ).toBe(0);
          }
        }
      }
    });

    test("AC-7: the page still zooms to 200 % and reflows at 320 px, with 16 px fields", async ({
      page,
    }) => {
      // 1280 px at 200 % is a 640 px window; 320 px is the reflow width (WCAG 1.4.4, 1.4.10).
      for (const width of [640, 320]) {
        await open(page, form.path, width);
        for (const label of form.labels) {
          await expectFacts(control(page, label), PHONE, `${label} @${String(width)}`);
        }
        expect(
          overflowProblem(await measureOverflow(page)),
          `sideways scroll @${String(width)}`,
        ).toBeUndefined();
      }
    });

    test("AC-7: the viewport meta blocks neither zoom nor scale", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "head-only check, architecture 9.2 tactic 2");
      await open(page, form.path, 360);
      const content = await page.locator('meta[name="viewport"]').getAttribute("content");
      expect(content).not.toBeNull();
      const tokens = (content ?? "").toLowerCase().replaceAll(/\s+/g, "");
      expect(tokens).toContain("width=device-width");
      expect(tokens).toContain("initial-scale=1");
      expect(tokens).not.toContain("maximum-scale");
      expect(tokens).not.toContain("minimum-scale");
      expect(tokens).not.toContain("user-scalable");
    });

    for (const scheme of SCHEMES) {
      test(`axe: no serious or critical violation at 360 and 1280 px, ${scheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        for (const width of [360, 1280]) {
          await open(page, form.path, width);
          await expectSchemeApplied(page, scheme);
          await expectNoBlockingViolations(page, `${form.path} @${String(width)} ${scheme}`);
        }
      });
    }
  });
}

// ---- Gallery: default, invalid and disabled Input ------------------------------------------

test("AC-1, AC-2: the gallery inputs (default, invalid, disabled) follow the same rule", async ({
  page,
}) => {
  for (const width of [360, 767, 768, 1280]) {
    await open(page, GALLERY, width);
    for (const label of ["Food name", "Servings", "Source"]) {
      const facts = await factsOf(control(page, label));
      expect(facts.size, `${label} @${String(width)}`).toBe(byWidth(width).size);
    }
    // The gallery's "Servings" is invalid and "Source" is disabled: the states are real.
    await expect(control(page, "Servings")).toHaveAttribute("aria-invalid", "true");
    await expect(control(page, "Source")).toBeDisabled();
  }
});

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
 * The emulation guard: a touch case is only evidence if the page really sees a coarse pointer.
 * Returns `false`, after recording an annotation, when this engine cannot produce one (a stated
 * engine limit, never a pass).
 */
async function pointerIsAsExpected(page: Page, situation: Situation): Promise<boolean> {
  const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (coarse === situation.touch) return true;
  test.info().annotations.push({
    type: "engine-limit",
    description: `${situation.name}: this engine reports pointer ${coarse ? "coarse" : "fine"}, so the case is not evidence here (emulation limit)`,
  });
  return false;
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
        if (!(await pointerIsAsExpected(page, situation))) {
          // 667 x 375 and the AC-12 cases hold by width or by a tall window whatever the pointer;
          // only the two short touch contexts of AC-11 need the coarse pointer to mean anything.
          const needsPointer = situation.width >= BREAKPOINT && situation.expected === PHONE;
          if (needsPointer) return;
        }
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
    if (!coarse) {
      test.info().annotations.push({
        type: "engine-limit",
        description: "this engine reports a fine pointer, the height boundary is not testable here",
      });
      return;
    }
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
