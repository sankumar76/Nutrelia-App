import { expect, test } from "@playwright/test";
import { ROUTES, type RouteEntry } from "./routes";
import {
  ALL_REQUIRED_LINE,
  expectRequiredConvention,
  requiredFieldProblems,
} from "./support/forms";
import { contextOptionsFor, openRoute } from "./support/registry";

// NUT-16 accessibility rule for every form (UX spec 4.5 R-1, condition C58): each required input
// exposes `aria-required="true"`, and an all-required form states it once in visible text. The rows
// that have a form list their required inputs in e2e/routes.ts, so a new form is covered by adding
// `requiredFields` to its row.
//
// KNOWN GAP: the auth forms do not set `aria-required` yet and show no "All fields are required."
// line (NUT-19 QA OBS-1). The code change is a separate Sev-4 follow-up, not part of NUT-16. Until it
// lands the convention check is expected to fail (`test.fail`), which keeps the rule in the suite
// and makes the follow-up flip it: when the code is fixed the test "passes unexpectedly" and fails
// the run until `R1_GAP_OPEN` is set to false here.
const R1_GAP_OPEN = true;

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

    test("required inputs expose aria-required and an all-required form says so once", async ({
      page,
    }) => {
      test.fail(R1_GAP_OPEN, "UX 4.5 R-1 code change is a separate Sev-4 follow-up (C58)");
      await openRoute(page, route);
      await expectRequiredConvention(page, route);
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

  test("an unmarked input and a line inside an alert are reported by name", async ({ page }) => {
    await page.setContent(`<form>
      <div role="alert"><p>${ALL_REQUIRED_LINE}</p></div>
      <label>Name<input aria-required="true" /></label>
      <label>Email<input /></label>
    </form>`);
    const problems = await requiredFieldProblems(page, row);
    expect(problems.unmarked).toEqual(["Email"]);
    expect(problems.line).toEqual([`"${ALL_REQUIRED_LINE}" sits inside a live region or alert`]);
    await expect(expectRequiredConvention(page, row)).rejects.toThrow(/aria-required/);
  });

  test("a missing line and a missing input are reported", async ({ page }) => {
    await page.setContent(`<form><label>Name<input aria-required="true" /></label></form>`);
    const problems = await requiredFieldProblems(page, row);
    expect(problems.absent).toEqual(["Email (0 found)"]);
    expect(problems.line).toEqual([`"${ALL_REQUIRED_LINE}" is on the page 0 times, not once`]);
  });

  test("a form that follows the convention passes the same check", async ({ page }) => {
    await page.setContent(`<form>
      <p>${ALL_REQUIRED_LINE}</p>
      <label>Name<input aria-required="true" /></label>
      <label>Email<input aria-required="true" /></label>
    </form>`);
    await expectRequiredConvention(page, row);
  });

  test("a form with optional fields needs no line", async ({ page }) => {
    await page.setContent(
      `<form><label>Name<input aria-required="true" /></label><label>Nickname (optional)<input /></label></form>`,
    );
    await expectRequiredConvention(page, {
      name: "Mixed",
      path: "/mixed",
      auth: false,
      requiredFields: ["Name"],
    });
  });
});
