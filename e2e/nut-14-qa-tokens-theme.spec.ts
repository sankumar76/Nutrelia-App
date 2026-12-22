import { expect, test, type Page } from "@playwright/test";
import { asRecord, readJson } from "../tests/support/files";
import { parseColour } from "../tests/acceptance/nut-14/colour";
import {
  colourDiff,
  computed,
  DESKTOP,
  GALLERY,
  NOT_FOUND,
  PHONE,
  THEMES,
  token,
  watchPage,
} from "../tests/acceptance/nut-14/browser";
import {
  SHADCN_EXPECTED,
  SHADCN_REQUIRED,
  DARK,
  LIGHT,
} from "../tests/acceptance/nut-14/ux-tokens";
import { waitForAppReady } from "./support/app-ready";

// NUT-14 QA: tokens resolved in the browser (AC-1), Inter and the scales (AC-2), theme, no flash,
// CSP and console (AC-4). Test cases AC1-07, AC1-08, AC1-09, AC2-01..AC2-06, AC4-01..AC4-10.

const LIGHT_BG = "rgb(246, 248, 251)";
const DARK_BG = "rgb(11, 18, 32)";

async function bodyBackground(page: Page): Promise<string> {
  return (await computed(page.locator("body"), ["background-color"]))["background-color"] ?? "";
}

async function rootVariable(page: Page, name: string): Promise<string> {
  return page.evaluate(
    (property) => getComputedStyle(document.documentElement).getPropertyValue(property).trim(),
    name,
  );
}

function normalise(value: string): string {
  return value.toLowerCase().replaceAll(/\s+/g, "");
}

