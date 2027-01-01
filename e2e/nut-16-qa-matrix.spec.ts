import { expect, test } from "@playwright/test";
import {
  GUEST,
  measure,
  openScreen,
  problemOf,
  QA_HEIGHT,
  QA_SCREENS,
  QA_WIDTHS,
  STATES,
  THEME_BG,
  type QaScheme,
} from "./support/nut-16-qa";

// QA end-to-end cases for NUT-16 AC-1 (NFR-06) with QA's OWN measure (e2e/support/nut-16-qa.ts):
// AC1-01, AC1-04, AC1-05, AC1-06, AC1-07, AC1-08 (dark), AC1-09 and AC2-02 of
// docs/07-qa/NUT-16-test-cases.md. Screens come from QA's list, not from e2e/routes.ts.

const SCHEMES: readonly QaScheme[] = ["light", "dark"];

for (const scheme of SCHEMES) {
  for (const screen of QA_SCREENS) {
    test.describe(`AC1 ${screen.name}, ${scheme}`, () => {
      test.use({ colorScheme: scheme, ...(screen.auth ? {} : { storageState: GUEST }) });

      for (const width of QA_WIDTHS) {
        test(`AC1-01/04/05 fresh load at ${String(width)} px: no sideways scroll, nothing cut off, ${scheme} theme applied`, async ({
          page,
        }) => {
          await openScreen(page, screen, width);
          // AC2-02: a "dark" run that painted light proves nothing.
          await expect
            .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
            .toBe(THEME_BG[scheme]);
          const first = await measure(page);
          await page.waitForTimeout(100);
          const second = await measure(page);
          expect(problemOf(first), JSON.stringify(first)).toBeUndefined();
          expect(second.scrollWidth).toBe(first.scrollWidth);
          expect(second.hidesOverflow, "html or body hides overflow").toBe(false);
        });
      }
    });
  }
}

test.describe("AC1-06 fluid sweep on Register and Log in (no reload)", () => {
  test.use({ storageState: GUEST });
  const SWEEP = [
    ...Array.from({ length: 100 }, (_, i) => 320 + i * 16),
    766,
    767,
    768,
    769,
    1022,
    1023,
    1024,
    1025,
  ].filter((w) => w <= 1600);

  for (const screen of QA_SCREENS.filter((s) => s.path === "/register" || s.path === "/login")) {
    test(`${screen.name}: from 320 to 1600 px nothing overflows; the column is at most 400 px, centred from 768, 16 px side padding below`, async ({
      page,
    }) => {
      // The sweep resizes the window about 60 times; on WebKit (Windows) it takes 22 to 24 s alone, so it
      // gets the 3x budget rather than a 30 s limit it can miss on a loaded machine. Nothing else changes.
      test.slow();
      await openScreen(page, screen, 320);
      const failures: string[] = [];
      for (const width of SWEEP) {
        await page.setViewportSize({ width, height: QA_HEIGHT });
        const m = await measure(page);
        const problem = problemOf(m);
        const box = await page.evaluate(() => {
          const main = document.querySelector("main");
          const form = document.querySelector("form");
          const rect = (main ?? document.body).getBoundingClientRect();
          const formRect = (form ?? document.body).getBoundingClientRect();
          return {
            mainWidth: rect.width,
            left: rect.left,
            right: document.documentElement.clientWidth - rect.right,
            formWidth: formRect.width,
          };
        });
        if (problem !== undefined) failures.push(`${String(width)}: ${problem}`);
        if (box.mainWidth > 400.5)
          failures.push(`${String(width)}: column ${String(box.mainWidth)} > 400`);
        if (width >= 768 && Math.abs(box.left - box.right) > 1) {
          failures.push(
            `${String(width)}: not centred (${String(box.left)} / ${String(box.right)})`,
          );
        }
        if (width < 768 && Math.abs(box.formWidth - Math.min(width - 32, 368)) > 1) {
          failures.push(
            `${String(width)}: form ${String(box.formWidth)} wide, expected ${String(Math.min(width - 32, 368))}`,
          );
        }
      }
      expect(failures, failures.join("\n")).toEqual([]);
    });
  }
});

for (const scheme of SCHEMES) {
  test.describe(`AC1-07/08 states of the new screens, ${scheme}`, () => {
    test.use({ colorScheme: scheme, storageState: GUEST });
    for (const state of STATES) {
      for (const width of [320, 360, 768, 1440]) {
        test(`${state.name} at ${String(width)} px has no sideways scroll`, async ({ page }) => {
          const screen = QA_SCREENS.find((s) => s.path === state.screen);
          if (screen === undefined) throw new Error(state.screen);
          await openScreen(page, screen, width);
          await state.drive(page);
          const m = await measure(page);
          expect(problemOf(m), JSON.stringify(m)).toBeUndefined();
        });
      }
    }
  });
}

test.describe("AC1-09 target sizes on the forms and More (UX section 8, WCAG 2.5.8)", () => {
  for (const screen of QA_SCREENS.filter((s) =>
    ["/register", "/login", "/more"].includes(s.path),
  )) {
    for (const width of [360, 1440]) {
      test.describe(`${screen.name} at ${String(width)} px`, () => {
        test.use(screen.auth ? {} : { storageState: GUEST });
        test("every input, button and link is at least 24 px, and the form controls at least 40 px high (44 px below 768)", async ({
          page,
        }) => {
          await openScreen(page, screen, width);
          const small = await page.evaluate((w) => {
            const out: string[] = [];
            const minHeight = w < 768 ? 44 : 40;
            const shown = (e: Element) =>
              e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
            for (const e of document.querySelectorAll("input, button, a[href], select, textarea")) {
              if (!shown(e) || e.closest(".sr-only") !== null) continue;
              if (e.matches("input[aria-hidden='true']")) continue; // a tick box's hidden mirror
              // A tick box is 20 px by design (UX 4.9.2); its target is the whole row with its label.
              const target = e.getAttribute("role") === "checkbox" ? (e.parentElement ?? e) : e;
              const r = target.getBoundingClientRect();
              const name = `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 24)}" ${String(Math.round(r.width))}x${String(Math.round(r.height))}`;
              if (r.width < 24 || r.height < 24) out.push(`under 24 px: ${name}`);
              else if (
                e.closest("main") !== null &&
                e.matches("input:not([type=checkbox]), button:not([aria-label]), select") &&
                r.height < minHeight - 0.5
              ) {
                out.push(`under ${String(minHeight)} px high: ${name}`);
              }
            }
            return out;
          }, width);
          expect(small, small.join("\n")).toEqual([]);
        });
      });
    }
  }
});
