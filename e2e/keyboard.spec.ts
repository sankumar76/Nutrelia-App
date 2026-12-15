import { expect, test, type Page } from "@playwright/test";
import { ROUTES } from "./routes";
import { waitForRequestQuiet } from "./support/app-ready";
import {
  armFocusRecorder,
  expectKeyboardStructure,
  expectKeyboardWalk,
  type FocusPlan,
  linksAreTabbable,
  pressTab,
  SKIP_LINK_NAME,
} from "./support/keyboard";
import { contextOptionsFor, openRoute, titleFor } from "./support/registry";
import { SCAN_WIDTHS, WIDTHS } from "./support/viewports";

// NUT-16 AC-4: with the keyboard alone, every control of every registry row is reachable in a
// logical order, the focus ring shows on each stop, "Skip to main content" is first, and Enter and
// Esc behave as native. The rows, and per row the order of the controls inside <main>, live in
// e2e/routes.ts.

for (const route of ROUTES) {
  test.describe(`AC-4 keyboard: ${route.name}`, () => {
    test.use(contextOptionsFor(route));

    for (const size of SCAN_WIDTHS) {
      test(
        titleFor(route, size, ": Tab reaches every control in order, with a visible focus ring"),
        async ({ page }) => {
          const linksTabbable = await linksAreTabbable(page);
          await openRoute(page, route, size);
          // Late chunks (the tooltip code from 768 px) swap controls in after hydration.
          await waitForRequestQuiet(page);
          const plan = await armFocusRecorder(page, linksTabbable);
          expectKeyboardStructure(plan, route.mainTabOrder, linksTabbable);
          await expectKeyboardWalk(page, plan);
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

// The keyboard check must be able to fail, or a green run proves nothing (QLT-02, QLT-03). Each
// fixture is built inside the test with `setContent`, so no faulty route exists in the app.
const FIXTURE_FOCUS_STYLE = "<style>:focus-visible { outline: 3px solid #123456; }</style>";
const SKIP_LINK = `<a href="#m">${SKIP_LINK_NAME}</a>`;
const MAIN = '<main id="m" tabindex="-1"><p>content</p></main>';

test.describe("AC-4 the keyboard check can fail (negative)", () => {
  test.use({ viewport: WIDTHS.site1440 });

  async function armRingFixture(page: Page): Promise<FocusPlan> {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(`${FIXTURE_FOCUS_STYLE}
      <style>
        #a:focus-visible { outline: none; box-shadow: 0 0 #0000, 0 1px 2px 0 rgb(0 0 0 / 0.05); }
        #b:focus-visible { outline: none; box-shadow: 0 0 #0000; }
        #c:focus-visible { outline: 3px solid transparent; }
        #d:focus-visible { outline: 1px solid #123456; }
      </style>
      ${SKIP_LINK}
      <button id="a">A</button><button id="b">B</button><button id="c">C</button>
      <button id="d">D</button><button id="e">E</button>${MAIN}`);
    return armFocusRecorder(page, linksTabbable);
  }

  test("a focus ring that is only a box-shadow, a Tailwind no-op shadow, a transparent outline or 1 px is not a ring", async ({
    page,
  }) => {
    const plan = await armRingFixture(page);
    const stops = await pressTab(page, plan.expected.length);
    const withoutRing = stops.filter((stop) => !stop.ring).map((stop) => stop.label);
    // The skip link (when this engine tabs to links) and E have the real 3 px ring.
    expect(withoutRing).toEqual(["A", "B", "C", "D"]);
  });

  test("the walk reports those four stops by name", async ({ page }) => {
    const plan = await armRingFixture(page);
    await expect(expectKeyboardWalk(page, plan)).rejects.toThrow(/every stop shows a focus ring/);
  });

  test("a positive tabindex, a first link that is not the skip link and a widget Tab cannot reach are reported", async ({
    page,
  }) => {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(`${FIXTURE_FOCUS_STYLE}
      <a href="/">Home</a>${SKIP_LINK}
      <button tabindex="2">Jumps ahead</button>
      <div role="button">Custom widget</div>${MAIN}`);
    const plan = await armFocusRecorder(page, linksTabbable);
    expect(plan.positiveTabindex).toEqual(["Jumps ahead"]);
    expect(plan.firstLink).toBe("Home");
    expect(plan.unreachableWidgets).toEqual(["Custom widget"]);
    expect(() => {
      expectKeyboardStructure(plan, undefined, linksTabbable);
    }).toThrow();
  });

  test("a tab order that differs from the pinned one is reported, naming both", async ({
    page,
  }) => {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(
      `${FIXTURE_FOCUS_STYLE}${SKIP_LINK}<main id="m" tabindex="-1"><button>Second</button><button>First</button></main>`,
    );
    const plan = await armFocusRecorder(page, linksTabbable);
    expect(plan.mainControls).toEqual(["Second", "First"]);
    expect(() => {
      expectKeyboardStructure(plan, ["First", "Second"], linksTabbable);
    }).toThrow(/First[\s\S]*Second/);
  });

  test("a control that keeps focus after the last Tab is reported as a trap", async ({ page }) => {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(`${FIXTURE_FOCUS_STYLE}${SKIP_LINK}
      <main id="m" tabindex="-1"><button>One</button><button id="last">Two</button></main>
      <script>
        document.getElementById("last").addEventListener("keydown", (event) => {
          if (event.key === "Tab" && !event.shiftKey) event.preventDefault();
        });
      </script>`);
    const plan = await armFocusRecorder(page, linksTabbable);
    await expect(expectKeyboardWalk(page, plan)).rejects.toThrow(/leaves it/);
  });

  test("a control that swallows one Tab press is reported by name, not absorbed (QLT-13)", async ({
    page,
  }) => {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(`${FIXTURE_FOCUS_STYLE}${SKIP_LINK}
      <main id="m" tabindex="-1"><button id="sticky">Sticky</button><button>Next</button></main>
      <script>
        let eaten = false;
        document.getElementById("sticky").addEventListener("keydown", (event) => {
          if (event.key === "Tab" && !eaten) {
            eaten = true;
            event.preventDefault();
          }
        });
      </script>`);
    const plan = await armFocusRecorder(page, linksTabbable);
    await expect(expectKeyboardWalk(page, plan)).rejects.toThrow(/did not move focus off "Sticky"/);
  });

  test("a native date field is one stop, however many presses it takes to cross", async ({
    page,
  }) => {
    const linksTabbable = await linksAreTabbable(page);
    // The same second rule as src/app/globals.css: WebKit never matches :focus-visible on a date field.
    const dateRing =
      '<style>input[type="date"]:focus-within { outline: 3px solid #123456; }</style>';
    await page.setContent(
      `${FIXTURE_FOCUS_STYLE}${dateRing}${SKIP_LINK}<main id="m" tabindex="-1"><button>One</button><label>Born<input type="date" /></label><button>Two</button></main>`,
    );
    const plan = await armFocusRecorder(page, linksTabbable);
    expectKeyboardStructure(plan, ["One", "Born", "Two"], linksTabbable);
    await expectKeyboardWalk(page, plan);
  });

  test("a clean page passes the same checks", async ({ page }) => {
    const linksTabbable = await linksAreTabbable(page);
    await page.setContent(
      `${FIXTURE_FOCUS_STYLE}${SKIP_LINK}<main id="m" tabindex="-1"><button>One</button><button>Two</button></main>`,
    );
    const plan = await armFocusRecorder(page, linksTabbable);
    expectKeyboardStructure(plan, ["One", "Two"], linksTabbable);
    await expectKeyboardWalk(page, plan);
  });
});