for (const scheme of THEMES) {
  test.describe(`tokens in the browser, ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: DESKTOP });

    test(`AC1-07 shadcn variables resolve to the token they alias, with the UX value (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const pairs = { ...SHADCN_REQUIRED, ...SHADCN_EXPECTED };
      for (const [variable, tokenName] of Object.entries(pairs)) {
        const actual = await rootVariable(page, variable);
        const aliased = await rootVariable(page, tokenName);
        expect(actual, `${variable} must equal ${tokenName}`).not.toBe("");
        expect(normalise(actual), `${variable} vs ${tokenName}`).toBe(normalise(aliased));
      }
      // The UX value itself, not only the alias (guards a typo in the alias target).
      const table = scheme === "dark" ? { ...LIGHT, ...DARK } : LIGHT;
      for (const name of [
        "--brand",
        "--bg",
        "--text",
        "--error",
        "--on-error",
        "--field-border",
        "--nav-bg",
        "--th-bg",
      ]) {
        const expected = table[name] ?? "";
        expect(
          colourDiff(await rootVariable(page, name), parseColour(expected)),
          `${name} in ${scheme}`,
        ).toBe("");
      }
    });

    test(`AC1-09 one radius and one shadow: Card, Button, Input and Alert are 12 px, only the Card carries the shadow (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const shadow =
        scheme === "light"
          ? "rgba(15, 23, 42, 0.08) 0px 4px 24px"
          : "rgba(0, 0, 0, 0.4) 0px 4px 24px";
      for (const [selector, hasShadow] of [
        ["[data-slot=card]", true],
        ["[data-slot=button]", false],
        ["[data-slot=input]", false],
        ["[data-slot=alert]", false],
      ] as const) {
        const css = await computed(page.locator(selector).first(), ["border-radius", "box-shadow"]);
        expect(css["border-radius"], selector).toBe("12px");
        if (hasShadow) expect(css["box-shadow"], selector).toContain(shadow);
        else expect(css["box-shadow"], selector).toBe("none");
      }
    });

    test(`AC3-07 variant looks come from the tokens, hover included (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const button = (name: string) => page.getByRole("button", { name, exact: true });
      const bg = async (name: string) =>
        (await computed(button(name), ["background-color"]))["background-color"] ?? "";
      const fg = async (name: string) => (await computed(button(name), ["color"]))["color"] ?? "";
      const border = async (name: string) =>
        await computed(button(name), ["border-top-color", "border-top-width"]);

      // default: solid brand, on-brand text, brand-hover on hover, no gradient.
      await expect
        .poll(async () => colourDiff(await bg("Primary"), token(scheme, "--brand")))
        .toBe("");
      expect(colourDiff(await fg("Primary"), token(scheme, "--on-brand"))).toBe("");
      expect((await computed(button("Primary"), ["background-image"]))["background-image"]).toBe(
        "none",
      );
      await button("Primary").hover();
      await expect
        .poll(async () => colourDiff(await bg("Primary"), token(scheme, "--brand-hover")))
        .toBe("");

      // outline: field border, brand-ink text, transparent fill.
      expect(parseColour(await bg("Secondary")).a).toBe(0);
      expect(colourDiff(await fg("Secondary"), token(scheme, "--brand-ink"))).toBe("");
      expect(
        colourDiff(
          (await border("Secondary"))["border-top-color"] ?? "",
          token(scheme, "--field-border"),
        ),
      ).toBe("");
      expect((await border("Secondary"))["border-top-width"]).toBe("1px");

      // ghost: no visible border, transparent fill, brand-ink text.
      expect(parseColour(await bg("Ghost")).a).toBe(0);
      expect(parseColour((await border("Ghost"))["border-top-color"] ?? "").a).toBe(0);
      expect(colourDiff(await fg("Ghost"), token(scheme, "--brand-ink"))).toBe("");

      // destructive: --error fill with --on-error text (never white in dark).
      await expect
        .poll(async () => colourDiff(await bg("Delete"), token(scheme, "--error")))
        .toBe("");
      expect(colourDiff(await fg("Delete"), token(scheme, "--on-error"))).toBe("");
    });

    test(`AC3-08 Input: field-border at rest, 2 px --error when invalid, solid surface, 14 px text (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const normal = page.getByLabel("Food name");
      const invalid = page.getByLabel("Servings");
      const rest = await computed(normal, [
        "border-top-color",
        "border-top-width",
        "background-color",
        "color",
        "font-size",
        "border-radius",
      ]);
      expect(colourDiff(rest["border-top-color"] ?? "", token(scheme, "--field-border"))).toBe("");
      expect(rest["border-top-width"]).toBe("1px");
      expect(colourDiff(rest["background-color"] ?? "", token(scheme, "--surface-solid"))).toBe("");
      expect(colourDiff(rest["color"] ?? "", token(scheme, "--text"))).toBe("");
      expect(rest["font-size"]).toBe("14px");
      const bad = await computed(invalid, ["border-top-color", "border-top-width"]);
      expect(colourDiff(bad["border-top-color"] ?? "", token(scheme, "--error"))).toBe("");
      expect(bad["border-top-width"]).toBe("2px");
    });

    test(`AC3-11 Alert variants take their accent from --brand-ink and --error (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const info = page.locator("[data-slot=alert]").filter({ hasText: "Good to know" });
      const danger = page.locator("[data-slot=alert]").filter({ hasText: "Could not save" });
      await expect(info).toHaveAttribute("role", "alert");
      await expect(danger).toHaveAttribute("role", "alert");
      expect(
        colourDiff(
          (await computed(info, ["border-top-color"]))["border-top-color"] ?? "",
          token(scheme, "--brand-ink"),
        ),
      ).toBe("");
      expect(
        colourDiff(
          (await computed(danger, ["border-top-color"]))["border-top-color"] ?? "",
          token(scheme, "--error"),
        ),
      ).toBe("");
    });

    test(`AC3-10 Checkbox: unchecked border is --field-border, checked is the brand fill (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const off = page.locator("#gallery-unchecked");
      const on = page.locator("#gallery-checked");
      expect(
        colourDiff(
          (await computed(off, ["border-top-color"]))["border-top-color"] ?? "",
          token(scheme, "--field-border"),
        ),
      ).toBe("");
      expect(
        colourDiff(
          (await computed(on, ["background-color"]))["background-color"] ?? "",
          token(scheme, "--brand"),
        ),
      ).toBe("");
      expect(
        colourDiff((await computed(on, ["color"]))["color"] ?? "", token(scheme, "--on-brand")),
      ).toBe("");
    });

    test(`AC3-13 Skeleton: a text-free surface block with a running animation (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const skeleton = page.locator("[data-slot=skeleton]").first();
      expect((await skeleton.textContent())?.trim()).toBe("");
      expect(
        colourDiff(
          (await computed(skeleton, ["background-color"]))["background-color"] ?? "",
          token(scheme, "--surface-2"),
        ),
      ).toBe("");
      expect((await computed(skeleton, ["animation-name"]))["animation-name"]).not.toBe("none");
      await expect(page.locator("[aria-busy=true]").first()).toBeVisible();
    });

    test(`AC8-03 the Logo gradient and glyph resolve from --logo-a, --logo-b and --logo-ink (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const stops = await page
        .locator("main header svg stop")
        .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).stopColor));
      expect(stops).toHaveLength(2);
      expect(colourDiff(stops[0] ?? "", token(scheme, "--logo-a"))).toBe("");
      expect(colourDiff(stops[1] ?? "", token(scheme, "--logo-b"))).toBe("");
      const glyph = await page
        .locator("main header svg")
        .last()
        .evaluate((element) => getComputedStyle(element).color);
      expect(colourDiff(glyph, token(scheme, "--logo-ink"))).toBe("");
    });
  });
}

test.describe("theme switch at runtime", () => {
  test("AC1-08 / AC8-03 toggling the dark class (or the system setting) re-resolves tokens and the Logo without reload", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(GALLERY);
    // The class is toggled by hand: wait until React has hydrated, or the theme provider can reset it.
    await waitForAppReady(page);
    expect(await bodyBackground(page)).toBe(LIGHT_BG);
    const stopsOf = () =>
      page
        .locator("main header svg stop")
        .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).stopColor));
    expect(colourDiff((await stopsOf())[0] ?? "", token("light", "--logo-a"))).toBe("");

    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
    });
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG);
    expect(colourDiff((await stopsOf())[0] ?? "", token("dark", "--logo-a"))).toBe("");
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
    });
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG);
    expect(colourDiff((await stopsOf())[0] ?? "", token("light", "--logo-a"))).toBe("");
  });

  test("AC1-08 / AC8-03 a change of the system setting switches class, colour-scheme, tokens and Logo without reload", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(GALLERY);
    // The class is toggled by hand: wait until React has hydrated, or the theme provider can reset it.
    await waitForAppReady(page);
    const scheme = (): Promise<string> =>
      page.locator("html").evaluate((element) => getComputedStyle(element).colorScheme);
    const stop = (): Promise<string> =>
      page
        .locator("main header svg stop")
        .first()
        .evaluate((element) => getComputedStyle(element).stopColor);
    expect(await scheme()).toBe("light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG);
    await expect.poll(scheme).toBe("dark");
    expect(colourDiff(await stop(), token("dark", "--logo-a"))).toBe("");
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => bodyBackground(page)).toBe(LIGHT_BG);
    await expect.poll(scheme).toBe("light");
    expect(colourDiff(await stop(), token("light", "--logo-a"))).toBe("");
  });

  test("AC4-09 twenty rapid system changes end in a consistent state (class, colour scheme, background)", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    for (let index = 0; index < 20; index += 1)
      await page.emulateMedia({ colorScheme: index % 2 === 0 ? "dark" : "light" });
    // The last emulation was "light"; flip once more so the final state is dark.
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => bodyBackground(page)).toBe(DARK_BG);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(
      await page.locator("html").evaluate((element) => getComputedStyle(element).colorScheme),
    ).toBe("dark");
  });

  test("AC4-07 an unknown stored theme or a blocked localStorage leaves the page readable with no uncaught error", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await page.evaluate(() => {
      window.localStorage.setItem("theme", "purple");
    });
    await page.reload();
    // next-themes applies the stored name as a class without validating it (known limitation, PR note).
    // Whatever it does, the page must stay one of the two themes and raise no error.
    expect([LIGHT_BG, DARK_BG]).toContain(await bodyBackground(page));
    expect(watch.logged).toEqual([]);

    const blocked = await page.context().newPage();
    const blockedWatch = await watchPage(blocked);
    await blocked.emulateMedia({ colorScheme: "dark" });
    await blocked.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await blocked.goto("/");
    expect(await bodyBackground(blocked)).toBe(DARK_BG);
    expect(blockedWatch.logged.filter((entry) => entry.startsWith("[pageerror]"))).toEqual([]);
  });
});

for (const scheme of THEMES) {
  test.describe(`no flash and a clean console, ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: DESKTOP });
    const expected = scheme === "dark" ? DARK_BG : LIGHT_BG;

    test(`AC4-03 the theme is right at the first frame even when every app script is delayed 2 s (${scheme})`, async ({
      page,
    }) => {
      await watchPage(page);
      await page.route("**/_next/static/chunks/**", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        await route.continue();
      });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__qaThemeFirstFrame !== undefined);
      const frame = await page.evaluate(() => window.__qaThemeFirstFrame ?? null);
      const ready = await page.evaluate(() => window.__qaThemeAtDomReady ?? null);
      for (const [label, value] of [
        ["first frame", frame],
        ["DOMContentLoaded", ready],
      ] as const) {
        expect(value, label).not.toBeNull();
        expect(value?.background, label).toBe(expected);
        expect(value?.dark, label).toBe(scheme === "dark");
      }
      expect(
        await page.locator("html").evaluate((element) => getComputedStyle(element).colorScheme),
      ).toBe(scheme);
    });

    test(`AC4-03 sensitivity: without the inline theme script the same check sees the wrong theme (${scheme})`, async ({
      page,
    }) => {
      test.skip(scheme !== "dark", "the stripped page is wrong only when the system is dark");
      await watchPage(page);
      // Only the scripts are late; the stylesheet is on time, so the page paints in whatever theme
      // the HTML itself selected (without the inline script: the light default).
      await page.route(/\/_next\/static\/chunks\/[^?]*\.js(\?.*)?$/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        await route.continue();
      });
      await page.route("**/", async (route) => {
        if (route.request().resourceType() !== "document") return route.continue();
        const response = await route.fetch();
        const html = (await response.text()).replaceAll(
          /<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>/g,
          "",
        );
        // The body changed, so the original length and encoding no longer describe it.
        const headers = Object.fromEntries(
          Object.entries(response.headers()).filter(
            ([name]) => name !== "content-encoding" && name !== "content-length",
          ),
        );
        return route.fulfill({ status: response.status(), headers, body: html });
      });
      await page.goto("/", { waitUntil: "commit" });
      await page.waitForFunction(() => {
        const body = document.querySelector("body");
        return body !== null && getComputedStyle(body).backgroundColor !== "rgba(0, 0, 0, 0)";
      });
      const painted = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(painted).toBe(LIGHT_BG);
    });

    for (const path of ["/", NOT_FOUND, GALLERY]) {
      test(`AC4-04 ${path} has no console error or warning, page error or unexpected CSP violation, also after a live switch (${scheme})`, async ({
        page,
      }) => {
        const watch = await watchPage(page);
        await page.goto(path);
        await page.emulateMedia({ colorScheme: scheme === "dark" ? "light" : "dark" });
        await page.emulateMedia({ colorScheme: scheme });
        // Only the browser's own 404 resource line is tolerated on the missing URL.
        const logged = watch.logged.filter(
          (entry) => !(path === NOT_FOUND && entry.includes("status of 404")),
        );
        // ADR-007 (NUT-15) allows style attributes, so the gallery's three Radix Checkbox hidden
        // inputs no longer violate the CSP: every page, the gallery included, is silent.
        expect(logged).toEqual([]);
        expect(await watch.violations()).toEqual([]);
        if (path === GALLERY) expect(await page.getByRole("checkbox").count()).toBe(3);
      });
    }
  });
}

