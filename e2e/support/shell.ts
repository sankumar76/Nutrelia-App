import { expect, type Locator, type Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";

// Shared by the NUT-15 app-shell specs (layout, pages, preview banner). Widths come from UX
// section 4.3: phone below 768 px, tablet 768 to 1023 px, website from 1024 px.

export const DIARY = "/diary/2026-11-18";
export const SIDEBAR_COOKIE = "sidebar_state";
export const SIDE_MENU_EXPANDED_PX = 224;
export const SIDE_MENU_RAIL_PX = 64;
export const BOTTOM_BAR_PX = 64;

export const WIDTHS = {
  phone360: { width: 360, height: 740 },
  phone767: { width: 767, height: 900 },
  tablet768: { width: 768, height: 900 },
  tablet1023: { width: 1023, height: 800 },
  site1024: { width: 1024, height: 800 },
  site1440: { width: 1440, height: 900 },
} as const;

/** The menu wrapper, whose width is the menu's width because the menu sits in the page flow. */
export function sideMenu(page: Page): Locator {
  return page.locator('[data-slot="sidebar"]');
}

export function bottomBar(page: Page): Locator {
  return page.locator("[data-bottom-bar]");
}

export async function widthOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element has no box (hidden?)");
  return Math.round(box.width);
}

export async function cookieValue(page: Page): Promise<string | undefined> {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name === SIDEBAR_COOKIE)?.value;
}

export async function openDiary(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(DIARY);
  await waitForAppReady(page);
}

/**
 * Waits until a shell label has its tooltip. The tooltip code is fetched after hydration (PRF-02),
 * and the trigger is swapped in when it arrives, so a `focus()` made before that would be lost with
 * the old element. Radix puts `data-state` on its trigger, which is the signal that it is live.
 */
export async function expectTooltipLive(trigger: Locator): Promise<void> {
  await expect(trigger).toHaveAttribute("data-state", /^(closed|delayed-open|instant-open)$/);
}

/**
 * The tooltip that names the Diary item on the rail. A tooltip that was just closed (the menu
 * button's) can stay in the page for its exit animation, so a plain `getByRole("tooltip")`
 * may find two; this one asks for the one that carries the Diary label.
 */
export function railTooltip(page: Page): Locator {
  return page.getByRole("tooltip").filter({ hasText: "Diary" });
}

/**
 * Holds back the lazily loaded tooltip code: the page loads as usual, but the chunk that contains
 * the Radix tooltip is not delivered until `release()`. `requested()` counts the times the browser
 * has asked for it, which happens right after hydration from 768 px.
 */
export async function holdTooltipChunk(
  page: Page,
): Promise<{ requested: () => number; release: () => void }> {
  let asked = 0;
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("tooltip-content")) {
      asked += 1;
      await gate;
    }
    await route.fulfill({ response, body });
  });
  return { requested: () => asked, release };
}
