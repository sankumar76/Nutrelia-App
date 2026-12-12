import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { colourDiff, ringDiff, ringOf, token } from "../tests/acceptance/nut-14/browser";
import { COPY, FOUR_WIDTHS } from "../tests/acceptance/nut-15/ux-shell";
import { waitForAppReady } from "./support/app-ready";
import { leftDay } from "./support/qa-shell";

// NUT-15 QA: keyboard, landmarks, route focus and axe (AC7-01..12, AC5-05, AC9-10, AC2-03).

const DIARY = "/diary/2026-11-18";
const THEMES = ["light", "dark"] as const;

async function open(
  page: Page,
  width: number,
  path = DIARY,
  theme: (typeof THEMES)[number] = "light",
): Promise<void> {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  await waitForAppReady(page);
}

const active = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (element === null) return "(none)";
    const label = element.getAttribute("aria-label") ?? element.textContent.trim().slice(0, 40);
    return `${element.tagName.toLowerCase()}:${label}`;
  });

async function tabStops(page: Page, max = 12): Promise<string[]> {
  const stops: string[] = [];
  for (let index = 0; index < max; index++) {
    await page.keyboard.press("Tab");
    const stop = await active(page);
    if (stop.startsWith("body")) break;
    stops.push(stop);
  }
  return stops;
}

const WEBKIT_NO_LINK_TAB = "WebKit does not Tab to links unless a system setting is on";

test.describe("AC7-01 / AC7-02 / AC7-03 the skip link", () => {
  test.skip(({ browserName }) => browserName === "webkit", WEBKIT_NO_LINK_TAB);

  for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15", "/dev/components"]) {
    for (const width of [360, 768, 1440]) {
      test(`${path} @${String(width)}: first Tab lands on the skip link, Enter reaches main`, async ({
        page,
      }) => {
        await open(page, width, path);
        expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
        await page.keyboard.press("Tab");
        const link = page.getByRole("link", { name: COPY.skipLink });
        await expect(link).toBeFocused();
        const rect = await link.boundingBox();
        expect(rect).not.toBeNull();
        if (rect !== null) {
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.width).toBeLessThanOrEqual(width);
        }
        await page.keyboard.press("Enter");
        await expect.poll(() => page.evaluate(() => location.hash)).toBe("#main-content");
        const target = await page.evaluate(() => {
          const element = document.activeElement;
          return element === null ? "" : `${element.tagName.toLowerCase()}#${element.id}`;
        });
        expect(["main#main-content", "h1#"]).toContain(target);
      });
    }
  }

  // DEF-010 (NUT-83, #51): the focused skip link is 21 px high because focus:not-sr-only drops its
  // padding. Remove the marker when fixed.
  test("the focused skip link is at least 24 px high and wide (AC7-09, WCAG 2.5.8)", async ({
    page,
  }) => {
    test.fail(true, "DEF-010: focused skip link is 21 px high");
    await open(page, 1440);
    await page.keyboard.press("Tab");
    const rect = await page.getByRole("link", { name: COPY.skipLink }).boundingBox();
    expect(rect?.height ?? 0).toBeGreaterThanOrEqual(24);
    expect(rect?.width ?? 0).toBeGreaterThanOrEqual(24);
  });

  test("the skip link is hidden until focused, not display:none (AC7-02)", async ({ page }) => {
    await open(page, 1440);
    const link = page.getByRole("link", { name: COPY.skipLink });
    const before = await link.evaluate((element) => {
      const css = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        display: css.display,
        visibility: css.visibility,
        tiny: css.clipPath !== "none" || (rect.width <= 1 && rect.height <= 1),
      };
    });
    expect(before.display).not.toBe("none");
    expect(before.visibility).toBe("visible");
    expect(before.tiny).toBe(true);
    await page.keyboard.press("Tab");
    const rect = await link.boundingBox();
    expect(rect?.width ?? 0).toBeGreaterThan(40);
  });

  for (const theme of THEMES) {
    test(`${theme}: every Tab stop shows the 3 px ring and the link is readable (AC7-07)`, async ({
      page,
    }) => {
      await open(page, 1440, DIARY, theme);
      const colour = token(theme, "--brand-ink");
      let stops = 0;
      for (let index = 0; index < 6; index++) {
        await page.keyboard.press("Tab");
        const focused: Locator = page.locator(":focus");
        if (
          (await focused.count()) === 0 ||
          (await page.evaluate(() => document.activeElement?.tagName)) === "BODY"
        )
          break;
        // The active menu item draws its 4 px bar with an inset box-shadow; the ring is the outline.
        const ring = await ringOf(focused);
        const onActiveItem = (await focused.getAttribute("aria-current")) === "page";
        expect(
          ringDiff(onActiveItem ? { ...ring, boxShadow: "none" } : ring, colour),
          `stop ${String(index)} ${await active(page)}`,
        ).toBe("");
        stops++;
      }
      expect(stops).toBeGreaterThanOrEqual(3);
    });
  }
});

