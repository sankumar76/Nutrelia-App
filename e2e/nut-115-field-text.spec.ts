import { expect, test, type Page } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE } from "./support/auth";
import { expectNoBlockingViolations } from "./support/axe";
import { GALLERY } from "./support/gallery";
import { measureOverflow, overflowProblem } from "./support/overflow";
import {
  BREAKPOINT,
  expectFacts,
  factsOf,
  control,
  FORMS,
  gallery,
  login,
  PHONE,
  register,
  SITE,
  TALL,
  type Expectation,
} from "./support/field-text";
import { expectSchemeApplied, SCHEMES } from "./support/theme";

// NUT-115 / STORY-01.10 (Q29 = A, D-038, UX 4.6 and 4.6.1) in a real browser on a production build:
// the text inside a form field is 16 px below 768 px, 14 px from 768 px, and 16 px on a touch
// screen at most 500 px high (a phone in landscape). The box height stays 44 px below 768 px and
// 40 px from 768 px. This file asserts sizes, line heights and box geometry only: nothing about
// `aria-required` or the all-required line (NUT-107/108 own those, UX 4.6 last row).
//   AC-1, AC-2  size by width      AC-3 placeholder      AC-5 labels, hints, errors unchanged
//   AC-6        height, clipping, no shift on focus      AC-7 viewport meta, zoom proxies
//   AC-11, AC-12 (assumption A-PO-115) are in nut-115-field-text-landscape.spec.ts
// AC-8 (a real iPhone) is a human check and is never claimed from Playwright; WebKit here does not
// reproduce the iOS focus zoom.

test.use({ storageState: GUEST_STATE });

/** Typed values: synthetic, nothing is submitted. */
const TYPED: Readonly<Record<string, string>> = {
  [register.fields.username.label]: "qa115",
  [register.fields.email.label]: "qa115@example.test",
  [register.fields.dateOfBirth.label]: "1990-01-01",
  [register.fields.password.label]: "Qa115-passw0rd",
  [login.fields.identifier.label]: "qa115",
};

async function open(page: Page, path: string, width: number, height = TALL): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await waitForAppReady(page);
}

/** What the rule gives at a width for a normal (mouse, tall) window. */
function byWidth(width: number): Expectation {
  return width < BREAKPOINT ? PHONE : SITE;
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
        const field = control(page, form.password.label);
        await page.getByRole("button", { name: form.password.show }).click();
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
          const typeable = ![register.fields.dateOfBirth.label, form.password.label].includes(
            label,
          );
          if (typeable) {
            await field.pressSequentially("qa115qa115qa115qa115qa115qa115");
            expect(await snapshot(), `geometry after typing, ${where}`).toEqual(before);
          }
          if (browserName === "chromium") {
            // Summed inside the page so nothing crosses the boundary untyped; NaN (the observer
            // is missing) fails loudly.
            const total = await page.evaluate(() => {
              const seen: unknown = Reflect.get(window, "__shifts");
              return Array.isArray(seen)
                ? seen.reduce((sum: number, value: unknown) => sum + Number(value), 0)
                : Number.NaN;
            });
            expect(total, `layout shift, ${where}`).toBe(0);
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
    for (const label of [gallery.defaultLabel, gallery.invalidLabel, gallery.disabledLabel]) {
      const facts = await factsOf(control(page, label));
      expect(facts.size, `${label} @${String(width)}`).toBe(byWidth(width).size);
    }
    // The gallery's "Servings" is invalid and "Source" is disabled: the states are real.
    await expect(control(page, gallery.invalidLabel)).toHaveAttribute("aria-invalid", "true");
    await expect(control(page, gallery.disabledLabel)).toBeDisabled();
  }
});
