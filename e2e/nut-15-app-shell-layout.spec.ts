import { expect, test } from "@playwright/test";
import { settleAfterLoad, waitForAppReady } from "./support/app-ready";
import { cookieWithSession, setupUsername } from "./support/auth";
import { DIARY_PATH } from "./routes";
import { WIDTHS } from "./support/viewports";
import {
  BOTTOM_BAR_PX,
  SIDEBAR_COOKIE,
  SIDE_MENU_EXPANDED_PX,
  SIDE_MENU_RAIL_PX,
  bottomBar,
  cookieValue,
  expectTooltipLive,
  openDiary,
  railTooltip,
  sideMenu,
  widthOf,
} from "./support/shell";

// NUT-15 (DS-01): the responsive app shell in a real browser on a production build: the menu at
// each width (AC-1 to AC-3), collapsing and the cookie (AC-2, AC-9), tooltips, the clean page
// (AC-10). The Diary page, not-found and keyboard checks are in nut-15-app-shell-pages.spec.ts,
// the test-version banner in nut-15-app-shell-preview.spec.ts.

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
      await expect(sideMenu(page).getByText(setupUsername())).toBeVisible();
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

  test("a short page does not scroll, and the user card sits inside the window (QLT-02)", async ({
    page,
  }) => {
    await openDiary(page, WIDTHS.site1440);
    const geometry = await page.evaluate(() => {
      const footer = document
        .querySelector('[data-slot="sidebar-footer"]')
        ?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollHeight - window.innerHeight,
        footerBottom: footer?.bottom ?? Number.NaN,
        innerHeight: window.innerHeight,
      };
    });
    expect(geometry.overflow).toBeLessThanOrEqual(0);
    expect(geometry.footerBottom).toBeLessThanOrEqual(geometry.innerHeight);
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
    await expectTooltipLive(item);
    await item.focus();
    await expect(railTooltip(page)).toHaveText("Diary");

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
      await request.get(DIARY_PATH, {
        headers: { cookie: cookieWithSession(`${SIDEBAR_COOKIE}=false`) },
      })
    ).text();
    expect(html).toContain('data-nav-desktop="collapsed"');
    const fresh = await (await request.get(DIARY_PATH)).text();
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
    await page.goto(DIARY_PATH, { waitUntil: "domcontentloaded" });
    expect(await widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
  });

  test("website: any cookie value other than false means expanded", async ({ request }) => {
    for (const value of ["true", "", "0", "FALSE", "garbage", "<script>"]) {
      const html = await (
        await request.get(DIARY_PATH, {
          headers: { cookie: cookieWithSession(`${SIDEBAR_COOKIE}=${value}`) },
        })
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
    await expectTooltipLive(toggle);
    await toggle.focus();
    await expect(page.getByRole("tooltip")).toHaveText("Collapse menu");
    expect((await toggle.boundingBox())?.height).toBeGreaterThanOrEqual(40);
  });

  test("the server names the menu button 'Menu' and gives it no state, because the width is unknown (QLT-04)", async ({
    request,
  }) => {
    const html = await (await request.get(DIARY_PATH)).text();
    const button = /<button[^>]*aria-controls[^>]*>/.exec(html)?.[0] ?? "";
    expect(button).toContain('aria-label="Menu"');
    expect(button).not.toContain("aria-expanded");
  });
});

test.describe("tooltips on the menu (QLT-05, PRF-02, SEC-07)", () => {
  test("an expanded menu item never opens a tooltip and has no aria-describedby; the rail does", async ({
    page,
  }) => {
    await openDiary(page, WIDTHS.site1440);
    const item = sideMenu(page).getByRole("link", { name: "Diary", exact: true });
    await expectTooltipLive(item);
    await item.focus();
    await item.hover();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await expect(item).not.toHaveAttribute("aria-describedby", /.+/);
    expect(await page.locator("[data-radix-popper-content-wrapper]").count()).toBe(0);

    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect.poll(() => widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
    await item.focus();
    await expect(railTooltip(page)).toHaveText("Diary");
    await expect(item).toHaveAttribute("aria-describedby", /.+/);
  });

  test("the menu button keeps its tooltip while the menu is expanded", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    const toggle = page.getByRole("button", { name: "Collapse menu" });
    await expectTooltipLive(toggle);
    await toggle.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Collapse menu");
  });

  test("a phone never downloads the tooltip code; a wider screen fetches it after load (PRF-02)", async ({
    page,
  }) => {
    const chunkUrls = new Set<string>();
    page.on("response", (response) => {
      if (/\/_next\/static\/chunks\/.+\.js/.test(response.url())) chunkUrls.add(response.url());
    });
    async function chunksWithTooltip(): Promise<number> {
      let count = 0;
      for (const url of chunkUrls) {
        if ((await (await page.request.get(url)).text()).includes("tooltip-content")) count += 1;
      }
      return count;
    }

    await openDiary(page, WIDTHS.phone360);
    await settleAfterLoad(page);
    expect(await chunksWithTooltip()).toBe(0);

    chunkUrls.clear();
    await openDiary(page, WIDTHS.site1440);
    await expectTooltipLive(sideMenu(page).getByRole("link", { name: "Diary", exact: true }));
    expect(await chunksWithTooltip()).toBeGreaterThanOrEqual(1);
  });

  test("opening shell tooltips adds no un-nonced style element and causes no CSP violation (SEC-07)", async ({
    page,
  }) => {
    async function watch(): Promise<void> {
      await page.evaluate(() => {
        const found: string[] = [];
        Reflect.set(window, "__sec07", found);
        document.addEventListener("securitypolicyviolation", (event) => {
          found.push(`[csp] ${event.violatedDirective}`);
        });
        new MutationObserver((records) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node instanceof HTMLStyleElement && node.nonce === "") {
                found.push("[style] without a nonce");
              }
            }
          }
        }).observe(document, { childList: true, subtree: true });
      });
    }
    async function found(): Promise<unknown> {
      return page.evaluate((): unknown => {
        const list: unknown = Reflect.get(window, "__sec07");
        return list;
      });
    }

    await openDiary(page, WIDTHS.tablet768);
    await watch();
    const railItem = sideMenu(page).getByRole("link", { name: "Diary", exact: true });
    await expectTooltipLive(railItem);
    await railItem.focus();
    await expect(page.getByRole("tooltip")).toBeVisible();
    expect(await found()).toEqual([]);

    await openDiary(page, WIDTHS.site1440);
    await watch();
    const toggle = page.getByRole("button", { name: "Collapse menu" });
    await expectTooltipLive(toggle);
    await toggle.focus();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await toggle.press("Enter");
    await expect.poll(() => widthOf(sideMenu(page))).toBe(SIDE_MENU_RAIL_PX);
    await railItem.focus();
    await expect(railTooltip(page)).toHaveText("Diary");
    expect(await found()).toEqual([]);
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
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
      // Leave the previous page first: resizing it across 768 px would start its tooltip download,
      // and the navigation that follows would abort it (Firefox warns about an aborted script).
      await page.goto("about:blank");
      await openDiary(page, size);
      await settleAfterLoad(page);
      // From 768 px the tooltip code is fetched after hydration; let it arrive before the next
      // navigation, or Firefox reports the aborted download as a console warning.
      if (size.width >= 768) {
        await expectTooltipLive(sideMenu(page).getByRole("link", { name: "Diary", exact: true }));
      }
    }
    expect(problems).toEqual([]);
  });
});
