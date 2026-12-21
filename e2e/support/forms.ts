import { expect, type Locator, type Page } from "@playwright/test";
import type { RouteEntry } from "../routes";

// The required-field convention of UX spec 4.5 R-1 (WCAG 2.2 SC 3.3.2, 1.3.1, 4.1.2): every
// required input exposes `aria-required="true"` (not native `required`: the forms are `noValidate`),
// and a form whose fields are all required says so once, in visible text that is not a live region.
// Measured from the page; the labels come from the registry row (`requiredFields`).

/** The one visible line an all-required form shows above its first field (UX 4.5 R-1). */
export const ALL_REQUIRED_LINE = "All fields are required.";

export interface RequiredFieldProblems {
  /** Labels that do not name exactly one input: the row is wrong, not the convention. */
  readonly absent: readonly string[];
  /** Required inputs without `aria-required="true"`. */
  readonly unmarked: readonly string[];
}

/** Reads the open page against the row's `requiredFields`. */
export async function requiredFieldProblems(
  page: Page,
  route: RouteEntry,
): Promise<RequiredFieldProblems> {
  const absent: string[] = [];
  const unmarked: string[] = [];
  for (const label of route.requiredFields ?? []) {
    const input = page.getByLabel(label, { exact: true });
    const found = await input.count();
    if (found !== 1) {
      absent.push(`${label} (${String(found)} found)`);
    } else if ((await input.getAttribute("aria-required")) !== "true") {
      unmarked.push(label);
    }
  }
  return { absent, unmarked };
}

/**
 * What is wrong with the all-required line (nothing when the row does not need it): it must be on
 * the page once, readable, inside the form, above the first field, and not in a live region or alert.
 */
export async function allRequiredLineProblems(page: Page, route: RouteEntry): Promise<string[]> {
  if (route.allFieldsRequired !== true) return [];
  const line = page.getByText(ALL_REQUIRED_LINE, { exact: true });
  const found = await line.count();
  if (found !== 1) {
    return [`"${ALL_REQUIRED_LINE}" is on the page ${String(found)} times, not once`];
  }
  if (!(await line.isVisible())) return [`"${ALL_REQUIRED_LINE}" is not visible`];
  const problems = [
    ...(await lineReadabilityProblems(line)),
    ...(await linePlacementProblems(line)),
  ];
  return problems.map((problem) => `the all-required line ${problem}`);
}

/**
 * Whether a sighted user can read the line. Playwright's `isVisible()` counts any non-empty box, so
 * a screen-reader-only line (`sr-only`: a 1 x 1 px, clipped box) passes it (QLT-18). The rule needs
 * a box wider and higher than 1 px that no clip of its own or of an ancestor hides. The callback
 * runs in the browser and cannot call outer helpers, so it stays in one piece.
 */
function lineReadabilityProblems(line: Locator): Promise<string[]> {
  return line.evaluate((element) => {
    const box = element.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) {
      return ["has a box of 1 px or less (screen-reader-only text)"];
    }
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.clipPath !== "none" || style.getPropertyValue("clip") !== "auto") {
        return ["is clipped (clip or clip-path)"];
      }
      if (node === element || [style.overflowX, style.overflowY].every((v) => v === "visible")) {
        continue;
      }
      const frame = node.getBoundingClientRect();
      const shownWidth = Math.min(box.right, frame.right) - Math.max(box.left, frame.left);
      const shownHeight = Math.min(box.bottom, frame.bottom) - Math.max(box.top, frame.top);
      if (shownWidth < box.width - 1 || shownHeight < box.height - 1) {
        return ["is clipped by an ancestor"];
      }
    }
    return [];
  });
}

/** Where the line sits: not in a live region or alert, inside the form, above its first field. */
function linePlacementProblems(line: Locator): Promise<string[]> {
  return line.evaluate((element) => {
    const problems: string[] = [];
    if (element.closest('[aria-live], [role="alert"], [role="status"]') !== null) {
      problems.push("sits inside a live region or alert");
    }
    const form = element.closest("form");
    if (form === null) {
      problems.push("is not inside the form");
    } else {
      const first = form.querySelector("input, select, textarea");
      const above =
        first === null ||
        (element.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      if (!above) problems.push("is not above the first field");
    }
    return problems;
  });
}

/** Fails, naming the row, unless every required input exposes `aria-required="true"`. */
export async function expectAriaRequired(page: Page, route: RouteEntry): Promise<void> {
  const { unmarked } = await requiredFieldProblems(page, route);
  expect(unmarked, `${route.name}: required inputs without aria-required="true"`).toEqual([]);
}

/** Fails, naming the row, unless an all-required form states it once, as UX 4.5 R-1 says. */
export async function expectAllRequiredLine(page: Page, route: RouteEntry): Promise<void> {
  expect(
    await allRequiredLineProblems(page, route),
    `${route.name}: the all-required line`,
  ).toEqual([]);
}
