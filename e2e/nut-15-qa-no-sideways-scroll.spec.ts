import { expect, test } from "@playwright/test";
import { watchPage } from "../tests/acceptance/nut-14/browser";
import {
  BOUNDARY_WIDTHS,
  FOUR_WIDTHS,
  MENU_EXPANDED_PX,
} from "../tests/acceptance/nut-15/ux-shell";
import { waitForRequestQuiet } from "./support/app-ready";
import {
  box,
  DIARY,
  noSidewaysScroll,
  open,
  sideMenu,
  THEMES,
  watchResponses,
  withoutDocument404Notes,
} from "./support/qa-shell";

// NUT-15 QA: AC10, no sideways scroll at any width (split from nut-15-qa-shell-layout.spec.ts to
// stay under the file-size limit, STD-19).

test.describe("AC10 no sideways scroll, ever", () => {
  // Every test here loads 9 to 45 pages or viewports. test.slow() triples the timeout of this
  // describe only: the split tests below still took 19 to 26 s on WebKit with two workers, and the
  // four-width tests 26 to 35 s (DEF-023, NUT-96).
  test.beforeEach(() => {
    test.slow();
  });

  // One test per theme and path (9 page loads each): a single test over all three paths loaded 27
  // pages and ran out of its 30 s on Firefox and WebKit with two workers (DEF-023, NUT-96).
  for (const theme of THEMES) {
    for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15"]) {
      test(`${theme}: ${path} at every boundary width`, async ({ page }) => {
        for (const width of BOUNDARY_WIDTHS) {
          await open(page, width, 800, path, theme);
          expect(await noSidewaysScroll(page), `${path} @${String(width)}`).toBe("");
        }
      });
    }
  }

  test("a fluid sweep 320 to 1600 keeps exactly one navigation and no overlap (AC10-02)", async ({
    page,
  }) => {
    await open(page, 320, 800);
    const widths = [
      ...Array.from({ length: 41 }, (_, index) => 320 + index * 32),
      766,
      767,
      768,
      769,
      1022,
      1023,
      1024,
      1025,
    ];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      const state = await page.evaluate(() => {
        const visible = (selector: string): boolean => {
          const element = document.querySelector(selector);
          return element !== null && getComputedStyle(element).display !== "none";
        };
        const menu = document.querySelector('[data-slot="sidebar"]')?.getBoundingClientRect();
        const menuShown = visible('[data-slot="sidebar"]');
        const main = document.querySelector("main")?.getBoundingClientRect();
        return {
          menuShown,
          barShown: visible("[data-bottom-bar]"),
          overlap:
            menu !== undefined && main !== undefined && menuShown && main.left < menu.right - 0.5,
          scroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      expect(
        Number(state.menuShown) + Number(state.barShown),
        `exactly one nav @${String(width)}`,
      ).toBe(1);
      expect(state.menuShown, `menu iff >= 768 @${String(width)}`).toBe(width >= 768);
      expect(state.overlap, `no overlap @${String(width)}`).toBe(false);
      expect(state.scroll, `no sideways scroll @${String(width)}`).toBe(false);
    }
  });

  test("an 80-character name or unbroken text never widens the menu or the page (AC10-04)", async ({
    page,
  }) => {
    test.fail(
      true,
      "DEF-012 (NUT-85, #53), deferred under C37: 400 unbroken characters widen the page",
    );
    await open(page, 1440);
    await page.evaluate(() => {
      const long = document.createElement("p");
      long.textContent = "x".repeat(400);
      document.querySelector("main")?.append(long);
    });
    expect((await box(sideMenu(page))).width).toBe(MENU_EXPANDED_PX);
    expect(await noSidewaysScroll(page), "page scrolls sideways with 400 unbroken characters").toBe(
      "",
    );
  });

  test("type sizes stay within the UX scale at four widths (AC10-07)", async ({ page }) => {
    for (const width of FOUR_WIDTHS) {
      await open(page, width, 800);
      const offenders = await page.evaluate(() => {
        const sizes = new Set(["12px", "14px", "18px", "24px"]);
        const weights = new Set(["400", "600", "700"]);
        const found = new Set<string>();
        for (const element of document.querySelectorAll("body *")) {
          if (
            !(element instanceof HTMLElement) ||
            element.closest("script,style,svg,[hidden]") !== null
          )
            continue;
          const hasText = [...element.childNodes].some(
            (n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "",
          );
          if (!hasText) continue;
          const css = getComputedStyle(element);
          if (css.display === "none" || css.visibility === "hidden") continue;
          if (!sizes.has(css.fontSize) || !weights.has(css.fontWeight)) {
            found.add(`${element.tagName.toLowerCase()} ${css.fontSize}/${css.fontWeight}`);
          }
        }
        return [...found];
      });
      expect(offenders, `@${String(width)}`).toEqual([]);
    }
  });

  test("no console error, warning or page error on any shell page at four widths (AC10 / G-02)", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    const responses = watchResponses(page);
    // GitHub #64 / DEF-018: Firefox logs a warning "Loading failed for the <script> with source
    // <url>" for a chunk of ours in two cases that QA measured (request log of 8 runs): (a) our own
    // next `goto` cancelled the download (`requestfailed`, NS_BINDING_ABORTED), (b) the chunk was
    // delivered whole (200, request finished) and Firefox still reports the script element as failed
    // (a second element for the same chunk, which it cancels); nothing is missing in either case.
    // Only a warning that names a same-origin `/_next/static/chunks/` URL in (a) or (b) is tolerated.
    // A chunk that fails any other way (404, 500, a network error, a blocked request, no answer) has
    // no such record, and is still reported here and by `subresourceFailures` and the CSP checks.
    const settled = new Set<string>();
    page.on("requestfailed", (request) => {
      if (/abort/i.test(request.failure()?.errorText ?? "")) settled.add(request.url());
    });
    page.on("response", (response) => {
      if (response.status() === 200) settled.add(response.url());
    });
    // DEF-047 (NUT-259): leave a page only once it has stopped starting requests. Next.js prefetches
    // in two steps, the second starting when the first answers; WebKit refuses a fetch started while
    // our next `goto` is under way and reports it as a page error. Waiting also covers errors raised
    // after hydration, including on the last page. No page error is filtered.
    for (const width of FOUR_WIDTHS) {
      for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15", "/"]) {
        await open(page, width, 800, path);
        await waitForRequestQuiet(page);
      }
    }
    expect(responses.subresourceFailures()).toEqual([]);
    const notAbortedByUs = withoutDocument404Notes(watch.logged, responses.documents404()).filter(
      (line) => {
        // Firefox words it: [warning] [JavaScript Warning: "Loading failed for the <script> with
        // source “<url>”." {file: ...}] (curly quotes around the URL).
        const source = /Loading failed for the <script> with source [“"]([^”"]+)[”"]/.exec(
          line,
        )?.[1];
        return (
          source === undefined || !source.includes("/_next/static/chunks/") || !settled.has(source)
        );
      },
    );
    expect(notAbortedByUs).toEqual([]);
    expect(await watch.violations()).toEqual([]);
  });
});
