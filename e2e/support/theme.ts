import { expect, type Page } from "@playwright/test";
import { DARK_BG, LIGHT_BG } from "./gallery";

// Theme helpers. The app follows the system setting (next-themes, UX section 7), so a test picks a
// theme with Playwright's colour-scheme emulation: `test.use({ colorScheme })` for the whole
// describe (right from the first paint) or `page.emulateMedia({ colorScheme })` inside a test.

export const SCHEMES = ["light", "dark"] as const;
export type Scheme = (typeof SCHEMES)[number];

/** The body background each theme must paint (`--bg`). */
const EXPECTED_BG: Record<Scheme, string> = { light: LIGHT_BG, dark: DARK_BG };

/**
 * Fails unless the page really painted `scheme`. A scan labelled "dark" that ran in light would
 * pass for the wrong reason, so every themed spec calls this before it measures.
 */
export async function expectSchemeApplied(page: Page, scheme: Scheme): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor), {
      message: `the page paints the ${scheme} theme`,
    })
    .toBe(EXPECTED_BG[scheme]);
}
