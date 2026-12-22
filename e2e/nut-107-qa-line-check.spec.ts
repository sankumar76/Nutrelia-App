import { expect, test } from "@playwright/test";
import { LINE } from "../tests/acceptance/nut-107/oracle";
import { GUEST_STATE, openLogin, openRegister } from "./support/auth";
import { allRequiredLineProblems, expectAllRequiredLine } from "./support/forms";
import { injectCss } from "./support/nut-16-qa";
import type { RouteEntry } from "./routes";

// NUT-107 QA, AC-7 (QLT-18) and the helper's other verdicts: the code under test is
// `allRequiredLineProblems` in e2e/support/forms.ts, called with QA's own fixtures, never trusted.
// Rendering checks, so all engines. docs/07-qa/NUT-107-test-cases.md section 4, AC-7 and AC4-03.

test.use({ storageState: GUEST_STATE });

const ROW: RouteEntry = {
  name: "QA fixture",
  path: "/qa-fixture",
  auth: false,
  requiredFields: ["Name"],
  allFieldsRequired: true,
};
const MIXED: RouteEntry = { ...ROW, allFieldsRequired: false };
const FIELD = `<label>Name<input aria-required="true" /></label>`;
const SR_ONLY =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0";

const lineIn = (style: string, wrapper = ""): string => {
  const p = `<p style="${style}">${LINE}</p>`;
  return `<form>${wrapper === "" ? p : `<div style="${wrapper}">${p}</div>`}${FIELD}</form>`;
};

const MUST_REJECT: ReadonlyArray<readonly [string, string]> = [
  ["F1 canonical sr-only", lineIn(SR_ONLY)],
  [
    "F2 sr-only with clip-path",
    lineIn("position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"),
  ],
  ["F3 1 x 1 px", lineIn("width:1px;height:1px;overflow:hidden")],
  ["F4 200 x 1 px", lineIn("width:200px;height:1px;overflow:hidden")],
  ["F5 1 x 20 px", lineIn("width:1px;height:20px;overflow:hidden")],
  [
    "F6 normal box, clip on position:absolute",
    lineIn("position:absolute;width:200px;height:20px;clip:rect(0,0,0,0)"),
  ],
  ["F7 normal box in a 1 px high clipping ancestor", lineIn("", "height:1px;overflow:hidden")],
  ["F8a display:none", lineIn("display:none")],
  ["F8b visibility:hidden", lineIn("visibility:hidden")],
  ["F8c hidden attribute", `<form><p hidden>${LINE}</p>${FIELD}</form>`],
  ["F9a scale(0)", lineIn("transform:scale(0)")],
  ["F9b font-size:0", lineIn("font-size:0")],
  ["F9c height:0", lineIn("height:0;overflow:hidden")],
  ["B0 0 x 0 px", lineIn("width:0;height:0;overflow:hidden")],
  ["B20x1 20 x 1 px", lineIn("width:20px;height:1px;overflow:hidden")],
  ["a clipping ancestor 1 px wide", lineIn("", "width:1px;overflow:hidden")],
  ["a clip-path on an ancestor", lineIn("", "clip-path:inset(50%)")],
];

for (const [name, html] of MUST_REJECT) {
  test(`AC7-01/02 rejected: ${name}`, async ({ page }) => {
    await page.setContent(html);
    expect((await allRequiredLineProblems(page, ROW)).length, name).toBeGreaterThan(0);
    await expect(expectAllRequiredLine(page, ROW)).rejects.toThrow(/all-required line/);
  });
}

const MUST_ACCEPT: ReadonlyArray<readonly [string, string]> = [
  ["F10 normal 14 px line", lineIn("font-size:14px")],
  ["F11 wrapped to three lines in a 100 px column", lineIn("font-size:14px", "width:100px")],
  [
    "a line in a taller clipping ancestor that shows all of it",
    lineIn("font-size:14px", "height:60px;overflow:hidden"),
  ],
  [
    "a line in a scrolling ancestor that shows all of it",
    lineIn("font-size:14px", "height:60px;overflow:auto"),
  ],
];

for (const [name, html] of MUST_ACCEPT) {
  test(`AC7-03 accepted (no false rejection): ${name}`, async ({ page }) => {
    await page.setContent(html);
    expect(await allRequiredLineProblems(page, ROW), name).toEqual([]);
  });
}

test("AC7-04 boundary: an unclipped 2 x 2 px box is accepted by the 'one px or less' rule (observation, not a fail)", async ({
  page,
}) => {
  await page.setContent(lineIn("width:2px;height:2px;overflow:visible"));
  const problems = await allRequiredLineProblems(page, ROW);
  test.info().annotations.push({
    type: "observation",
    description: `2 x 2 px unclipped box: ${problems.length === 0 ? "accepted (text overflows the box, unreadable)" : problems.join("; ")}`,
  });
});

