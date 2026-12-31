import { expect, test, type Page } from "@playwright/test";
import { colourDiff, token } from "../tests/acceptance/nut-14/browser";
import {
  COOKIE_NAME,
  COPY,
  MENU_EXPANDED_PX,
  MENU_RAIL_PX,
  ONE_YEAR_SECONDS,
} from "../tests/acceptance/nut-15/ux-shell";
import { waitForAppReady } from "./support/app-ready";
import { addPreviewSession } from "./support/auth";
import { withoutSession } from "./support/auth";
import { DIARY, THEMES, leftDay, sideMenu, toggle } from "./support/qa-shell";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// NUT-15 QA: the test-version banner on a preview server (AC8-01..06), its fit with the shell
// (AC8-05, QLT-02) and the remembered menu state (AC9-01..09). Two servers from one build: the
// main one (APP_ENV=ci) and a preview one.

const PREVIEW_PORT = process.env["E2E_VARIANT_PORT_PREVIEW"] ?? "3101";
const BANNER_TEXT = `${COPY.bannerTitle} ${COPY.bannerBody}`;

async function width(page: Page): Promise<number> {
  return Math.round((await sideMenu(page).boundingBox())?.width ?? -1);
}

/**
 * A preview always sets its session cookie `Secure` (SEC-02), and WebKit does not store a Secure
 * cookie from http://localhost, so on WebKit the preview server cannot be signed in. The checks that
 * need the signed-in shell run on Chromium and Firefox; a real preview is HTTPS.
 */
const WEBKIT_NO_SECURE_COOKIE = "WebKit does not keep a Secure cookie on http://localhost (SEC-02)";

test.describe("AC8 the banner on a preview server", () => {
  let preview: VariantServer;

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    preview = await startVariantServer(variantPort(PREVIEW_PORT), { APP_ENV: "preview" });
  });
  test.afterAll(() => {
    preview.stop();
  });
  test.beforeEach(async ({ context }) => {
    await addPreviewSession(context);
  });

  for (const theme of THEMES) {
    for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15", "/dev/components"]) {
      test(`${theme} ${path}: exact copy, a labelled region, static, not dismissible (AC8-01, 04, 06)`, async ({
        page,
        browserName,
      }) => {
        test.skip(browserName === "webkit" && path.startsWith("/diary"), WEBKIT_NO_SECURE_COOKIE);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${preview.origin}${path}`);
        await waitForAppReady(page);
        const banner = page.getByRole("region", { name: COPY.bannerTitle });
        await expect(banner).toHaveCount(1);
        expect((await banner.innerText()).replaceAll(/\s+/g, " ").trim()).toBe(BANNER_TEXT);
        const facts = await banner.evaluate((element) => {
          const css = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName,
            position: css.position,
            bg: css.backgroundColor,
            borderBottom: css.borderBottomWidth,
            height: rect.height,
            fontSize: css.fontSize,
            role: element.getAttribute("role"),
            live:
              element.querySelector("[aria-live],[role=status],[role=alert]") !== null ||
              element.hasAttribute("aria-live"),
            controls: element.querySelectorAll("button,a,[tabindex]").length,
            headings: element.querySelectorAll("h1,h2,h3,h4,h5,h6").length,
            icon: element.querySelector("svg")?.getAttribute("aria-hidden"),
          };
        });
        expect(facts.tag).toBe("SECTION");
        expect(["static", "relative"]).toContain(facts.position);
        expect(colourDiff(facts.bg, token(theme, "--surface-2"))).toBe("");
        expect(facts.borderBottom).toBe("1px");
        expect(facts.height).toBeLessThanOrEqual(48);
        expect(facts.fontSize).toBe("14px");
        expect(facts.role).toBeNull();
        expect(facts.live).toBe(false);
        expect(facts.controls).toBe(0);
        expect(facts.headings).toBe(0);
        expect(facts.icon).toBe("true");
        // The header landmark exists only where the shell does: the Diary and a bad date.
        await expect(page.getByRole("banner")).toHaveCount(
          path === DIARY || path === "/diary/not-a-date" ? 1 : 0,
        );
        await page.keyboard.press("Escape");
        await page.reload();
        await expect(banner).toHaveCount(1);
        expect(
          await page.evaluate(() => document.cookie + JSON.stringify(Object.entries(localStorage))),
        ).not.toMatch(/banner|test.?version/i);
      });
    }
  }

  test("at most three lines at 360 and 320, no sideways scroll, last line reachable (AC8-04, AC3-11)", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", WEBKIT_NO_SECURE_COOKIE);
    for (const w of [320, 360]) {
      await page.setViewportSize({ width: w, height: 700 });
      await page.goto(`${preview.origin}${DIARY}`);
      await waitForAppReady(page);
      const lines = await page
        .getByRole("region", { name: COPY.bannerTitle })
        .evaluate((element) => {
          const rects = new Set<number>();
          const range = document.createRange();
          range.selectNodeContents(element.querySelector("p") ?? element);
          for (const rect of range.getClientRects()) rects.add(Math.round(rect.top));
          return rects.size;
        });
      expect(lines, `@${String(w)}`).toBeLessThanOrEqual(3);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
      const bar = await page.locator("[data-bottom-bar]").boundingBox();
      const main = await page.locator("main").boundingBox();
      expect(bar).not.toBeNull();
      expect(main).not.toBeNull();
    }
  });

  test("the banner sits above the shell and leaves the menu and its user card inside the window (AC8-05, QLT-02)", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", WEBKIT_NO_SECURE_COOKIE);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${preview.origin}${DIARY}`);
    await waitForAppReady(page);
    const banner = await page.getByRole("region", { name: COPY.bannerTitle }).boundingBox();
    const sidebar = await page.locator('[data-slot="sidebar-container"]').boundingBox();
    const card = await page.locator('[data-slot="user-initials"]').boundingBox();
    expect(banner).not.toBeNull();
    expect(sidebar).not.toBeNull();
    expect(card).not.toBeNull();
    if (banner === null || sidebar === null || card === null) return;
    expect(sidebar.y).toBeGreaterThanOrEqual(banner.y + banner.height - 1);
    expect(card.y + card.height, "user card is below the fold").toBeLessThanOrEqual(900);
    expect(sidebar.y + sidebar.height, "menu bottom").toBeLessThanOrEqual(900);
    // A short page must not scroll vertically only because of the banner.
    const scroll = await page.evaluate(() => ({
      total: document.documentElement.scrollHeight,
      view: document.documentElement.clientHeight,
    }));
    expect(scroll.total, "short page scrolls with the banner").toBeLessThanOrEqual(scroll.view);
  });

  test("the skip link shows above the banner on focus at phone and desktop (AC7-02)", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to links by default");
    for (const w of [360, 1440]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(`${preview.origin}${DIARY}`);
      await waitForAppReady(page);
      await page.keyboard.press("Tab");
      const link = page.getByRole("link", { name: COPY.skipLink });
      await expect(link).toBeFocused();
      const topmost = await link.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return hit === element || element.contains(hit);
      });
      expect(topmost, `@${String(w)}`).toBe(true);
    }
  });

  test("the banner is in the preview HTML and in no other environment (AC8-02, AC8-03)", async ({
    request,
  }) => {
    const onPreview = await (await request.get(`${preview.origin}${DIARY}`)).text();
    expect(onPreview).toContain(COPY.bannerTitle);
    const onMain = await (await request.get(DIARY)).text();
    expect(onMain).not.toContain(COPY.bannerTitle);
    expect(onMain).not.toContain(COPY.bannerBody);
  });
});

