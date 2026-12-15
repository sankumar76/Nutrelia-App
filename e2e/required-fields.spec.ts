import { expect, test } from "@playwright/test";
import { R1_ARIA_GAP_PATHS, R1_LINE_GAP_PATHS, ROUTES, type RouteEntry } from "./routes";
import {
  ALL_REQUIRED_LINE,
  allRequiredLineProblems,
  expectAllRequiredLine,
  expectAriaRequired,
  requiredFieldProblems,
} from "./support/forms";
import { contextOptionsFor, openRoute } from "./support/registry";

// NUT-16 accessibility rule for every form (UX spec 4.5 R-1, condition C58): each required input
// exposes `aria-required="true"`, and an all-required form states it once in visible text. The rows
// that have a form list their required inputs in e2e/routes.ts, so a new form is covered by adding
// `requiredFields` to its row, and it must meet the rule from the start.
//
// KNOWN GAP, the one sanctioned expected failure of the suite: Register and Log in do not do this yet
// (NUT-19 QA OBS-1). The code change is NUT-107 (STORY-02.12, hard limit G8) for the line and NUT-108
// for `aria-required`; it is not part of NUT-16. Only the paths in `R1_ARIA_GAP_PATHS` and
// `R1_LINE_GAP_PATHS` (e2e/routes.ts) are marked `test.fail`, one set per rule so each flips on its
// own; when a form is fixed its test passes unexpectedly and fails the run until the path is removed.

const FORM_ROWS = ROUTES.filter((route) => (route.requiredFields ?? []).length > 0);

test("the registry has form rows to check", () => {
  expect(FORM_ROWS.length).toBeGreaterThan(0);
});

for (const route of FORM_ROWS) {
  test.describe(`R-1 required fields: ${route.name}`, () => {
    test.use(contextOptionsFor(route));

    test("every required input named by the row is on the page exactly once", async ({ page }) => {
      await openRoute(page, route);
      expect((await requiredFieldProblems(page, route)).absent).toEqual([]);
    });

    test("every required input exposes aria-required", async ({ page }) => {
      test.fail(
        R1_ARIA_GAP_PATHS.has(route.path),
        "UX 4.5 R-1 gap: aria-required, NUT-108 / NUT-107 (C58), hard limit G8",
      );
      await openRoute(page, route);
      await expectAriaRequired(page, route);
    });

    test("an all-required form says so once, visibly, above its first field", async ({ page }) => {
      test.skip(route.allFieldsRequired !== true, "the form has optional fields");
      test.fail(
        R1_LINE_GAP_PATHS.has(route.path),
        "UX 4.5 R-1 gap: the all-required line, NUT-107 (STORY-02.12, C58), hard limit G8",
      );
      await openRoute(page, route);
      await expectAllRequiredLine(page, route);
    });
  });
}

test.describe("R-1 the check can fail (negative)", () => {
  const row: RouteEntry = {
    name: "Fixture",
    path: "/fixture",
    auth: false,
    requiredFields: ["Name", "Email"],
    allFieldsRequired: true,
  };

  test("an unmarked input is reported by name, and a line inside an alert is reported", async ({
    page,
  }) => {
    await page.setContent(`<form>
      <div role="alert"><p>${ALL_REQUIRED_LINE}</p></div>
      <label>Name<input aria-required="true" /></label>
      <label>Email<input /></label>
    </form>`);
    expect((await requiredFieldProblems(page, row)).unmarked).toEqual(["Email"]);
    expect(await allRequiredLineProblems(page, row)).toEqual([
      "the all-required line sits inside a live region or alert",
    ]);
    await expect(expectAriaRequired(page, row)).rejects.toThrow(/aria-required/);
  });

  test("a missing input and a missing line are reported", async ({ page }) => {
    await page.setContent(`<form><label>Name<input aria-required="true" /></label></form>`);
    expect((await requiredFieldProblems(page, row)).absent).toEqual(["Email (0 found)"]);
    expect(await allRequiredLineProblems(page, row)).toEqual([
      `"${ALL_REQUIRED_LINE}" is on the page 0 times, not once`,
    ]);
  });

  test("a hidden line is reported", async ({ page }) => {
    await page.setContent(
      `<form><p hidden>${ALL_REQUIRED_LINE}</p><label>Name<input /></label></form>`,
    );
    expect(await allRequiredLineProblems(page, row)).toEqual([
      `"${ALL_REQUIRED_LINE}" is not visible`,
    ]);
  });

  test("a line outside the form, or after the first field, is reported", async ({ page }) => {
    await page.setContent(
      `<p>${ALL_REQUIRED_LINE}</p><form><label>Name<input aria-required="true" /></label></form>`,
    );
    expect(await allRequiredLineProblems(page, row)).toEqual([
      "the all-required line is not inside the form",
    ]);
    await page.setContent(
      `<form><label>Name<input aria-required="true" /></label><p>${ALL_REQUIRED_LINE}</p></form>`,
    );
    expect(await allRequiredLineProblems(page, row)).toEqual([
      "the all-required line is not above the first field",
    ]);
  });

  test("a form that follows the convention passes both checks", async ({ page }) => {
    await page.setContent(`<form>
      <p>${ALL_REQUIRED_LINE}</p>
      <label>Name<input aria-required="true" /></label>
      <label>Email<input aria-required="true" /></label>
    </form>`);
    await expectAriaRequired(page, row);
    await expectAllRequiredLine(page, row);
  });

  test("a form with optional fields needs no line", async ({ page }) => {
    await page.setContent(
      `<form><label>Name<input aria-required="true" /></label><label>Nickname (optional)<input /></label></form>`,
    );
    const mixed: RouteEntry = {
      name: "Mixed",
      path: "/mixed",
      auth: false,
      requiredFields: ["Name"],
    };
    await expectAriaRequired(page, mixed);
    await expectAllRequiredLine(page, mixed);
  });
});
