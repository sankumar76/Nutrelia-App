import { expect, test, type Locator, type Page } from "@playwright/test";
import { colourDiff, token, watchPage } from "../tests/acceptance/nut-14/browser";
import {
  BOTTOM_BAR_PX,
  BOUNDARY_WIDTHS,
  COPY,
  FOUR_WIDTHS,
  MENU_EXPANDED_PX,
  MENU_RAIL_PX,
  PHONE_HEADER_PX,
} from "../tests/acceptance/nut-15/ux-shell";
import { waitForAppReady } from "./support/app-ready";

// NUT-15 QA: the shell at each width (AC1-01..10, AC2-01..07, AC3-01..13, AC10-01..07). Geometry and
// tokens come from QA's own fixture, not from the developer's code.

const DIARY = "/diary/2026-11-18";
const THEMES = ["light", "dark"] as const;

const sideMenu = (page: Page): Locator => page.locator('[data-slot="sidebar"]');
const bottomBar = (page: Page): Locator => page.locator("[data-bottom-bar]");
const header = (page: Page): Locator => page.locator("header");
const toggle = (page: Page): Locator => header(page).getByRole("button", { name: /menu/i });

async function open(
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

async function box(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox();
  if (found === null) throw new Error("no box: the element is not rendered");
  return found;
}

async function noSidewaysScroll(page: Page): Promise<string> {
  return page.evaluate(() => {
    const root = document.documentElement;
    const problems: string[] = [];
    if (root.scrollWidth > root.clientWidth)
      problems.push(`html ${String(root.scrollWidth)}>${String(root.clientWidth)}`);
    if (document.body.scrollWidth > window.innerWidth) problems.push("body wider than window");
    return problems.join("; ");
  });
}

test.describe("AC1 the full menu at 1024 and wider", () => {
  for (const width of [1024, 1440, 1920, 2560]) {
    test(`${String(width)}: 224 px wide, full height, fixed while the page scrolls, content clear of it`, async ({
      page,
    }) => {
      await open(page, width, 800);
      const menu = await box(sideMenu(page));
      expect(menu.x).toBe(0);
      expect(menu.width).toBe(MENU_EXPANDED_PX);
      expect(Math.round(menu.height)).toBeGreaterThanOrEqual(800 - 1);
      await page.evaluate(() => {
        const filler = document.createElement("div");
        filler.style.height = "3000px";
        document.querySelector("main")?.append(filler);
      });
      await page.mouse.wheel(0, 1500);
      await page.waitForFunction(() => window.scrollY > 100);
      const after = await box(sideMenu(page).locator('[data-slot="sidebar-container"]'));
      expect(Math.round(after.y)).toBe(0);
      const main = await box(page.locator("main"));
      expect(main.x).toBeGreaterThanOrEqual(menu.x + menu.width + 24 - 1);
    });
  }

  for (const theme of THEMES) {
    test(`${theme}: surface and text use the nav tokens (AC1-02)`, async ({ page }) => {
      await open(page, 1440, 900, DIARY, theme);
      const style = await sideMenu(page)
        .locator('[data-slot="sidebar-container"]')
        .evaluate((element) => {
          const css = getComputedStyle(element);
          return {
            bg: css.backgroundColor,
            border: css.borderRightColor,
            borderWidth: css.borderRightWidth,
          };
        });
      expect(colourDiff(style.bg, token(theme, "--nav-bg")), "surface").toBe("");
      expect(colourDiff(style.border, token(theme, "--nav-border")), "border").toBe("");
      expect(style.borderWidth).toBe("1px");
      const label = await sideMenu(page)
        .locator('[data-slot="sidebar-group-label"]')
        .evaluate((element) => {
          const css = getComputedStyle(element);
          return {
            colour: css.color,
            size: css.fontSize,
            weight: css.fontWeight,
            transform: css.textTransform,
          };
        });
      expect(colourDiff(label.colour, token(theme, "--nav-muted")), "group label").toBe("");
      expect([label.size, label.weight, label.transform]).toEqual(["12px", "600", "uppercase"]);
    });
  }

  test("content and order: logo, Track, Diary, user card; nothing else (AC1-03, AC1-04)", async ({
    page,
  }) => {
    await open(page, 1440);
    const text = (await sideMenu(page).innerText())
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    expect(text.slice(0, 3)).toEqual(["Nutrelia", "Track", "Diary"]);
    for (const forbidden of ["Foods", "My Foods", "Settings", "Log out", "Add food"]) {
      expect(text, forbidden).not.toContain(forbidden);
    }
    const logo = page.getByRole("link", { name: COPY.logoName });
    await expect(logo).toHaveCount(1);
    await expect(logo).toBeVisible();
    await expect(page.locator("header").getByRole("link", { name: COPY.logoName })).toBeHidden();
  });

  test("the item: 40 px high, 12 px radius, 20 px icon, 600 weight, whole row clickable (AC1-05)", async ({
    page,
  }) => {
    await open(page, 1440);
    const item = sideMenu(page).getByRole("link", { name: "Diary" });
    const metrics = await item.evaluate((element) => {
      const css = getComputedStyle(element);
      const icon = element.querySelector("svg");
      return {
        height: element.getBoundingClientRect().height,
        radius: css.borderTopLeftRadius,
        weight: css.fontWeight,
        size: css.fontSize,
        gap: css.columnGap,
        icon: icon === null ? 0 : icon.getBoundingClientRect().width,
      };
    });
    expect(metrics.height).toBeGreaterThanOrEqual(40);
    expect([metrics.radius, metrics.weight, metrics.size, metrics.icon]).toEqual([
      "12px",
      "600",
      "14px",
      20,
    ]);
    expect(metrics.gap).toBe("12px");
  });

  test("the current item is marked, and only that one (AC1-06)", async ({ page }) => {
    await open(page, 1440);
    await expect(page.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(sideMenu(page).getByRole("link", { name: "Diary" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const bg = await sideMenu(page)
      .getByRole("link", { name: "Diary" })
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(colourDiff(bg, token("light", "--nav-active-bg"))).toBe("");
  });

  test("the user card stays inside the viewport at heights 400 and 900 (AC1-08)", async ({
    page,
  }) => {
    for (const height of [400, 900]) {
      await open(page, 1440, height);
      const card = await box(page.locator('[data-slot="user-initials"]'));
      expect(card.y + card.height, `height ${String(height)}`).toBeLessThanOrEqual(height);
      expect(card.y).toBeGreaterThanOrEqual(0);
      await expect(page.locator('[data-slot="user-initials"]')).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      await expect(sideMenu(page).getByText("Signed in")).toBeVisible();
    }
  });

  test("the content container is at most 1280 px and centred at 1920 and 2560 (AC1-10)", async ({
    page,
  }) => {
    for (const width of [1920, 2560]) {
      await open(page, width);
      const menu = await box(sideMenu(page));
      const main = await box(page.locator("main"));
      expect(main.width).toBeLessThanOrEqual(1280);
      const left = main.x - (menu.x + menu.width);
      const right = width - (main.x + main.width);
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("AC2 the rail at 768 to 1023", () => {
  for (const width of [768, 1023]) {
    test(`${String(width)}: 64 px rail, icons only, labels still named once, header holds the menu button`, async ({
      page,
    }) => {
      await open(page, width, 800);
      expect((await box(sideMenu(page))).width).toBe(MENU_RAIL_PX);
      await expect(sideMenu(page).getByText("Track", { exact: true })).toBeHidden();
      await expect(sideMenu(page).getByRole("link", { name: "Diary" })).toBeVisible();
      await expect(sideMenu(page).getByRole("group", { name: "Track" })).toHaveCount(1);
      await expect(toggle(page)).toHaveCount(1);
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
      await expect(toggle(page)).toHaveAccessibleName("Expand menu");
      expect(await noSidewaysScroll(page)).toBe("");
      const main = await box(page.locator("main"));
      expect(main.x).toBe(MENU_RAIL_PX + 24);
    });
  }

  test("expanding pushes the content: 224 px menu, content 544 px at 768, no overlay, no cookie (AC2-03, AC2-04)", async ({
    page,
  }) => {
    await open(page, 768, 900);
    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(toggle(page)).toHaveAccessibleName("Collapse menu");
    await expect.poll(async () => (await box(sideMenu(page))).width).toBe(MENU_EXPANDED_PX);
    const main = await box(page.locator("main"));
    expect(main.x).toBe(MENU_EXPANDED_PX + 24);
    const menu = await box(sideMenu(page));
    expect(main.x).toBeGreaterThanOrEqual(menu.x + menu.width);
    await expect(
      page.locator('[role="dialog"], [data-radix-portal]:not([data-radix-popper-content-wrapper])'),
    ).toHaveCount(0);
    expect(await noSidewaysScroll(page)).toBe("");
    const cookies = await page.context().cookies();
    expect(cookies.map((c) => c.name)).not.toContain("sidebar_state");
    expect(await page.evaluate(() => document.cookie)).toBe("");
    // Esc does not close it and focus stays on the button.
    await page.keyboard.press("Escape");
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
    await toggle(page).click();
    await expect.poll(async () => (await box(sideMenu(page))).width).toBe(MENU_RAIL_PX);
  });

  test("a reload at tablet width starts as the rail again even with the cookie 'true' (AC9-06)", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: "sidebar_state", value: "true", url: baseURL ?? "http://localhost:3100" },
    ]);
    await open(page, 800);
    expect((await box(sideMenu(page))).width).toBe(MENU_RAIL_PX);
  });
});

test.describe("AC3 the phone bottom bar below 768", () => {
  for (const width of [320, 360, 767]) {
    test(`${String(width)}: no side menu anywhere, a 64 px bar, one centred tab, 56 px header (AC3-01, 04, 05, 12, 13)`, async ({
      page,
    }) => {
      await open(page, width, 740);
      await expect(sideMenu(page)).toBeHidden();
      await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
      // Hidden with display:none, so Tab can never reach it.
      expect(await sideMenu(page).evaluate((e) => getComputedStyle(e).display)).toBe("none");
      const bar = await box(bottomBar(page));
      expect(bar.height).toBeGreaterThanOrEqual(BOTTOM_BAR_PX);
      expect(Math.round(bar.y + bar.height)).toBe(740);
      expect(bar.width).toBe(width);
      const tab = await box(bottomBar(page).getByRole("link", { name: "Diary" }));
      expect(tab.width).toBeLessThanOrEqual(120);
      expect(tab.height).toBeGreaterThanOrEqual(44);
      expect(Math.abs(tab.x + tab.width / 2 - width / 2)).toBeLessThanOrEqual(1);
      await expect(bottomBar(page).locator('a[aria-current="page"]')).toHaveCount(1);
      const head = await box(header(page));
      expect(head.height).toBe(PHONE_HEADER_PX);
      expect(head.y).toBe(0);
      await expect(page.getByRole("link", { name: COPY.logoName })).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: COPY.navName })).toHaveCount(1);
      expect(await noSidewaysScroll(page)).toBe("");
    });
  }

  for (const theme of THEMES) {
    test(`${theme}: the bar is solid (not glass) with a 1 px top line, the active tab has a 56 x 32 pill (AC3-04, AC3-06)`, async ({
      page,
    }) => {
      await open(page, 360, 740, DIARY, theme);
      const bar = await bottomBar(page).evaluate((element) => {
        const css = getComputedStyle(element);
        return {
          bg: css.backgroundColor,
          filter: css.backdropFilter,
          top: css.borderTopWidth,
          shadow: css.boxShadow,
          position: css.position,
        };
      });
      expect(colourDiff(bar.bg, token(theme, "--surface-solid"))).toBe("");
      expect(bar.filter).toMatch(/^(none)?$/);
      expect(bar.top).toBe("1px");
      expect(bar.shadow).toBe("none");
      expect(bar.position).toBe("fixed");
      const pill = await box(bottomBar(page).locator("a[aria-current] > span").first());
      expect([Math.round(pill.width), Math.round(pill.height)]).toEqual([56, 32]);
      const pillBg = await bottomBar(page)
        .locator("a[aria-current] > span")
        .first()
        .evaluate((e) => getComputedStyle(e).backgroundColor);
      expect(colourDiff(pillBg, token(theme, "--nav-active-bg"))).toBe("");
    });
  }

  test("the page does not hide its last line behind the bar (AC3-08)", async ({ page }) => {
    await open(page, 360, 700);
    await page.evaluate(() => {
      const filler = document.createElement("p");
      filler.id = "qa-last";
      filler.style.marginTop = "2000px";
      filler.textContent = "last line";
      document.querySelector("main")?.append(filler);
    });
    await page.locator("#qa-last").scrollIntoViewIfNeeded();
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const last = await box(page.locator("#qa-last"));
    const bar = await box(bottomBar(page));
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  });

  test("no overlay renders on a phone (AC3-09)", async ({ page }) => {
    await open(page, 360, 740);
    await expect(page.locator('[role="dialog"], [data-radix-portal]')).toHaveCount(0);
  });

  test("the first paint already shows the bar and no menu, even with the scripts held back 2 s (AC3-03)", async ({
    page,
  }) => {
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await route.continue();
    });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => {
      const record = (): void => {
        const bar = document.querySelector("[data-bottom-bar]");
        const menu = document.querySelector('[data-slot="sidebar"]');
        (window as unknown as { __first?: unknown }).__first ??= {
          bar: bar !== null && getComputedStyle(bar).display !== "none",
          menu: menu !== null && getComputedStyle(menu).display !== "none",
        };
      };
      document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(record));
    });
    await page.goto(DIARY, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => (window as unknown as { __first?: unknown }).__first !== undefined,
    );
    expect(await page.evaluate(() => (window as unknown as { __first: unknown }).__first)).toEqual({
      bar: true,
      menu: false,
    });
  });
});

