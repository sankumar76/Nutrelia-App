import { spawn, type ChildProcess } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { settleAfterLoad, waitForAppReady } from "./support/app-ready";

// NUT-15 (DS-01): the responsive app shell and the empty Diary page, in a real browser on a
// production build. Widths come from UX section 4.3: phone below 768 px, tablet 768 to 1023 px,
// website from 1024 px.

const DIARY = "/diary/2026-11-18";
const SIDEBAR_COOKIE = "sidebar_state";
const SIDE_MENU_EXPANDED_PX = 224;
const SIDE_MENU_RAIL_PX = 64;
const BOTTOM_BAR_PX = 64;

const WIDTHS = {
  phone360: { width: 360, height: 740 },
  phone767: { width: 767, height: 900 },
  tablet768: { width: 768, height: 900 },
  tablet1023: { width: 1023, height: 800 },
  site1024: { width: 1024, height: 800 },
  site1440: { width: 1440, height: 900 },
} as const;

/** The menu wrapper, whose width is the menu's width because the menu sits in the page flow. */
function sideMenu(page: Page): Locator {
  return page.locator('[data-slot="sidebar"]');
}

function bottomBar(page: Page): Locator {
  return page.locator("[data-bottom-bar]");
}

async function widthOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element has no box (hidden?)");
  return Math.round(box.width);
}

async function cookieValue(page: Page): Promise<string | undefined> {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name === SIDEBAR_COOKIE)?.value;
}

async function openDiary(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(DIARY);
  await waitForAppReady(page);
}

