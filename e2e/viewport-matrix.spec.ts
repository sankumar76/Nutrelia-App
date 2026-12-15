import { expect, test } from "@playwright/test";
import { ROUTES, type RouteEntry } from "./routes";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { contextOptionsFor, openRoute, titleFor } from "./support/registry";
import { MATRIX_WIDTHS, WIDTHS } from "./support/viewports";

// NUT-16 AC-1 (NFR-06, EPIC-01 EAC-2): no page scrolls sideways at 360, 767, 768, 1023, 1024 and
// 1440 px. One test per registry row and width; the rows live in e2e/routes.ts, so a new screen is
// covered by adding a row there and nothing here.

for (const route of ROUTES) {
  test.describe(`AC-1 matrix: ${route.name}`, () => {
    test.use(contextOptionsFor(route));

    for (const size of MATRIX_WIDTHS) {
      test(titleFor(route, size, " has no sideways scroll"), async ({ page }) => {
        await openRoute(page, route, size);
        const report = await measureOverflow(page);
        expect(overflowProblem(report), JSON.stringify(report)).toBeUndefined();
      });
    }
  });
}

// The measure and the route check must be able to fail, or a green matrix proves nothing.
test.describe("AC-1 the matrix can fail (negative)", () => {
  const WIDE_BLOCK = '<div id="wide" style="width: 2000px; height: 10px; background: #888"></div>';

  for (const size of MATRIX_WIDTHS) {
    test(`a 2000 px block is reported at ${String(size.width)} px`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.setContent(`<!doctype html><html lang="en"><body>${WIDE_BLOCK}</body></html>`);
      const problem = overflowProblem(await measureOverflow(page));
      expect(problem).toMatch(/scrollWidth \d+ exceeds clientWidth \d+ by \d+ px/);
    });
  }

  test("overflow-x: hidden on html or body does not hide the problem", async ({ page }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.setContent(
      `<!doctype html><html lang="en" style="overflow-x: hidden"><body>${WIDE_BLOCK}</body></html>`,
    );
    expect(overflowProblem(await measureOverflow(page))).toContain("html hides sideways overflow");
    await page.setContent(
      `<!doctype html><html lang="en"><body style="overflow-x: clip">${WIDE_BLOCK}</body></html>`,
    );
    expect(overflowProblem(await measureOverflow(page))).toContain("body hides sideways overflow");
  });

  test("a clean page is not reported", async ({ page }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.setContent('<!doctype html><html lang="en"><body><p>Short</p></body></html>');
    expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
  });

  const WRONG_ROWS: readonly { title: string; row: RouteEntry; message: RegExp }[] = [
    {
      title: "a path that is a 404 is not scanned as a page",
      row: { name: "Typo", path: "/diary/not-a-date", auth: true },
      message: /Typo \(\/diary\/not-a-date\): expected HTTP 200, got 404/,
    },
    {
      title: "a path that redirects elsewhere is not scanned as the page",
      row: { name: "Redirect", path: "/diary", auth: true },
      message: /Redirect \(\/diary\): ended on \/diary\/.+, expected \/diary/,
    },
    {
      title: "a row that expects 404 fails when the page answers 200",
      row: { name: "Wrong status", path: "/api/live", auth: true, status: 404 },
      message: /Wrong status \(\/api\/live\): expected HTTP 404, got 200/,
    },
  ];
  for (const { title, row, message } of WRONG_ROWS) {
    test(title, async ({ page }) => {
      await expect(openRoute(page, row)).rejects.toThrow(message);
    });
  }
});