test.describe("CSP and nonce", () => {
  test("AC4-05 each request gets a fresh nonce; every inline script and the theme script carry that response's nonce", async ({
    request,
  }) => {
    const nonces: string[] = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await request.get("/");
      const csp = response.headers()["content-security-policy"] ?? "";
      const nonce = /'nonce-([^']+)'/.exec(csp)?.[1] ?? "";
      expect(nonce).not.toBe("");
      nonces.push(nonce);
      const html = await response.text();
      const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)];
      expect(inline.length).toBeGreaterThan(0);
      for (const [, attributes] of inline) expect(attributes).toContain(`nonce="${nonce}"`);
      expect(html).toMatch(/<script[^>]*nonce="[^"]+"[^>]*>[^<]*localStorage/);
      // The nonce is never exposed as a response header (NUT-11 AC6-13).
      expect(response.headers()["x-nonce"]).toBeUndefined();
      // Nothing outside the CSP and the HTML carries it (the Link header would leak it, AC8-11).
      expect(response.headers()["link"] ?? "").not.toContain(nonce);
    }
    expect(new Set(nonces).size).toBe(2);
  });

  test("AC4-06 the production CSP is not weakened: no unsafe-inline in script-src or style-src; style-src-attr only as ADR-007 says", async ({
    request,
  }) => {
    for (const path of ["/", NOT_FOUND, GALLERY]) {
      const csp = (await request.get(path)).headers()["content-security-policy"] ?? "";
      const directives = Object.fromEntries(
        csp.split(";").map((part) => {
          const [name = "", ...values] = part.trim().split(/\s+/);
          return [name, values];
        }),
      );
      expect(directives["script-src"], path).not.toContain("'unsafe-inline'");
      expect(directives["style-src"], path).not.toContain("'unsafe-inline'");
      expect(directives["script-src"], path).not.toContain("'unsafe-eval'");
      expect(directives["style-src-elem"], path).toBeUndefined();
      // ADR-007 (NUT-15): exactly ['unsafe-inline'], never a nonce or hash.
      expect(directives["style-src-attr"], path).toEqual(["'unsafe-inline'"]);
      expect(directives["font-src"], path).toEqual(["'self'"]);
    }
  });

  test("AC4-10 PRF-07 the home page does not ship the message bundle to the client", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    const gallery = asRecord(readJson("src/messages/en.json")["Gallery"]);
    const strings = Object.values(gallery).filter(
      (value): value is string => typeof value === "string" && value.length > 20,
    );
    expect(strings.length).toBeGreaterThan(1);
    for (const text of strings) expect(html).not.toContain(text);
  });

  test("AC-9 nothing links to the gallery: the home and 404 HTML never mention /dev/components", async ({
    request,
  }) => {
    for (const path of ["/", NOT_FOUND])
      expect(await (await request.get(path)).text()).not.toContain("/dev/components");
  });
});