for (const [name, open] of [
  ["Register", openRegister],
  ["Log in", openLogin],
] as const) {
  const row: RouteEntry = {
    name,
    path: name === "Register" ? "/register" : "/login",
    auth: false,
    requiredFields: ["Password"],
    allFieldsRequired: true,
  };

  test.describe(`${name}: the real line (AC7-05, F12)`, () => {
    test("F12 accepted as it is; the app's own sr-only class on the real line is reported, and clean again after removal", async ({
      page,
    }) => {
      await open(page);
      expect(await allRequiredLineProblems(page, row)).toEqual([]);
      const line = page.getByText(LINE, { exact: true });
      await line.evaluate((el) => {
        el.classList.add("sr-only");
      });
      const problems = await allRequiredLineProblems(page, row);
      expect(
        problems.length,
        "the helper reports an sr-only line on the real page",
      ).toBeGreaterThan(0);
      await line.evaluate((el) => {
        el.classList.remove("sr-only");
      });
      expect(await allRequiredLineProblems(page, row)).toEqual([]);
    });

    test("an injected clip-path rule on the real line is reported", async ({ page }) => {
      await open(page);
      await injectCss(page, `p:has(+ [data-slot="field"]) { clip-path: inset(50%); }`);
      expect((await allRequiredLineProblems(page, row)).join(" ")).toMatch(/clipped|1 px/);
    });

    test("an injected clip rule on the line's parent form wrapper that hides it is reported", async ({
      page,
    }) => {
      await open(page);
      await injectCss(page, `form { height: 1px; overflow: hidden; }`);
      expect((await allRequiredLineProblems(page, row)).length).toBeGreaterThan(0);
    });
  });
}

test.describe("AC7-06 gaps G1..G5: run and recorded, not asserted (observations for reviewer-quality)", () => {
  const GAPS: ReadonlyArray<readonly [string, string]> = [
    [
      "G1 off-screen, normal size (left:-9999px)",
      lineIn("position:absolute;left:-9999px;font-size:14px"),
    ],
    ["G2 opacity:0", lineIn("opacity:0;font-size:14px")],
    ["G3 transparent text colour", lineIn("color:transparent;font-size:14px")],
    [
      "G4 text-indent:-9999px in a clipping box",
      lineIn("text-indent:-9999px;overflow:hidden;font-size:14px;width:200px"),
    ],
    [
      "G5 aria-hidden=true on a visible line",
      lineIn("font-size:14px").replace("<p ", '<p aria-hidden="true" '),
    ],
  ];
  for (const [name, html] of GAPS) {
    test(name, async ({ page }) => {
      await page.setContent(html);
      const problems = await allRequiredLineProblems(page, ROW);
      test.info().annotations.push({
        type: "gap",
        description: `${name}: ${problems.length === 0 ? "NOT caught" : `caught (${problems.join("; ")})`}`,
      });
      expect(Array.isArray(problems)).toBe(true);
    });
  }
});

test.describe("AC7-10 the helper's existing verdicts are unchanged", () => {
  const CASES: ReadonlyArray<readonly [string, string, RegExp]> = [
    [
      "line inside role=alert",
      `<form><div role="alert"><p>${LINE}</p></div>${FIELD}</form>`,
      /live region or alert/,
    ],
    [
      "line inside aria-live",
      `<form><div aria-live="polite"><p>${LINE}</p></div>${FIELD}</form>`,
      /live region or alert/,
    ],
    ["line outside the form", `<p>${LINE}</p><form>${FIELD}</form>`, /not inside the form/],
    [
      "line after the first field",
      `<form>${FIELD}<p>${LINE}</p></form>`,
      /not above the first field/,
    ],
    ["line missing", `<form>${FIELD}</form>`, /0 times/],
    ["line twice", `<form><p>${LINE}</p><p>${LINE}</p>${FIELD}</form>`, /2 times/],
  ];
  for (const [name, html, expected] of CASES) {
    test(name, async ({ page }) => {
      await page.setContent(html);
      expect((await allRequiredLineProblems(page, ROW)).join(" ")).toMatch(expected);
    });
  }
});

test.describe("AC4-03 and AC7-09 what the helper cannot see (observations, recorded)", () => {
  test("AC4-03 a mixed form that shows the line is not reported (the check only runs for allFieldsRequired rows)", async ({
    page,
  }) => {
    await page.setContent(
      `<form><p>${LINE}</p><label>Name (optional)<input /></label><label>Email<input aria-required="true" /></label></form>`,
    );
    const problems = await allRequiredLineProblems(page, MIXED);
    test.info().annotations.push({
      type: "observation",
      description: `mixed form with the line: ${problems.length === 0 ? "NOT reported (R-10: the negative half of R-1 is not enforced by the registry)" : problems.join("; ")}`,
    });
    expect(problems).toEqual([]);
  });

  test("AC7-09 QLT-19: a hidden input before the first visible field", async ({ page }) => {
    await page.setContent(`<form><input type="hidden" name="t" /><p>${LINE}</p>${FIELD}</form>`);
    const problems = await allRequiredLineProblems(page, ROW);
    test.info().annotations.push({
      type: "observation",
      description: `QLT-19 hidden input first: ${problems.length === 0 ? "line accepted" : problems.join("; ")}`,
    });
    // The first-field query matches the hidden input, so a line AFTER it counts as "above" nothing.
    expect(Array.isArray(problems)).toBe(true);
  });
});
