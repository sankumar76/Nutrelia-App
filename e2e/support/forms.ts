import { expect, type Page } from "@playwright/test";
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
 * the page once, visible, inside the form, above the first field, and not in a live region or alert.
 */
export async function allRequiredLineProblems(page: Page, route: RouteEntry): Promise<string[]> {
  if (route.allFieldsRequired !== true) return [];
  const line = page.getByText(ALL_REQUIRED_LINE, { exact: true });
  const found = await line.count();
  if (found !== 1) {
    return [`"${ALL_REQUIRED_LINE}" is on the page ${String(found)} times, not once`];
  }
  if (!(await line.isVisible())) return [`"${ALL_REQUIRED_LINE}" is not visible`];
  return line.evaluate((element) => {
    const problems: string[] = [];
    // Playwright's `isVisible()` counts any non-empty box, so a screen-reader-only line (`sr-only`:
    // a 1 x 1 px, clipped box) passes it (QLT-18). The rule needs text a sighted user can read:
    // a box wider and higher than 1 px that no clip of its own or of an ancestor hides.
    const ownBox = element.getBoundingClientRect();
    if (ownBox.width <= 1 || ownBox.height <= 1) {
      problems.push("has a box of 1 px or less (screen-reader-only text)");
    } else {
      for (let node: Element | null = element; node !== null; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.clipPath !== "none" || style.getPropertyValue("clip") !== "auto") {
          problems.push("is clipped (clip or clip-path)");
          break;
        }
        const clipsChildren = [style.overflowX, style.overflowY].some(
          (value) => value !== "visible",
        );
        if (node !== element && clipsChildren) {
          const frame = node.getBoundingClientRect();
          const shownWidth =
            Math.min(ownBox.right, frame.right) - Math.max(ownBox.left, frame.left);
          const shownHeight =
            Math.min(ownBox.bottom, frame.bottom) - Math.max(ownBox.top, frame.top);
          if (shownWidth < ownBox.width - 1 || shownHeight < ownBox.height - 1) {
            problems.push("is clipped by an ancestor");
            break;
          }
        }
      }
    }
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
    return problems.map((problem) => `the all-required line ${problem}`);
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
