import type { Locator, Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";

// Helpers shared by the NUT-15 QA shell specs (nut-15-qa-shell-layout, nut-15-qa-no-sideways-scroll).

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
