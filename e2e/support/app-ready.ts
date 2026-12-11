import type { Page } from "@playwright/test";

// Shared by the specs that used to wait for `networkidle` (C35, GitHub issue #42). Playwright
// discourages `networkidle`, and on Firefox it sometimes never settled within the timeout on a page
// that had finished loading (Next.js keeps issuing background requests). The `load` event plus a
// positive "the app booted" signal waits for the same thing without depending on the network being
// quiet.

/**
 * Waits for the `load` event, then until the Next.js client has booted (`window.next.version`)
 * and React has attached to the server-rendered DOM (it puts `__reactFiber$...` on hydrated
 * nodes). Works for any route, including the 404 page, which has no buttons.
 */
export async function waitForAppReady(page: Page): Promise<void> {
  await page.waitForLoadState("load");
  await page.waitForFunction(
    () =>
      (window as unknown as { next?: { version?: string } }).next?.version !== undefined &&
      [...document.body.querySelectorAll("*")].some((node) =>
        Object.keys(node).some((key) => key.startsWith("__reactFiber$")),
      ),
  );
}