test.describe("AC-1 AC-3 the menu at each width", () => {
  test("phone 360 and 767: bottom bar with one current tab, no side menu, no menu button", async ({
    page,
  }) => {
    for (const size of [WIDTHS.phone360, WIDTHS.phone767]) {
      await openDiary(page, size);
      await expect(bottomBar(page)).toBeVisible();
      await expect(sideMenu(page)).toBeHidden();
      await expect(page.getByRole("button", { name: /menu/i })).toBeHidden();
      // Exactly one navigation landmark is exposed at a time, named Main.
      await expect(page.getByRole("navigation")).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
      const tab = bottomBar(page).getByRole("link", { name: "Diary", exact: true });
      await expect(tab).toHaveAttribute("aria-current", "page");
      expect((await tab.boundingBox())?.height).toBe(BOTTOM_BAR_PX);
      // The bar is pinned to the bottom edge of the viewport.
      const bar = await bottomBar(page).boundingBox();
      expect(Math.round((bar?.y ?? 0) + (bar?.height ?? 0))).toBe(size.height);
      // The logo link shows in the header (the side menu with the logo is hidden).
      await expect(page.getByRole("banner").getByRole("link", { name: /Nutrelia/ })).toBeVisible();
    }
  });

  test("tablet 768 and 1023: the rail, 64 px wide, with the current item marked", async ({
    page,
  }) => {
    for (const size of [WIDTHS.tablet768, WIDTHS.tablet1023]) {
      await openDiary(page, size);
      await expect(bottomBar(page)).toBeHidden();
      expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
      await expect(page.getByRole("navigation")).toHaveCount(1);
      const item = sideMenu(page).getByRole("link", { name: "Diary", exact: true });
      await expect(item).toHaveAttribute("aria-current", "page");
      // The name stays available to screen readers although only the icon shows.
      await expect(item).toHaveAccessibleName("Diary");
      await expect(sideMenu(page).getByText("Track")).toBeHidden();
    }
  });

  test("website 1024 and 1440: the expanded menu, 224 px wide, with group label, item and user card", async ({
    page,
  }) => {
    for (const size of [WIDTHS.site1024, WIDTHS.site1440]) {
      await openDiary(page, size);
      await expect(bottomBar(page)).toBeHidden();
      expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_EXPANDED_PX);
      await expect(page.getByRole("navigation")).toHaveCount(1);
      await expect(sideMenu(page).getByText("Track", { exact: true })).toBeVisible();
      await expect(
        sideMenu(page).getByRole("link", { name: "Diary", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await expect(sideMenu(page).getByText("demo_tester")).toBeVisible();
      await expect(sideMenu(page).getByText("Signed in")).toBeVisible();
      // No second menu item, no Add food button: only what exists in this story.
      await expect(sideMenu(page).getByRole("link")).toHaveCount(2); // logo and Diary
      await expect(page.getByRole("button", { name: /add food/i })).toHaveCount(0);
    }
  });

  test("the page never scrolls sideways at any width", async ({ page }) => {
    for (const size of Object.values(WIDTHS)) {
      await openDiary(page, size);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${String(size.width)} px`).toBe(0);
    }
  });

  test("the page pushes against the menu: content starts where the menu ends", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    const menu = await sideMenu(page).boundingBox();
    const main = await page.locator("main").boundingBox();
    expect(main?.x).toBeGreaterThanOrEqual((menu?.x ?? 0) + (menu?.width ?? 0));
  });
});

test.describe("AC-2 AC-9 collapsing the menu", () => {
  test("website: collapse to the rail, remembered in a cookie, rail tooltip shows the name", async ({
    page,
    browserName,
  }) => {
    await openDiary(page, WIDTHS.site1440);
    expect(await cookieValue(page)).toBeUndefined();
    const toggle = page.getByRole("button", { name: "Collapse menu" });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect.poll(() => widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
    await expect(page.getByRole("button", { name: "Expand menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(await cookieValue(page)).toBe("false");
    const stored = (await page.context().cookies()).find((c) => c.name === SIDEBAR_COOKIE);
    // WebKit reports a Lax cookie as "None" over plain http; `sidebar-state.test.ts` pins the
    // Set-Cookie string, SameSite=Lax included.
    if (browserName !== "webkit") expect(stored?.sameSite).toBe("Lax");
    expect(stored?.httpOnly).toBe(false);
    expect(stored?.path).toBe("/");

    // On the rail the label comes back as a tooltip on keyboard focus.
    const item = sideMenu(page).getByRole("link", { name: "Diary", exact: true });
    await item.focus();
    await expect(page.getByRole("tooltip")).toHaveText("Diary");

    await page.getByRole("button", { name: "Expand menu" }).click();
    await expect.poll(() => widthOf(sideMenu(page))).toBe(SIDE_MENU_EXPANDED_PX);
    expect(await cookieValue(page)).toBe("true");
  });

  test("website: the remembered choice is already in the server HTML, so nothing flashes", async ({
    page,
    request,
    baseURL,
  }) => {
    const html = await (
      await request.get(DIARY, { headers: { cookie: `${SIDEBAR_COOKIE}=false` } })
    ).text();
    expect(html).toContain('data-nav-desktop="collapsed"');
    const fresh = await (await request.get(DIARY)).text();
    expect(fresh).toContain('data-nav-desktop="expanded"');

    // In a browser the rail is there at the first frame after a reload, with scripts delayed.
    await page
      .context()
      .addCookies([
        { name: SIDEBAR_COOKIE, value: "false", url: baseURL ?? "http://localhost:3100" },
      ]);
    await page.setViewportSize(WIDTHS.site1440);
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue();
    });
    await page.goto(DIARY, { waitUntil: "domcontentloaded" });
    expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
  });

  test("website: any cookie value other than false means expanded", async ({ request }) => {
    for (const value of ["true", "", "0", "FALSE", "garbage", "<script>"]) {
      const html = await (
        await request.get(DIARY, { headers: { cookie: `${SIDEBAR_COOKIE}=${value}` } })
      ).text();
      expect(html, value).toContain('data-nav-desktop="expanded"');
    }
  });

  test("tablet: the rail opens to 224 px on demand and is not remembered", async ({
    page,
    baseURL,
  }) => {
    await openDiary(page, WIDTHS.tablet768);
    await page.getByRole("button", { name: "Expand menu" }).click();
    await expect.poll(() => widthOf(sideMenu(page))).toBe(SIDE_MENU_EXPANDED_PX);
    expect(await cookieValue(page)).toBeUndefined();
    await page.reload();
    await waitForAppReady(page);
    expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
    // A website cookie does not open the rail on a tablet.
    await page
      .context()
      .addCookies([
        { name: SIDEBAR_COOKIE, value: "true", url: baseURL ?? "http://localhost:3100" },
      ]);
    await page.reload();
    await waitForAppReady(page);
    expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
  });

  test("the menu button is a real button with a tooltip and its own focus ring", async ({
    page,
  }) => {
    await openDiary(page, WIDTHS.site1440);
    const toggle = page.getByRole("button", { name: "Collapse menu" });
    await expect(toggle).toHaveAttribute("aria-controls", /.+/);
    await toggle.focus();
    await expect(page.getByRole("tooltip")).toHaveText("Collapse menu");
    expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(40);
  });

  test("no Radix overlay opens: nothing in the shell is a dialog, sheet or popover (SEC-07)", async ({
    page,
  }) => {
    await openDiary(page, WIDTHS.phone360);
    await expect(page.locator('[role="dialog"], [data-radix-popper-content-wrapper]')).toHaveCount(
      0,
    );
    await openDiary(page, WIDTHS.site1440);
    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });
});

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
      expect(response.headers()["location"], path).toMatch(/^\/diary\/\d{4}-\d{2}-\d{2}$/);
      expect(response.headers()["content-security-policy"], path).toContain("style-src-attr");
      expect(response.headers()["x-content-type-options"], path).toBe("nosniff");
    }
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

  test("Tab order on the website: skip link, logo, Diary, menu button", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    await openDiary(page, WIDTHS.site1440);
    const names: string[] = [];
    for (let stop = 0; stop < 4; stop += 1) {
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
      "Collapse menu",
    ]);
  });

  test("the Ctrl+B shortcut of the stock sidebar is gone", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    await page.keyboard.press("Control+b");
    expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_EXPANDED_PX);
  });
});

test.describe("AC-3 phone: the bottom bar does not cover the page", () => {
  test("content can scroll clear of the bar", async ({ page }) => {
    await openDiary(page, { width: 360, height: 300 });
    const main = await page.locator("main").boundingBox();
    const bar = await bottomBar(page).boundingBox();
    expect(Math.round((main?.y ?? 0) + (main?.height ?? 0))).toBeGreaterThanOrEqual(
      Math.round(bar?.y ?? 0) + (bar?.height ?? 0) - 1,
    );
    expect(
      await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom),
    ).not.toBe("auto");
  });
});

test.describe("AC-8 the test-version banner is absent outside preview", () => {
  test("not shown with APP_ENV=ci", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    await expect(page.getByText("Use made-up names only")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Test version" })).toHaveCount(0);
  });
});

test.describe("AC-8 the test-version banner with APP_ENV=preview", () => {
  // A second server with a different APP_ENV: run once, not once per browser project.
  test.skip(({ browserName }) => browserName !== "chromium");

  const PORT = process.env["E2E_PREVIEW_PORT"] ?? "3198";
  const ORIGIN = `http://localhost:${PORT}`;
  const BOOT_TIMEOUT_MS = 60_000;
  // The same local database URL playwright.config.ts gives the main server.
  const DATABASE_URL =
    process.env["DATABASE_URL"] ??
    "postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia";
  let server: ChildProcess | undefined;

  test.beforeAll(async () => {
    test.setTimeout(BOOT_TIMEOUT_MS + 10_000);
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", PORT], {
      env: {
        ...process.env,
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "outbox",
        DATABASE_URL,
        DATABASE_URL_UNPOOLED: process.env["DATABASE_URL_UNPOOLED"] ?? DATABASE_URL,
      },
      stdio: "ignore",
    });
    const deadline = Date.now() + BOOT_TIMEOUT_MS;
    for (;;) {
      try {
        const response = await fetch(`${ORIGIN}/api/live`);
        if (response.ok) break;
      } catch {
        // not up yet
      }
      if (Date.now() > deadline) throw new Error("the preview server did not start in time");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });

  test.afterAll(() => {
    server?.kill();
  });

  test("the banner is on every page in the shell and outside it, above the header, and static", async ({
    page,
  }) => {
    for (const path of [DIARY, "/no-such-page", "/diary/not-a-date"]) {
      await page.setViewportSize(WIDTHS.site1440);
      await page.goto(`${ORIGIN}${path}`);
      const banner = page.getByRole("region", { name: "Test version" });
      await expect(banner, path).toBeVisible();
      await expect(banner, path).toContainText(
        "Use made-up names only. Please do not enter real health details.",
      );
      await expect(banner.getByRole("button")).toHaveCount(0);
    }
  });

  test("on a phone the banner is shown and the page still does not scroll sideways", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.goto(`${ORIGIN}${DIARY}`);
    await settleAfterLoad(page);
    await expect(page.getByRole("region", { name: "Test version" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });
});

test.describe("AC-10 a clean page", () => {
  test("no console problem, page error or CSP violation at any width", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        console.error(`[csp] ${event.violatedDirective}`);
      });
    });
    for (const size of Object.values(WIDTHS)) {
      await openDiary(page, size);
      await settleAfterLoad(page);
    }
    expect(problems).toEqual([]);
  });
});
