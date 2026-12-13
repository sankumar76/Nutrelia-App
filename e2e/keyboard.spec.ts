import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";
import { waitForRequestQuiet } from "./support/app-ready";
import {
  armFocusRecorder,
  linksAreTabbable,
  recordedStops,
  SKIP_LINK_NAME,
} from "./support/keyboard";
import { contextOptionsFor, openRoute, titleFor } from "./support/registry";
import { WIDTHS } from "./support/viewports";

// NUT-16 AC-4: with the keyboard alone, every control of every registry row is reachable in a
// logical order, the focus ring shows on each stop, "Skip to main content" is first, and Enter and
// Esc behave as native. The rows, and per row the order of the controls inside <main>, live in
// e2e/routes.ts.

const KEYBOARD_WIDTHS = [WIDTHS.phone360, WIDTHS.site1440] as const;

for (const route of ROUTES) {
  test.describe(`AC-4 keyboard: ${route.name}`, () => {
    test.use(contextOptionsFor(route));

    for (const size of KEYBOARD_WIDTHS) {
      test(
        titleFor(route, size, ": Tab reaches every control in order, with a visible focus ring"),
        async ({ page }) => {
          const linksTabbable = await linksAreTabbable(page);
          await openRoute(page, route, size);
          // Late chunks (the tooltip code from 768 px) swap controls in after hydration.
          await waitForRequestQuiet(page);
          const plan = await armFocusRecorder(page, linksTabbable);

          expect(plan.positiveTabindex, "no positive tabindex").toEqual([]);
          expect(plan.firstLink, "the skip link is the first link").toBe(SKIP_LINK_NAME);
          // WebKit skips links, so a page whose controls are all links has nothing for Tab to reach there.
          expect(plan.controlCount, "the page has controls to reach").toBeGreaterThan(0);
          if (linksTabbable)
            expect(plan.expected[0], "the skip link is first").toBe(SKIP_LINK_NAME);
          if (route.mainTabOrder !== undefined) {
            expect(plan.mainControls, "the controls inside <main>, in DOM order").toEqual(
              route.mainTabOrder,
            );
          }

          for (let press = 0; press < plan.expected.length; press += 1) {
            await page.keyboard.press("Tab");
          }
          const forward = await recordedStops(page);
          expect(
            forward.map((stop) => stop.label),
            "Tab reaches the controls in DOM order, none skipped, none twice",
          ).toEqual(plan.expected);
          expect(
            forward.filter((stop) => !stop.ring).map((stop) => stop.label),
            "every stop shows a focus ring",
          ).toEqual([]);

          // Back again: Shift+Tab walks the same stops in reverse.
          for (let press = 1; press < plan.expected.length; press += 1) {
            await page.keyboard.press("Shift+Tab");
          }
          const all = await recordedStops(page);
          expect(
            all.slice(forward.length).map((stop) => stop.label),
            "Shift+Tab walks back through the same controls",
          ).toEqual(plan.expected.slice(0, -1).reverse());
        },
      );
    }

    test(
      titleFor(
        route,
        WIDTHS.site1440,
        ": Enter on the skip link moves focus to the content, Esc changes nothing",
      ),
      async ({ page }) => {
        await openRoute(page, route, WIDTHS.site1440);
        const skip = page.getByRole("link", { name: SKIP_LINK_NAME });
        await skip.focus();
        await expect(skip).toBeFocused();
        const before = page.url();
        await page.keyboard.press("Escape");
        await expect(skip).toBeFocused();
        expect(page.url()).toBe(before);
        await page.keyboard.press("Enter");
        await expect(page.locator("#main-content")).toBeFocused();
        await expect(page).toHaveURL(/#main-content$/);
      },
    );
  });
}