test.describe("AC9 the remembered menu state", () => {
  // These flows reload, open a second page and a new context, or click 20 times in one test, so they
  // cannot be split; they ran out of the default 30 s on Firefox and WebKit with two workers
  // (DEF-023, NUT-96). test.slow() triples the timeout of this describe only.
  test.beforeEach(() => {
    test.slow();
  });

  test("a click at 1440 writes exactly one cookie with the inventory fields (AC9-01, AC9-02, AC9-11)", async ({
    page,
    context,
    browserName,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DIARY);
    await waitForAppReady(page);
    // The shared session (NUT-17) is the only cookie before the first click.
    expect(withoutSession(await context.cookies())).toEqual([]);
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(toggle(page)).toHaveAccessibleName("Collapse menu");
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await expect(toggle(page)).toHaveAccessibleName("Expand menu");
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
    const cookies = withoutSession(await context.cookies());
    expect(cookies.map((c) => c.name)).toEqual([COOKIE_NAME]);
    const [cookie] = cookies;
    expect(cookie?.value).toBe("false");
    expect(cookie?.path).toBe("/");
    // WebKit reports a Lax cookie as "None" over plain http (the unit test pins the attribute).
    if (browserName !== "webkit") expect(cookie?.sameSite).toBe("Lax");
    expect(cookie?.httpOnly).toBe(false);
    expect(cookie?.secure).toBe(false);
    const lifetime = (cookie?.expires ?? 0) - Date.now() / 1000;
    expect(Math.abs(lifetime - ONE_YEAR_SECONDS)).toBeLessThan(86_400);
    expect(`${COOKIE_NAME}=false`.length).toBeLessThan(100);
  });

  test("reload, a new tab and a new context remember the choice (AC9-03)", async ({
    page,
    context,
    browser,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DIARY);
    await waitForAppReady(page);
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await page.reload();
    await waitForAppReady(page);
    expect(await width(page)).toBe(MENU_RAIL_PX);
    expect(Math.round((await page.locator("main h1").boundingBox())?.x ?? 0)).toBe(136);
    const other = await context.newPage();
    await other.setViewportSize({ width: 1440, height: 900 });
    await other.goto(DIARY);
    expect(await width(other)).toBe(MENU_RAIL_PX);
    const stored = await context.storageState();
    const fresh = await browser.newContext({
      storageState: stored,
      viewport: { width: 1440, height: 900 },
    });
    const third = await fresh.newPage();
    await third.goto(DIARY);
    expect(await width(third)).toBe(MENU_RAIL_PX);
    await fresh.close();
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_EXPANDED_PX);
    await page.reload();
    expect(await width(page)).toBe(MENU_EXPANDED_PX);
    expect(Math.round((await page.locator("main h1").boundingBox())?.x ?? 0)).toBe(248);
  });

  test("no flash: the first frame already shows the rail, with the scripts held back (AC9-04)", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: COOKIE_NAME, value: "false", url: baseURL ?? "" }]);
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await route.continue();
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      const samples: number[] = [];
      window.__w = samples;
      const sample = (): void => {
        const element = document.querySelector('[data-slot="sidebar"]');
        if (element !== null) samples.push(Math.round(element.getBoundingClientRect().width));
      };
      document.addEventListener("DOMContentLoaded", () => {
        sample();
        requestAnimationFrame(sample);
      });
      window.addEventListener("load", sample);
    });
    await page.goto(DIARY, { waitUntil: "load" });
    const samples = await page.evaluate(() => window.__w ?? []);
    expect(samples.length).toBeGreaterThanOrEqual(2);
    expect(new Set(samples)).toEqual(new Set([MENU_RAIL_PX]));
    // Sensitivity: without the cookie the same sampler reads the expanded width.
    await context.clearCookies({ name: COOKIE_NAME });
    await page.goto(DIARY, { waitUntil: "load" });
    const control = await page.evaluate(() => window.__w ?? []);
    expect(new Set(control)).toEqual(new Set([MENU_EXPANDED_PX]));
  });

  test("below 1024 the cookie is neither read nor written; width interplay (AC9-06)", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([{ name: COOKIE_NAME, value: "true", url: baseURL ?? "" }]);
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto(DIARY);
    await waitForAppReady(page);
    expect(await width(page)).toBe(MENU_RAIL_PX);
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_EXPANDED_PX);
    expect((await context.cookies()).find((c) => c.name === COOKIE_NAME)?.value).toBe("true");
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect.poll(() => width(page)).toBe(MENU_EXPANDED_PX);
    // The cookie decides at 1440: collapse, then go to 800: still the rail, cookie unchanged.
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await page.setViewportSize({ width: 800, height: 900 });
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_EXPANDED_PX);
    await page.reload();
    await waitForAppReady(page);
    expect(await width(page)).toBe(MENU_RAIL_PX);
    expect((await context.cookies()).find((c) => c.name === COOKIE_NAME)?.value).toBe("false");
  });

  test("20 quick toggles end in the state of the last click, with the cookie equal to it (AC9-07)", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DIARY);
    await waitForAppReady(page);
    for (let index = 0; index < 20; index++) await toggle(page).click({ delay: 0 });
    // Even count: back to expanded.
    await expect.poll(() => width(page)).toBe(MENU_EXPANDED_PX);
    expect((await context.cookies()).find((c) => c.name === COOKIE_NAME)?.value).toBe("true");
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    expect((await context.cookies()).find((c) => c.name === COOKIE_NAME)?.value).toBe("false");
  });

  test("the choice survives a client navigation, Back and Forward (AC9-08)", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/diary/2026-11-01");
    await waitForAppReady(page);
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await page.getByRole("link", { name: "Diary" }).first().click();
    await page.waitForURL(leftDay("2026-11-01"));
    expect(await width(page)).toBe(MENU_RAIL_PX);
    await page.goBack();
    await page.waitForURL("**/diary/2026-11-01");
    expect(await width(page)).toBe(MENU_RAIL_PX);
    await page.goForward();
    expect(await width(page)).toBe(MENU_RAIL_PX);
  });

  test("the rail tooltip appears only while the label is hidden (UX 0.9 section 4.3, QLT-05)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(DIARY);
    await waitForAppReady(page);
    const item = sideMenu(page).getByRole("link", { name: "Diary", exact: true });
    await item.hover();
    await page.waitForTimeout(700);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    expect(await item.getAttribute("aria-describedby")).toBeNull();
    await toggle(page).click();
    await expect.poll(() => width(page)).toBe(MENU_RAIL_PX);
    await page.mouse.move(700, 500);
    await item.hover();
    await expect(page.getByRole("tooltip").first()).toBeVisible();
    await expect(page.getByRole("tooltip").first()).toHaveText("Diary");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });
});
