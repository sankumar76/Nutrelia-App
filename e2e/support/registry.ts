import type { Page } from "@playwright/test";
import type { RouteEntry } from "../routes";
import { waitForAppReady } from "./app-ready";
import { DEFAULT_VIEWPORT, type ViewportSize } from "./viewports";

// Opens a registry route and refuses to go on unless it is the page the row describes. A typo, a
// 500, or a signed-in route that redirected to Log in because the session died would otherwise be
// measured and scanned as if it were the screen, and pass (QA OQ-4). It does not click, type or
// change any state.

/** A clean context for guest rows; signed-in rows keep the project's default context (the saved session). */
export function contextOptionsFor(route: RouteEntry): {
  storageState?: { cookies: []; origins: [] };
} {
  return route.auth ? {} : { storageState: { cookies: [], origins: [] } };
}

/** The test title for one row and width, e.g. `Diary at 360 px`. */
export function titleFor(route: RouteEntry, size: ViewportSize, suffix = ""): string {
  return `${route.name} at ${String(size.width)} px${suffix}`;
}

/**
 * Goes to the row's path at `size`, checks the HTTP status and the final path, then waits for
 * hydration (`waitForAppReady`, never `networkidle`: C35) and for the fonts, which change the text
 * width. Throws an Error that names the row.
 */
export async function openRoute(
  page: Page,
  route: RouteEntry,
  size: ViewportSize = DEFAULT_VIEWPORT,
): Promise<void> {
  await page.setViewportSize(size);
  const response = await page.goto(route.path);
  const expectedStatus = route.status ?? 200;
  if (response === null || response.status() !== expectedStatus) {
    throw new Error(
      `${route.name} (${route.path}): expected HTTP ${String(expectedStatus)}, got ${String(response?.status())}`,
    );
  }
  expectPath(page, route, "ended on");
  await waitForAppReady(page);
  await page.evaluate(() => document.fonts.ready);
  // A client-side redirect after hydration (an auth guard, `router.replace`) would otherwise be
  // measured and scanned as the row (QLT-04).
  expectPath(page, route, "moved after hydration to");
}

function expectPath(page: Page, route: RouteEntry, verb: string): void {
  const expectedPath = route.finalPath ?? route.path;
  const finalPath = new URL(page.url()).pathname;
  if (finalPath !== expectedPath) {
    throw new Error(
      `${route.name} (${route.path}): ${verb} ${finalPath}, expected ${expectedPath}`,
    );
  }
}
