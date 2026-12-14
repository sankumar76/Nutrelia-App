import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";
import {
  blockingViolations,
  describeViolations,
  expectNoBlockingViolations,
  scanPage,
} from "./support/axe";
import { contextOptionsFor, openRoute, titleFor } from "./support/registry";
import { expectSchemeApplied, SCHEMES } from "./support/theme";
import { SCAN_WIDTHS, WIDTHS } from "./support/viewports";

// NUT-16 AC-2 and AC-3 (NFR-05): axe finds no serious or critical violation on any registry row at
// 360 and 1440 px, light and dark; and the same helper provably fails on a faulty page. The scans
// run with reduced motion so no colour is read in the middle of a transition.

for (const route of ROUTES) {
  for (const scheme of SCHEMES) {
    test.describe(`AC-2 axe: ${route.name}, ${scheme}`, () => {
      test.use({ ...contextOptionsFor(route), colorScheme: scheme, reducedMotion: "reduce" });
      // The loaded dev box took 27.9 s of the 30 s default on WebKit (PRF-03): triple the limit.
      test.slow();

      for (const size of SCAN_WIDTHS) {
        test(
          titleFor(route, size, ` has no serious or critical violation in ${scheme}`),
          async ({ page }, testInfo) => {
            await openRoute(page, route, size);
            await expectSchemeApplied(page, scheme);
            const label = `${route.name} (${route.path}) at ${String(size.width)} px, ${scheme}`;
            const results = await expectNoBlockingViolations(page, label).catch(
              async (error: unknown) => {
                await testInfo.attach("axe-failure.txt", {
                  body: String(error),
                  contentType: "text/plain",
                });
                throw error;
              },
            );
            // Nothing is hidden: every violation, whatever its impact, and the rules axe could not
            // decide ("incomplete", for example colour contrast over glass) go to the report.
            await testInfo.attach("axe-results.json", {
              body: JSON.stringify({
                violations: results.violations,
                incomplete: results.incomplete.map((rule) => ({
                  id: rule.id,
                  nodes: rule.nodes.length,
                })),
              }),
              contentType: "application/json",
            });
          },
        );
      }
    });
  }
}

// AC-3: the markup is built inside the test, so no faulty route exists in the app or its build.
const FAULTY_PAGE = `<!doctype html>
<html lang="en">
  <head><title>Evidence fixture</title></head>
  <body style="margin: 0; background: #ffffff; color-scheme: light">
    <main>
      <h1 style="color: #000000">Evidence fixture</h1>
      <button id="unnamed-button" type="button" style="width: 44px; height: 44px"></button>
      <p id="low-contrast" style="color: #c8c8c8; background: #ffffff">Hard to read text</p>
    </main>
  </body>
</html>`;

const CLEAN_PAGE = `<!doctype html>
<html lang="en">
  <head><title>Clean fixture</title></head>
  <body style="margin: 0; background: #ffffff; color-scheme: light">
    <main>
      <h1 style="color: #000000">Clean fixture</h1>
      <button type="button" style="width: 44px; height: 44px; color: #000000">Save</button>
      <p style="color: #111111; background: #ffffff">Easy to read text</p>
    </main>
  </body>
</html>`;

// A page with no h1: axe reports `page-has-heading-one` as a moderate best practice.
const MODERATE_ONLY_PAGE = `<!doctype html>
<html lang="en">
  <head><title>Moderate fixture</title></head>
  <body style="margin: 0; background: #ffffff; color-scheme: light">
    <main><p style="color: #111111">Easy to read text</p></main>
  </body>
</html>`;

test.describe("AC-3 the scan can fail (negative)", () => {
  for (const size of SCAN_WIDTHS) {
    test(`the helper throws on the faulty page at ${String(size.width)} px, naming button-name and color-contrast`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize(size);
      await page.setContent(FAULTY_PAGE);
      const failure = await expectNoBlockingViolations(page, "evidence fixture").then(
        () => undefined,
        (error: unknown) => error,
      );
      // The evidence test passes BECAUSE the helper throws (no test.fail marker, D-022/D-023).
      expect(failure, "the helper must throw on the faulty page").toBeInstanceOf(Error);
      const message = failure instanceof Error ? failure.message : "";
      await testInfo.attach("helper-output.txt", { body: message, contentType: "text/plain" });
      expect(message).toContain("button-name (critical)");
      expect(message).toContain("color-contrast (serious)");
      expect(message).toContain("#unnamed-button");
      expect(message).toContain("#low-contrast");
    });
  }

  test("a clean page passes the same helper", async ({ page }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.setContent(CLEAN_PAGE);
    const results = await expectNoBlockingViolations(page, "clean fixture");
    expect(blockingViolations(results)).toEqual([]);
  });

  test("a moderate violation is listed but does not fail the helper (severity filter)", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.setContent(MODERATE_ONLY_PAGE);
    const results = await scanPage(page);
    expect(results.violations.map((violation) => violation.id)).toContain("page-has-heading-one");
    expect(blockingViolations(results), describeViolations(results.violations)).toEqual([]);
    await expect(expectNoBlockingViolations(page, "moderate fixture")).resolves.toBeDefined();
  });
});
