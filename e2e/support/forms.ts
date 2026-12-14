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
  /** What is wrong with the all-required line (none when the row does not need it). */
  readonly line: readonly string[];
}

/** Reads the open page against the row's `requiredFields` and `allFieldsRequired`. */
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
  return { absent, unmarked, line: await allRequiredLineProblems(page, route) };
}

async function allRequiredLineProblems(page: Page, route: RouteEntry): Promise<string[]> {
  if (route.allFieldsRequired !== true) return [];
  const line = page.getByText(ALL_REQUIRED_LINE, { exact: true });
  const found = await line.count();
  if (found !== 1)
    return [`"${ALL_REQUIRED_LINE}" is on the page ${String(found)} times, not once`];
  const inLiveRegion = await line.evaluate(
    (element) => element.closest('[aria-live], [role="alert"], [role="status"]') !== null,
  );
  return inLiveRegion ? [`"${ALL_REQUIRED_LINE}" sits inside a live region or alert`] : [];
}

/** Fails, naming the row, unless the page follows UX 4.5 R-1. */
export async function expectRequiredConvention(page: Page, route: RouteEntry): Promise<void> {
  const { unmarked, line } = await requiredFieldProblems(page, route);
  expect(unmarked, `${route.name}: required inputs without aria-required="true"`).toEqual([]);
  expect(line, `${route.name}: the all-required line`).toEqual([]);
}
