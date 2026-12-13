import type { Page } from "@playwright/test";

// The sideways-scroll measure (NFR-06). It reads `<html>`, not `<body>`, so a classic scrollbar does
// not distort it, and it also reports a page that hides its overflow with `overflow-x: hidden` or
// `clip` on `<html>` or `<body>`, which would turn the symptom off without fixing the layout.

const SETTLE_MS = 100;

export interface OverflowReport {
  readonly scrollWidth: number;
  readonly clientWidth: number;
  /** `scrollWidth - clientWidth`: more than 0 is a page that scrolls sideways. */
  readonly overflow: number;
  /** The elements (`html`, `body`) whose computed `overflow-x` hides content instead of scrolling. */
  readonly hiddenBy: readonly string[];
}

async function readOnce(page: Page): Promise<OverflowReport> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const hides = (element: Element): boolean => {
      const value = getComputedStyle(element).overflowX;
      return value === "hidden" || value === "clip";
    };
    return {
      scrollWidth: root.scrollWidth,
      clientWidth: root.clientWidth,
      overflow: root.scrollWidth - root.clientWidth,
      hiddenBy: [...(hides(root) ? ["html"] : []), ...(hides(document.body) ? ["body"] : [])],
    };
  });
}

/**
 * Measures twice, 100 ms apart, and returns the worse reading, so a layout that is still settling
 * (late font, late image) is not reported on a lucky frame.
 */
export async function measureOverflow(page: Page): Promise<OverflowReport> {
  const first = await readOnce(page);
  await page.waitForTimeout(SETTLE_MS);
  const second = await readOnce(page);
  return second.overflow >= first.overflow ? second : first;
}

/** A sentence for a failing report, or `undefined` when the page is fine. */
export function overflowProblem(report: OverflowReport): string | undefined {
  if (report.hiddenBy.length > 0) {
    return `${report.hiddenBy.join(" and ")} hides sideways overflow (overflow-x hidden or clip)`;
  }
  if (report.overflow > 0) {
    return `scrollWidth ${String(report.scrollWidth)} exceeds clientWidth ${String(report.clientWidth)} by ${String(report.overflow)} px`;
  }
  return undefined;
}
