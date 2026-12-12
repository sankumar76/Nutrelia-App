import { expect, test, type Page } from "@playwright/test";
import { watchPage } from "../tests/acceptance/nut-14/browser";
import { COPY } from "../tests/acceptance/nut-15/ux-shell";
import { waitForAppReady } from "./support/app-ready";
import { watchResponses, withoutDocument404Notes } from "./support/qa-shell";

// NUT-15 QA: CSP behaviour in a real browser (G-02, G-03, G-05, G-11 equivalent), network (X-06),
// the deterministic render guard (G-12) and the JS first-load check (G-06, browser half).

const DIARY = "/diary/2026-11-18";
const THEMES = ["light", "dark"] as const;

async function open(
  page: Page,
  width: number,
  path: string,
  theme: (typeof THEMES)[number] = "light",
): Promise<void> {
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
  await waitForAppReady(page);
}

test.describe("G-02 zero CSP violations, console errors or warnings", () => {
  for (const theme of THEMES) {
    test(`${theme}: Diary, not-found, / and the gallery, including toggles, the rail, a tooltip and a toast`, async ({
      page,
    }) => {
      const watch = await watchPage(page);
      const responses = watchResponses(page);
      for (const path of [
        DIARY,
        "/diary/not-a-date",
        "/qa-missing-nut15",
        "/",
        "/dev/components",
      ]) {
        await open(page, 1440, path, theme);
      }
      // Shell interactions at 1440: collapse, hover the rail item for a tooltip, expand again.
      await open(page, 1440, DIARY, theme);
      const toggle = page.locator("header").getByRole("button", { name: /menu/i });
      await toggle.click();
      await page
        .locator('[data-slot="sidebar"]')
        .getByRole("link", { name: "Diary", exact: true })
        .hover();
      await page.getByRole("tooltip").first().waitFor({ state: "visible", timeout: 4000 });
      await page.keyboard.press("Escape");
      await toggle.click();
      // Tablet: expand the rail, then the gallery toast.
      await open(page, 800, DIARY, theme);
      await page.locator("header").getByRole("button", { name: /menu/i }).click();
      await open(page, 1440, "/dev/components", theme);
      await page.getByRole("button", { name: /toast/i }).first().click();
      await page.waitForTimeout(600);
      expect(await watch.violations()).toEqual([]);
      expect(responses.subresourceFailures()).toEqual([]);
      expect(withoutDocument404Notes(watch.logged, responses.documents404())).toEqual([]);
    });
  }
});

test.describe("G-03 attributes only", () => {
  test("a style attribute applies and a script-injected <style> does not", async ({ page }) => {
    await open(page, 1440, DIARY);
    const result = await page.evaluate(async () => {
      const violations: string[] = [];
      document.addEventListener("securitypolicyviolation", (event) =>
        violations.push(event.violatedDirective),
      );
      // ADR-007 hidden-input proof (G-11 equivalent): the attributes Radix puts on a form checkbox.
      const input = document.createElement("input");
      input.setAttribute("aria-hidden", "true");
      input.setAttribute("style", "opacity:0;position:absolute;pointer-events:none;margin:0");
      document.body.append(input);
      const css = getComputedStyle(input);
      const attr = { opacity: css.opacity, position: css.position };
      const sheet = document.createElement("style");
      sheet.textContent = "body{outline:7px solid red}";
      document.head.append(sheet);
      await new Promise((resolve) => setTimeout(resolve, 300));
      return {
        attr,
        outline: getComputedStyle(document.body).outlineWidth,
        violations,
      };
    });
    expect(result.attr).toEqual({ opacity: "0", position: "absolute" });
    expect(result.outline).not.toBe("7px");
    // A script element created by the page's own script is trusted under 'strict-dynamic' (that is
    // what the directive is for), so only the style element is a meaningful probe here.
    expect(result.violations).toEqual(expect.arrayContaining(["style-src-elem"]));
  });

  test("every style attribute in the served HTML is a custom property with a plain value", async ({
    request,
  }) => {
    for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15"]) {
      const html = await (await request.get(path)).text();
      for (const match of html.matchAll(/ style="([^"]*)"/g)) {
        const declarations = (match[1] ?? "")
          .split(";")
          .map((d) => d.trim())
          .filter(Boolean);
        for (const declaration of declarations) {
          expect(declaration, `${path}: style="${match[1] ?? ""}"`).toMatch(
            /^--[\w-]+:\s*[\w.%()+*/ -]+$/,
          );
        }
      }
    }
  });
});

