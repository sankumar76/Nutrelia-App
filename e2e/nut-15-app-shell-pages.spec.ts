import { expect, test, type Page } from "@playwright/test";
import { DIARY_PATH } from "./routes";
import { waitForAppReady } from "./support/app-ready";
import {
  bottomBar,
  expectTooltipLive,
  holdTooltipChunk,
  openDiary,
  sideMenu,
} from "./support/shell";
import { WIDTHS } from "./support/viewports";

// NUT-15 (DS-01): the Diary page (AC-4), not found (AC-5), keyboard and focus (AC-7), in a real
// browser on a production build. The menu and its widths are in nut-15-app-shell-layout.spec.ts.

const TODAY_PATH = /^\/diary\/\d{4}-\d{2}-\d{2}$/;
/** The same day as a full URL, which is what `toHaveURL` matches against. */
const TODAY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

test.describe("AC-4 the Diary page", () => {
  test("the date is the H1 and the page says nothing is logged", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("18 Nov 2026");
    await expect(page.getByText("Nothing is logged for this day yet.")).toBeVisible();
    await expect(page).toHaveTitle("Diary: 18 Nov 2026 | Nutrelia");
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("main button, main input, main a")).toHaveCount(0);
  });

  test("/diary and / open today's Diary, with the security headers on the redirect", async ({
    request,
  }) => {
    for (const path of ["/", "/diary"]) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(307);
      expect(response.headers()["location"], path).toMatch(TODAY_PATH);
      expect(response.headers()["content-security-policy"], path).toContain("style-src-attr");
      expect(response.headers()["x-content-type-options"], path).toBe("nosniff");
    }
  });

  test("every Diary link in the shell already points at today's Diary, so a click needs no redirect (PRF-04)", async ({
    page,
    request,
  }) => {
    const redirect = await request.get("/diary", { maxRedirects: 0 });
    const today = redirect.headers()["location"];
    expect(today).toMatch(TODAY_PATH);

    await openDiary(page, WIDTHS.site1440);
    const sideLinks = sideMenu(page).getByRole("link");
    await expect(sideLinks).toHaveCount(2); // logo and Diary
    for (const link of await sideLinks.all())
      await expect(link).toHaveAttribute("href", today ?? "");

    await openDiary(page, WIDTHS.phone360);
    await expect(bottomBar(page).getByRole("link", { name: "Diary", exact: true })).toHaveAttribute(
      "href",
      today ?? "",
    );
    await expect(page.getByRole("banner").getByRole("link")).toHaveAttribute("href", today ?? "");
  });

  test("the menu stays current on a valid date from another day", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await page.goto("/diary/2024-02-29");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("29 Feb 2024");
    await expect(sideMenu(page).getByRole("link", { name: "Diary", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

test.describe("AC-5 not found", () => {
  for (const bad of ["not-a-date", "2026-13-45", "2026-02-29", "0000-01-01", "10000-01-01"]) {
    test(`a bad date (${bad}) answers 404 inside the shell, without repeating the address`, async ({
      page,
    }) => {
      await page.setViewportSize(WIDTHS.site1440);
      const response = await page.goto(`/diary/${bad}`);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "We could not find that page",
      );
      await expect(page).toHaveTitle("Page not found | Nutrelia");
      await expect(page.locator("main")).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Back to Diary" })).toHaveAttribute(
        "href",
        "/diary",
      );
      expect(await page.locator("body").innerText()).not.toContain(bad);
    });
  }

  test("an unknown URL answers 404 with the same message and one main", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We could not find that page");
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page).toHaveTitle("Page not found | Nutrelia");
  });

  test("the Back to Diary button leads to today's Diary", async ({ page }) => {
    await page.goto("/diary/not-a-date");
    await waitForAppReady(page);
    await page.getByRole("link", { name: "Back to Diary" }).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
  });
});

test.describe("AC-7 keyboard and focus", () => {
  // Safari and WebKit do not put links in the Tab order unless a system setting is on (the same
  // reason nut-14-qa-focus-motion drives links by script there); Chromium and Firefox cover Tab.
  test("the skip link is the first Tab stop, shows on focus and moves focus to the main area", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openDiary(page, WIDTHS.site1440);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    await expect(page).toHaveURL(/#main-content$/);
  });

  // QLT-10: from 768 px the tooltip code arrives after hydration and replaces the link or button
  // that carries the tooltip. A keyboard user already on it must stay on it (WCAG 2.4.3).
  for (const [name, find] of [
    [
      "the Diary link",
      (page: Page) => sideMenu(page).getByRole("link", { name: "Diary", exact: true }),
    ],
    ["the menu button", (page: Page) => page.getByRole("button", { name: "Collapse menu" })],
  ] as const) {
    test(`focus stays on ${name} when the tooltip code arrives late (QLT-10)`, async ({ page }) => {
      const chunk = await holdTooltipChunk(page);
      await page.setViewportSize(WIDTHS.site1440);
      // "domcontentloaded": the held script may keep the load event waiting until it is released.
      await page.goto(DIARY_PATH, { waitUntil: "domcontentloaded" });
      await expect.poll(chunk.requested, { message: "the tooltip code is asked for" }).toBe(1);

      const control = find(page);
      await control.focus();
      await expect(control).toBeFocused();
      const before = await control.elementHandle();

      chunk.release();
      await expectTooltipLive(control);
      expect(await before.evaluate((node) => node.isConnected), "the element was replaced").toBe(
        false,
      );
      await expect(control).toBeFocused();
    });
  }

  test("Tab order on the website: skip link, logo, Diary, Log out, menu button", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openDiary(page, WIDTHS.site1440);
    const names: string[] = [];
    for (let stop = 0; stop < 5; stop += 1) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute("aria-label") ??
            document.activeElement?.textContent.trim() ??
            "",
        ),
      );
    }
    expect(names).toEqual([
      "Skip to main content",
      "Nutrelia, go to Diary",
      "Diary",
      "Log out",
      "Collapse menu",
    ]);
  });

  test("the Ctrl+B shortcut of the stock sidebar is gone", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    await page.keyboard.press("Control+b");
    expect(
      await sideMenu(page)
        .boundingBox()
        .then((box) => Math.round(box?.width ?? 0)),
    ).toBe(224);
  });

  test("after a client-side route change, focus moves to the new page's H1; on the first load it does not (QLT-03)", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await page.goto("/diary/not-a-date");
    await waitForAppReady(page);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("We could not find that page");
    await expect(heading).not.toBeFocused();
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

    await page.getByRole("link", { name: "Back to Diary" }).click();
    await expect(page).toHaveURL(TODAY_URL);
    await expect(heading).toHaveText(/^\d{1,2} [A-Z][a-z]{2} \d{4}$/);
    await expect(heading).toBeFocused();
  });

  test("the component gallery has the skip link's target and a focusable H1 (QLT-06)", async ({
    page,
  }) => {
    await page.goto("/dev/components");
    await waitForAppReady(page);
    await expect(page.locator("main#main-content")).toHaveAttribute("tabindex", "-1");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("tabindex", "-1");
    await page.getByRole("link", { name: "Skip to main content" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });
});