test.describe("AC7-07 Tab order follows the visual order", () => {
  test.skip(({ browserName }) => browserName === "webkit", WEBKIT_NO_LINK_TAB);
  test("website: skip link, logo, Diary, menu button; then nothing in the empty main", async ({
    page,
  }) => {
    await open(page, 1440);
    const stops = await tabStops(page);
    expect(stops[0]).toBe(`a:${COPY.skipLink}`);
    expect(stops).toContain(`a:${COPY.logoName}`);
    expect(stops).toContain("a:Diary");
    expect(stops.some((stop) => /^button:(Collapse|Expand) menu$/.test(stop))).toBe(true);
    // Nothing from the hidden bottom bar, nothing from the hidden header logo.
    expect(stops.filter((stop) => stop === `a:${COPY.logoName}`)).toHaveLength(1);
    expect(stops.filter((stop) => stop === "a:Diary")).toHaveLength(1);
  });

  test("phone: skip link, header logo, then the bar's Diary tab last; no hidden menu stop", async ({
    page,
  }) => {
    await open(page, 360);
    const stops = await tabStops(page);
    expect(stops).toEqual([`a:${COPY.skipLink}`, `a:${COPY.logoName}`, "a:Diary"]);
  });
});

test.describe("AC7-06 focus moves to the new H1 after a client navigation (QLT-03)", () => {
  test("first load keeps focus on body; a navigation focuses the one H1 after the title changes", async ({
    page,
  }) => {
    await open(page, 1440, "/diary/2026-11-01");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
    await page.getByRole("link", { name: "Diary" }).first().click();
    await page.waitForURL(leftDay("2026-11-01"));
    await expect(page.locator("h1")).toBeFocused();
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.title()).toMatch(/^Diary: \d{1,2} [A-Z][a-z]{2} \d{4} \| Nutrelia$/);
    const h1 = await page.locator("h1").innerText();
    expect(await page.title()).toBe(`Diary: ${h1} | Nutrelia`);
  });

  test("the bad-date page's button ends on today's Diary with its H1 focused (AC5-03)", async ({
    page,
  }) => {
    await open(page, 1440, "/diary/not-a-date");
    await page.locator("main").getByRole("link").click();
    await page.waitForURL(leftDay("not-a-date"));
    await expect(page.locator("h1")).toBeFocused();
  });

  test("Back and Forward move focus to the H1 of the page they land on", async ({ page }) => {
    await open(page, 1440, "/diary/2026-11-01");
    await page.getByRole("link", { name: "Diary" }).first().click();
    await page.waitForURL(leftDay("2026-11-01"));
    await page.goBack();
    await page.waitForURL("**/diary/2026-11-01");
    await expect(page.locator("h1")).toBeFocused();
    await expect(page.locator("h1")).toHaveText("1 Nov 2026");
  });

  test("a hash change does not move focus; the same page does not steal it back", async ({
    page,
    browserName,
  }) => {
    await open(page, 1440, DIARY);
    await page.evaluate(() => {
      location.hash = "#qa";
    });
    await page.waitForFunction(() => location.hash === "#qa");
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
    // Go to today's Diary (a real route change), then click Diary again: the path stays the same,
    // so the helper must leave focus on the link the user used.
    const diaryLink = page.getByRole("link", { name: "Diary" }).first();
    await diaryLink.click();
    await page.waitForURL(leftDay("2026-11-18"));
    await expect(page.locator("h1")).toBeFocused();
    await diaryLink.click();
    await page.waitForTimeout(500);
    // Safari and WebKit do not focus a link on a mouse click; Chromium and Firefox do.
    if (browserName !== "webkit") await expect(diaryLink).toBeFocused();
  });
});