test.describe("G-05 no overlay at any width or state", () => {
  test("no dialog, scrim, sheet or portal other than a tooltip, in rail, expanded and phone states", async ({
    page,
  }) => {
    for (const width of [360, 767, 768, 1023, 1024, 1440]) {
      await open(page, width, DIARY);
      for (const key of ["Tab", "Tab", "Enter", "Escape", "Tab", "Space"])
        await page.keyboard.press(key);
      const found = await page.evaluate(() => ({
        dialogs: document.querySelectorAll(
          '[role="dialog"],[role="alertdialog"],[data-slot="sheet-overlay"]',
        ).length,
        scrims: [...document.querySelectorAll("body *")].filter((e) =>
          /bg-black\/50/.test(e.getAttribute("class") ?? ""),
        ).length,
        portals: [...document.querySelectorAll("[data-radix-portal]")].filter(
          (e) => e.querySelector('[role="tooltip"],[data-radix-popper-content-wrapper]') === null,
        ).length,
      }));
      expect(found, `@${String(width)}`).toEqual({ dialogs: 0, scrims: 0, portals: 0 });
    }
  });
});

test.describe("X-06 no third-party requests", () => {
  test("every request on the shell pages goes to the same origin", async ({ page, baseURL }) => {
    const foreign: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith(baseURL ?? ""))
        foreign.push(url);
    });
    for (const path of [DIARY, "/diary/not-a-date", "/qa-missing-nut15", "/"]) {
      await open(page, 1440, path);
      await open(page, 360, path);
    }
    expect(foreign).toEqual([]);
  });
});

test.describe("G-12 the H1 does not wait for JavaScript", () => {
  for (const [width, theme] of [
    [360, "light"],
    [1440, "dark"],
  ] as const) {
    test(`@${String(width)} ${theme}: with the chunks held back 2 s the H1 is in the server HTML and visible at the first frame`, async ({
      page,
      request,
    }) => {
      const html = await (await request.get(DIARY)).text();
      expect(html).toMatch(/<h1[^>]*>18 Nov 2026<\/h1>/);
      await page.route("**/_next/static/chunks/**", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        await route.continue();
      });
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript(() => {
        const found: unknown[] = [];
        window.__h1 = found;
        const sample = (): void => {
          const h1 = document.querySelector("h1");
          if (h1 === null) return;
          const rect = h1.getBoundingClientRect();
          found.push({
            text: h1.textContent,
            visible:
              rect.width > 0 && rect.height > 0 && getComputedStyle(h1).visibility === "visible",
          });
        };
        document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(sample));
      });
      await page.goto(DIARY, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => (window.__h1?.length ?? 0) > 0);
      const samples = await page.evaluate(() => window.__h1 ?? []);
      expect(samples[0]).toEqual({ text: "18 Nov 2026", visible: true });
    });
  }
});

test.describe("G-06 the first-load JavaScript carries no Toaster on product pages", () => {
  test("no Sonner code or markup on / and the Diary; the gallery still has it", async ({
    page,
  }) => {
    const sources: string[] = [];
    page.on("response", async (response) => {
      if (response.url().includes("/_next/static/") && response.url().endsWith(".js")) {
        sources.push(await response.text().catch(() => ""));
      }
    });
    await open(page, 1440, DIARY);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.join("\n")).not.toContain("data-sonner-toaster");
    await expect(page.locator("[data-sonner-toaster]")).toHaveCount(0);
    await open(page, 1440, "/dev/components");
    await expect(page.getByRole("button", { name: /toast/i }).first()).toBeVisible();
  });
});

test.describe("AC4-22 / X-04 strings stay out of other pages", () => {
  test("the Diary HTML carries no gallery text and no message provider payload", async ({
    request,
  }) => {
    const html = await (await request.get(DIARY)).text();
    expect(html).not.toMatch(/Component gallery|toastMessage|NextIntlClientProvider/i);
    expect(html).toContain(COPY.skipLink);
    expect(html.match(/<main\b/g)).toHaveLength(1);
  });
});