test.describe("Inter, no third party, scales", () => {
  for (const scheme of THEMES) {
    for (const path of ["/", NOT_FOUND, GALLERY]) {
      test(`AC2-01 ${path} in ${scheme}: every request is same-origin and the font is a woff2 under /_next/static/media`, async ({
        page,
        baseURL,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        const requests: string[] = [];
        page.on("request", (request) => requests.push(request.url()));
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const origin = new URL(String(baseURL)).origin;
        const foreign = requests.filter(
          (url) => !url.startsWith(origin) && !url.startsWith("data:") && !url.startsWith("blob:"),
        );
        expect(foreign).toEqual([]);
        expect(requests.filter((url) => /googleapis|gstatic/.test(url))).toEqual([]);
        expect(
          requests.some((url) => url.includes("/_next/static/media/") && url.endsWith(".woff2")),
        ).toBe(true);
      });
    }
  }

  test("AC2-02 Inter is applied, faces are 400, 600 and 700 only, and the CSP font-src stays 'self'", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    await page.goto(GALLERY);
    await page.evaluate(() => document.fonts.ready);
    expect((await computed(page.locator("body"), ["font-family"]))["font-family"]).toMatch(/Inter/);
    expect(await page.evaluate(() => document.fonts.check("14px Inter"))).toBe(true);
    const faces = await page.evaluate(() =>
      [...document.fonts].map((face) => `${face.family}|${face.weight}`),
    );
    // next/font also registers a size-adjusted local fallback ("... Fallback"); it has no weight.
    const inter = faces.filter((face) => /Inter/.test(face) && !/Fallback/i.test(face));
    expect(inter.length).toBeGreaterThan(0);
    for (const face of inter) expect(["400", "600", "700"]).toContain(face.split("|")[1]);
    expect(new Set(inter.map((face) => face.split("|")[1])).size).toBeGreaterThan(0);
    expect(
      (await watch.violations()).filter((violation) => violation.directive.startsWith("font-src")),
    ).toEqual([]);
  });

  // D-038 / C62 (NUT-115): the one deliberate exception to "the scale never changes with width" is
  // the text typed in a field: 16 px below 768 px, 14 px from 768 px (UX 4.6). It is checked for
  // the inputs below; every other element must still be one of the four sizes at both widths, and a
  // field at the wrong size for its width is an offender like any other.
  for (const viewport of [PHONE, DESKTOP]) {
    test(`AC2-03 the gallery uses only 12, 14, 18 and 24 px and weights 400, 600, 700, with filled inputs at the field size of their width, at ${String(viewport.width)} px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(GALLERY);
      const fieldSize = viewport.width < 768 ? "16px" : "14px";
      const used = await page.evaluate((expectedFieldSize) => {
        const sizes = new Set<string>();
        const weights = new Set<string>();
        const offenders: string[] = [];
        let fields = 0;
        const NOT_FIELD_TYPES = [
          "checkbox",
          "radio",
          "hidden",
          "range",
          "color",
          "file",
          "button",
          "submit",
          "reset",
          "image",
        ];
        for (const element of document.querySelectorAll("main *")) {
          const own = [...element.childNodes].some(
            (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
          );
          // The hidden input of a checkbox or radio has a value too ("on") but no field text. These
          // types carry none, so every other input type stays a field and stays pinned.
          const isField =
            element instanceof HTMLInputElement &&
            !NOT_FIELD_TYPES.includes(element.type) &&
            element.value !== "";
          if (!own && !isField) continue;
          const css = getComputedStyle(element);
          weights.add(css.fontWeight);
          if (isField) {
            fields += 1;
            if (css.fontSize !== expectedFieldSize || css.fontWeight !== "400")
              offenders.push(`input ${css.fontSize}/${css.fontWeight}`);
            continue;
          }
          sizes.add(css.fontSize);
          if (
            !["12px", "14px", "18px", "24px"].includes(css.fontSize) ||
            !["400", "600", "700"].includes(css.fontWeight)
          )
            offenders.push(`${element.tagName.toLowerCase()} ${css.fontSize}/${css.fontWeight}`);
        }
        return { sizes: [...sizes].sort(), weights: [...weights].sort(), offenders, fields };
      }, fieldSize);
      expect(
        used.fields,
        "the gallery has filled inputs, so the field check is not vacuous",
      ).toBeGreaterThan(0);
      expect(used.offenders).toEqual([]);
      expect(used.sizes).toEqual(["12px", "14px", "18px", "24px"]);
    });
  }

  test("AC2-04 line heights: body 21 px (1.5), h1 30 px, h2 22.5 px (1.25)", async ({ page }) => {
    await page.goto(GALLERY);
    expect((await computed(page.locator("body"), ["line-height"]))["line-height"]).toBe("21px");
    expect(
      await computed(page.locator("h1").first(), ["line-height", "font-size", "font-weight"]),
    ).toEqual({
      "line-height": "30px",
      "font-size": "24px",
      "font-weight": "700",
    });
    const h2 = await computed(page.locator("h2").first(), [
      "line-height",
      "font-size",
      "font-weight",
    ]);
    expect(h2).toEqual({ "line-height": "22.5px", "font-size": "18px", "font-weight": "600" });
  });

  test("AC2-05 tabular figures align digits; proportional figures do not (sensitivity)", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const width = (id: string) =>
      page.getByTestId(id).evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().width;
      });
    expect(await width("tabular-wide")).toBeCloseTo(await width("tabular-narrow"), 3);
    expect(
      Math.abs((await width("proportional-wide")) - (await width("proportional-narrow"))),
    ).toBeGreaterThan(1);
    expect(
      (await computed(page.getByTestId("tabular-wide"), ["font-variant-numeric"]))[
        "font-variant-numeric"
      ],
    ).toContain("tabular-nums");
  });

  test("AC2-06 spacing from the scale: Card padding 16, gap 12, form field gap 16, page padding 16 phone and 24 desktop", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(GALLERY);
    const card = await computed(page.locator("[data-slot=card]").first(), [
      "padding-top",
      "padding-bottom",
      "row-gap",
    ]);
    expect(card).toEqual({ "padding-top": "16px", "padding-bottom": "16px", "row-gap": "12px" });
    expect((await computed(page.locator("main form"), ["row-gap"]))["row-gap"]).toBe("16px");
    expect((await computed(page.locator("main"), ["padding-left"]))["padding-left"]).toBe("24px");
    await page.setViewportSize(PHONE);
    expect((await computed(page.locator("main"), ["padding-left"]))["padding-left"]).toBe("16px");
  });

  test("AC3-06 Button and Input are 44 px below 768 px and 40 px from 768 px, as min-height", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const button = page.getByRole("button", { name: "Primary", exact: true });
    const input = page.getByLabel("Food name");
    for (const [width, expected] of [
      [360, 44],
      [767, 44],
      [768, 40],
      [1023, 40],
      [1024, 40],
      [1440, 40],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      expect((await button.boundingBox())?.height, `Button at ${String(width)}`).toBe(expected);
      expect((await input.boundingBox())?.height, `Input at ${String(width)}`).toBe(expected);
      expect((await computed(button, ["min-height"]))["min-height"]).toBe(`${String(expected)}px`);
    }
  });
});