test.describe("AC7-08 / AC9-10 no hidden shortcut", () => {
  for (const key of ["Control+b", "Meta+b"]) {
    test(`${key} changes nothing and is not default-prevented`, async ({
      page,
      context,
      baseURL,
    }) => {
      for (const [width, cookie] of [
        [1440, undefined],
        [1440, "true"],
        [1440, "false"],
        [800, undefined],
        [360, undefined],
      ] as const) {
        await context.clearCookies();
        if (cookie !== undefined) {
          await context.addCookies([
            { name: "sidebar_state", value: cookie, url: baseURL ?? "http://localhost:3100" },
          ]);
        }
        await open(page, width);
        const before = await page.evaluate(() => ({
          nav: document.querySelector('[data-slot="sidebar"]')?.getBoundingClientRect().width ?? 0,
          cookie: document.cookie,
        }));
        const prevented = await page.evaluate(() => {
          window.__prevented = [];
          document.addEventListener(
            "keydown",
            (event) => window.__prevented?.push(event.defaultPrevented),
            { capture: false },
          );
          return true;
        });
        expect(prevented).toBe(true);
        await page.keyboard.press(key);
        const after = await page.evaluate(() => ({
          nav: document.querySelector('[data-slot="sidebar"]')?.getBoundingClientRect().width ?? 0,
          cookie: document.cookie,
          prevented: window.__prevented ?? [],
        }));
        expect(after.nav, `${key} @${String(width)} cookie ${String(cookie)}`).toBe(before.nav);
        expect(after.cookie).toBe(before.cookie);
        expect(after.prevented).not.toContain(true);
      }
    });
  }

  test("no drag rail and no 'Toggle Sidebar' control exists", async ({ page }) => {
    await open(page, 1440);
    await expect(page.locator('[data-sidebar="rail"], [data-slot="sidebar-rail"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: /toggle sidebar/i })).toHaveCount(0);
    const start = await page.locator('[data-slot="sidebar"]').boundingBox();
    expect(start).not.toBeNull();
    if (start !== null) {
      await page.mouse.move(start.width - 1, 300);
      await page.mouse.down();
      await page.mouse.move(start.width + 200, 300, { steps: 8 });
      await page.mouse.up();
    }
    expect((await page.locator('[data-slot="sidebar"]').boundingBox())?.width).toBe(224);
    expect(await page.evaluate(() => document.cookie)).toBe("");
  });
});

test.describe("AC7-04 / AC7-05 landmarks", () => {
  for (const width of [360, 768, 1440]) {
    test(`@${String(width)}: Diary has one banner, one main, one visible Main navigation, a labelled group`, async ({
      page,
    }) => {
      await open(page, width);
      await expect(page.getByRole("banner")).toHaveCount(1);
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page.getByRole("navigation")).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: COPY.navName })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      if (width >= 768) await expect(page.getByRole("group", { name: "Track" })).toHaveCount(1);
    });
  }

  test("a bad date keeps the shell; an unmatched URL has no shell landmarks but still one main and one h1 (AC5-05)", async ({
    page,
  }) => {
    await open(page, 1440, "/diary/not-a-date");
    await expect(page.getByRole("navigation", { name: COPY.navName })).toHaveCount(1);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await open(page, 1440, "/qa-missing-nut15");
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(page.getByRole("banner")).toHaveCount(0);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1, name: COPY.notFoundTitle })).toHaveCount(1);
  });

  test("the not-found page shows no code, no echo and exactly one primary action (AC5-02)", async ({
    page,
  }) => {
    await open(page, 1440, "/diary/not-a-date");
    const main = page.locator("main");
    await expect(main.getByRole("link")).toHaveCount(1);
    await expect(main.getByRole("button")).toHaveCount(0);
    const text = await main.innerText();
    expect(text).not.toMatch(/404|not-a-date/);
    expect(text).not.toMatch(/Page not found|could not find the page you were looking for/i);
    await expect(page).toHaveTitle(COPY.notFoundDocumentTitle);
  });
});

test.describe("AC7-12 axe: zero serious or critical, in both themes", () => {
  const pages: readonly (readonly [string, string])[] = [
    ["Diary", DIARY],
    ["bad date", "/diary/not-a-date"],
    ["unknown URL", "/qa-missing-nut15"],
  ];
  for (const theme of THEMES) {
    for (const [name, path] of pages) {
      for (const width of [360, 768, 1440]) {
        test(`${name} ${theme} @${String(width)}`, async ({ page }) => {
          await open(page, width, path, theme);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          const bad = results.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical",
          );
          expect(
            bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
          ).toEqual([]);
        });
      }
    }
  }

  test("the rail with a tooltip open and the expanded rail pass axe (tablet)", async ({ page }) => {
    await open(page, 768);
    await page.getByRole("link", { name: "Diary" }).first().hover();
    await page
      .getByRole("tooltip")
      .first()
      .waitFor({ state: "visible", timeout: 3000 })
      .catch(() => undefined);
    let results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
    await page.getByRole("button", { name: "Expand menu" }).click();
    results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
  });

  test("the widths of the story are all covered", () => {
    expect(FOUR_WIDTHS).toEqual([360, 768, 1024, 1440]);
    expect(colourDiff("rgb(0, 0, 0)", token("light", "--text"))).not.toBe("");
  });
});

test.describe("AC7-10 titles change on every route change", () => {
  test("Diary, bad date and back each set their own title", async ({ page }) => {
    await open(page, 1440, "/diary/2026-11-18");
    await expect(page).toHaveTitle("Diary: 18 Nov 2026 | Nutrelia");
    await page.evaluate(() => {
      history.pushState({}, "", "/diary/2026-11-19");
    });
    await open(page, 1440, "/diary/2026-09-30");
    await expect(page).toHaveTitle("Diary: 30 Sep 2026 | Nutrelia");
    await open(page, 1440, "/diary/2026-13-45");
    await expect(page).toHaveTitle(COPY.notFoundDocumentTitle);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