test.describe("AC10 no sideways scroll, ever", () => {
  for (const theme of THEMES) {
    test(`${theme}: Diary, not-found and unknown URL at every boundary width`, async ({ page }) => {
      for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15"]) {
        for (const width of BOUNDARY_WIDTHS) {
          await open(page, width, 800, path, theme);
          expect(await noSidewaysScroll(page), `${path} @${String(width)}`).toBe("");
        }
      }
    });
  }

  test("a fluid sweep 320 to 1600 keeps exactly one navigation and no overlap (AC10-02)", async ({
    page,
  }) => {
    await open(page, 320, 800);
    const widths = [
      ...Array.from({ length: 41 }, (_, index) => 320 + index * 32),
      766,
      767,
      768,
      769,
      1022,
      1023,
      1024,
      1025,
    ];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      const state = await page.evaluate(() => {
        const visible = (selector: string): boolean => {
          const element = document.querySelector(selector);
          return element !== null && getComputedStyle(element).display !== "none";
        };
        const menu = document.querySelector('[data-slot="sidebar"]')?.getBoundingClientRect();
        const main = document.querySelector("main")?.getBoundingClientRect();
        return {
          menuShown: visible('[data-slot="sidebar"]'),
          barShown: visible("[data-bottom-bar]"),
          overlap:
            menu !== undefined &&
            main !== undefined &&
            getComputedStyle(document.querySelector('[data-slot="sidebar"]') as Element).display !==
              "none" &&
            main.left < menu.right - 0.5,
          scroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
      expect(
        Number(state.menuShown) + Number(state.barShown),
        `exactly one nav @${String(width)}`,
      ).toBe(1);
      expect(state.menuShown, `menu iff >= 768 @${String(width)}`).toBe(width >= 768);
      expect(state.overlap, `no overlap @${String(width)}`).toBe(false);
      expect(state.scroll, `no sideways scroll @${String(width)}`).toBe(false);
    }
  });

  test("an 80-character name or unbroken text never widens the menu or the page (AC10-04)", async ({
    page,
  }) => {
    await open(page, 1440);
    await page.evaluate(() => {
      const long = document.createElement("p");
      long.textContent = "x".repeat(400);
      document.querySelector("main")?.append(long);
    });
    expect((await box(sideMenu(page))).width).toBe(MENU_EXPANDED_PX);
    expect(await noSidewaysScroll(page), "page scrolls sideways with 400 unbroken characters").toBe(
      "",
    );
  });

  test("type sizes stay within the UX scale at four widths (AC10-07)", async ({ page }) => {
    for (const width of FOUR_WIDTHS) {
      await open(page, width, 800);
      const offenders = await page.evaluate(() => {
        const sizes = new Set(["12px", "14px", "18px", "24px"]);
        const weights = new Set(["400", "600", "700"]);
        const found = new Set<string>();
        for (const element of document.querySelectorAll("body *")) {
          if (
            !(element instanceof HTMLElement) ||
            element.closest("script,style,svg,[hidden]") !== null
          )
            continue;
          const hasText = [...element.childNodes].some(
            (n) => n.nodeType === 3 && (n.textContent ?? "").trim() !== "",
          );
          if (!hasText) continue;
          const css = getComputedStyle(element);
          if (css.display === "none" || css.visibility === "hidden") continue;
          if (!sizes.has(css.fontSize) || !weights.has(css.fontWeight)) {
            found.add(`${element.tagName.toLowerCase()} ${css.fontSize}/${css.fontWeight}`);
          }
        }
        return [...found];
      });
      expect(offenders, `@${String(width)}`).toEqual([]);
    }
  });

  test("no console error, warning or page error on any shell page at four widths (AC10 / G-02)", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    for (const width of FOUR_WIDTHS) {
      for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15", "/"]) {
        await open(page, width, 800, path);
      }
    }
    expect(watch.logged).toEqual([]);
    expect(await watch.violations()).toEqual([]);
  });
});
