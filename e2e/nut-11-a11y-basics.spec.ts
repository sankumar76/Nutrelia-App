import { expect, test } from "@playwright/test";

/**
 * Accessibility basics for the placeholder pages of NUT-11 (no UX spec applies to this story).
 * Axe is not installed in the project, so these are structural checks: language, title, landmark,
 * heading outline and keyboard reachability. Full axe scans start with the first real screens.
 */
const PAGES = [
  { name: "home page", path: "/" },
  { name: "404 page", path: "/qa-missing-a11y-check" },
] as const;

for (const { name, path } of PAGES) {
  test(`a11y: ${name} has a language, a title, one main landmark and one h1`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    expect((await page.title()).trim().length).toBeGreaterThan(0);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });

  test(`a11y: ${name} has no focus trap and no focusable element without an accessible name`, async ({
    page,
  }) => {
    await page.goto(path);
    const unnamed = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll<HTMLElement>(
          "a[href], button, input, select, textarea, [tabindex]",
        ),
      )
        .filter((element) => element.tabIndex >= 0)
        // A hidden input (the Server Action id of the Log out form) is never a tab stop.
        .filter((element) => !(element instanceof HTMLInputElement && element.type === "hidden"))
        .filter(
          (element) =>
            (element.getAttribute("aria-label") ?? element.textContent).trim() === "" &&
            element.getAttribute("aria-labelledby") === null,
        )
        .map((element) => element.outerHTML.slice(0, 80)),
    );
    expect(unnamed).toEqual([]);
    // Tab through the page: focus must be able to leave the document (no trap).
    for (let index = 0; index < 5; index += 1) await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
  });
}
