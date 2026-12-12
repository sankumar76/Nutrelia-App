import type { Locator, Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";

// Helpers shared by the NUT-15 QA shell specs (shell-layout, no-sideways-scroll, banner-cookie, csp-render, keyboard-a11y).

export const DIARY = "/diary/2026-11-18";
export const THEMES = ["light", "dark"] as const;

export const sideMenu = (page: Page): Locator => page.locator('[data-slot="sidebar"]');
export const bottomBar = (page: Page): Locator => page.locator("[data-bottom-bar]");
export const header = (page: Page): Locator => page.locator("header");
export const toggle = (page: Page): Locator => header(page).getByRole("button", { name: /menu/i });

export async function open(
  page: Page,
  width: number,
  height = 900,
  path = DIARY,
  theme: (typeof THEMES)[number] = "light",
): Promise<void> {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await waitForAppReady(page);
}

/** `open` at the 800 px viewport height the keyboard and CSP specs use, with the path before the theme. */
export function openPage(
  page: Page,
  width: number,
  path = DIARY,
  theme: (typeof THEMES)[number] = "light",
): Promise<void> {
  return open(page, width, 800, path, theme);
}

export async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox();
  if (found === null) throw new Error("no box: the element is not rendered");
  return found;
}

export async function noSidewaysScroll(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const problems: string[] = [];
    if (root.scrollWidth > root.clientWidth)
      problems.push(`html ${String(root.scrollWidth)}>${String(root.clientWidth)}`);
    if (document.body.scrollWidth > window.innerWidth) problems.push("body wider than window");
    return problems.join("; ");
  });
}

/**
 * Counts the 404 documents the page loads and the failed sub-resources. Chromium itself logs one
 * "Failed to load resource ... 404" console error for every 404 document (the unknown URL and the
 * bad date answer 404 by design); a 404 or 5xx for anything that is not a document is a failure.
 */
export function watchResponses(page: Page): {
  readonly documents404: () => number;
  readonly subresourceFailures: () => string[];
} {
  let documents404 = 0;
  const failures: string[] = [];
  page.on("response", (response) => {
    const status = response.status();
    if (response.request().resourceType() === "document") {
      if (status === 404) documents404++;
    } else if (status >= 400) {
      failures.push(`${String(status)} ${response.url()}`);
    }
  });
  return { documents404: () => documents404, subresourceFailures: () => failures };
}

/** The console lines left after removing one browser 404 note per 404 document. */
export function withoutDocument404Notes(logged: readonly string[], documents404: number): string[] {
  let budget = documents404;
  return logged.filter((line) => {
    if (budget > 0 && /Failed to load resource.*404/.test(line)) {
      budget--;
      return false;
    }
    return true;
  });
}

/**
 * A waitForURL predicate for "a Diary day other than the one we left". A bare /diary/<date> pattern
 * is already true on the page the click starts from, so the test raced the navigation (Firefox).
 */
export function leftDay(from: string): (url: URL) => boolean {
  return (url) => /^\/diary\/\d{4}-\d{2}-\d{2}$/.test(url.pathname) && !url.pathname.endsWith(from);
}
