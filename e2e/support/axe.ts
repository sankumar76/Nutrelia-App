import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

// Types come from the declared package, not from its transitive `axe-core` (no extra dependency).
type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>;
type Result = AxeResults["violations"][number];

// The one axe call every accessibility spec uses (NFR-05, WCAG 2.2 AA). It runs the WCAG A, AA and
// 2.2 AA rules plus axe's best practices over the WHOLE page: it never disables a rule and never
// narrows the scan with include or exclude. Only `serious` and `critical` violations fail
// (the AC); the full result is returned so the caller can attach it and nothing is hidden.

export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const BLOCKING = new Set(["serious", "critical"]);
const SETTLE_TIMEOUT_MS = 5_000;
const MAX_NODES_LISTED = 5;
const MAX_HTML_CHARS = 140;

/** Waits for the fonts and for every animation to end, so no colour is read mid-fade. */
export async function settleForScan(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, {
    timeout: SETTLE_TIMEOUT_MS,
  });
}

/** Runs axe on the page as it is now. */
export async function scanPage(page: Page): Promise<AxeResults> {
  await settleForScan(page);
  return new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
}

/** The violations that fail a scan: `serious` and `critical`. */
export function blockingViolations(results: AxeResults): Result[] {
  return results.violations.filter(
    (violation) =>
      violation.impact !== undefined && violation.impact !== null && BLOCKING.has(violation.impact),
  );
}

/** One line per rule with its impact, then the offending nodes (selector and markup). */
export function describeViolations(violations: readonly Result[]): string {
  return violations
    .map((violation) => {
      const nodes = violation.nodes
        .slice(0, MAX_NODES_LISTED)
        .map((node) => `    ${node.target.join(" ")}  ${node.html.slice(0, MAX_HTML_CHARS)}`);
      const more = violation.nodes.length - MAX_NODES_LISTED;
      return [
        `- ${violation.id} (${String(violation.impact)}): ${violation.help}`,
        ...nodes,
        ...(more > 0 ? [`    ... and ${String(more)} more`] : []),
      ].join("\n");
    })
    .join("\n");
}

/**
 * Scans the page and throws, naming every rule and node, when there is any serious or critical
 * violation. Returns the full results otherwise, for the caller to attach.
 */
export async function expectNoBlockingViolations(page: Page, label: string): Promise<AxeResults> {
  const results = await scanPage(page);
  const blocking = blockingViolations(results);
  if (blocking.length > 0) {
    throw new Error(
      `axe: ${String(blocking.length)} serious or critical violation(s) on ${label}\n${describeViolations(blocking)}`,
    );
  }
  return results;
}
