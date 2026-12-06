import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { contrastRatio, parseColor } from "../tests/design/contrast";

// NUT-14 (DS-01): theme, font, tokens and base components in a real browser, on a production build.
// /dev/components is served because the e2e server runs with APP_ENV=ci.

const GALLERY = "/dev/components";
const LIGHT_BG = "rgb(246, 248, 251)";
const DARK_BG = "rgb(11, 18, 32)";
const PHONE = { width: 360, height: 800 } as const;
const DESKTOP = { width: 1280, height: 900 } as const;
/** The gallery's three Radix checkboxes each render a hidden input with an inline style. */
const RADIX_CHECKBOX_COUNT = 3;
const RADIX_CHECKBOX_VIOLATION = "[csp] style-src-attr inline INPUT";

declare global {
  interface Window {
    __cspViolations?: string[];
    __themeAtDomReady?: { dark: boolean; background: string };
  }
}

/** Records console problems, page errors and CSP violation events for one page. */
async function watchPage(page: Page): Promise<{ issues: () => Promise<string[]> }> {
  const logged: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning")
      logged.push(`[${message.type()}] ${message.text()}`);
  });
  page.on("pageerror", (error) => logged.push(`[pageerror] ${error.message}`));
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      const target = event.target instanceof Element ? event.target.tagName : "none";
      window.__cspViolations?.push(`${event.violatedDirective} ${event.blockedURI} ${target}`);
    });
    document.addEventListener("DOMContentLoaded", () => {
      window.__themeAtDomReady = {
        dark: document.documentElement.classList.contains("dark"),
        background: getComputedStyle(document.body).backgroundColor,
      };
    });
  });
  return {
    issues: async () => [
      ...logged,
      ...(await page.evaluate(() => window.__cspViolations ?? [])).map((v) => `[csp] ${v}`),
    ],
  };
}

async function backgroundOf(page: Page, selector = "body"): Promise<string> {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`theme follows the system: ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const path of ["/", "/qa-missing-nut-14"] as const) {
      test(`AC-4: ${path} uses the ${scheme} theme with no console or CSP errors`, async ({
        page,
      }) => {
        const watch = await watchPage(page);
        await page.goto(path);
        await expect(page.locator("html")).toHaveClass(
          scheme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/,
        );
        expect(await backgroundOf(page)).toBe(scheme === "dark" ? DARK_BG : LIGHT_BG);
        expect(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme)).toBe(
          scheme,
        );
        // The browser itself logs the 404 status of the requested document on the missing URL.
        const issues = (await watch.issues()).filter(
          (issue) => !(path !== "/" && issue.includes("status of 404")),
        );
        expect(issues).toEqual([]);
      });
    }

    test(`AC-4: the ${scheme} theme is applied before the page is interactive (no flash)`, async ({
      page,
    }) => {
      await watchPage(page);
      await page.goto("/");
      const atDomReady = await page.evaluate(() => window.__themeAtDomReady);
      expect(atDomReady).toEqual({
        dark: scheme === "dark",
        background: scheme === "dark" ? DARK_BG : LIGHT_BG,
      });
    });
  });
}

test.describe("theme at runtime", () => {
  test("AC-4: the theme follows a live change of the system setting", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await backgroundOf(page)).toBe(LIGHT_BG);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => backgroundOf(page)).toBe(DARK_BG);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => backgroundOf(page)).toBe(LIGHT_BG);
  });

  test("AC-4: a stored choice wins over the system setting", async ({ page }) => {
    // No toggle ships in this story, but the provider must already honour a stored choice. Unlike
    // QA's wish list, next-themes does not validate the stored value (an unknown name is applied as
    // a class); recorded as a known limitation in the PR.
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.evaluate(() => {
      window.localStorage.setItem("theme", "dark");
    });
    await page.reload();
    expect(await backgroundOf(page)).toBe(DARK_BG);

    await page.emulateMedia({ colorScheme: "dark" });
    await page.evaluate(() => {
      window.localStorage.setItem("theme", "light");
    });
    await page.reload();
    expect(await backgroundOf(page)).toBe(LIGHT_BG);
  });

  test("AC-4: every inline script carries the nonce of the response CSP", async ({ request }) => {
    const response = await request.get("/");
    const csp = response.headers()["content-security-policy"] ?? "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonce).toBeTruthy();
    const html = await response.text();
    const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/g)];
    expect(inline.length).toBeGreaterThan(0);
    for (const [, attributes] of inline) expect(attributes).toContain(`nonce="${String(nonce)}"`);
    // The next-themes init script is one of them.
    expect(html).toMatch(/<script[^>]*nonce="[^"]+"[^>]*>[^<]*localStorage/);
  });

  test("AC-4: production CSP keeps script-src and style-src free of unsafe-inline", async ({
    request,
  }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"] ?? "";
    expect(csp).not.toMatch(/(?:script-src|style-src)[^;]*unsafe-inline/);
    expect(csp).not.toContain("style-src-attr");
  });
});

test.describe("font", () => {
  test("AC-2: Inter is self-hosted and no request leaves the origin", async ({ page, baseURL }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const family = await backgroundFamily(page);
    expect(family).toMatch(/Inter/);
    expect(await page.evaluate(() => document.fonts.check("14px Inter"))).toBe(true);
    const foreign = requests.filter(
      (url) => !url.startsWith(String(baseURL)) && !url.startsWith("data:"),
    );
    expect(foreign).toEqual([]);
    expect(
      requests.some((url) => url.includes("/_next/static/media/") && url.endsWith(".woff2")),
    ).toBe(true);
  });
});

async function backgroundFamily(page: Page): Promise<string> {
  return page.locator("body").evaluate((element) => getComputedStyle(element).fontFamily);
}

test.describe("gallery (AC-9)", () => {
  test("AC-9: shows every base component, in the active theme, built from ui and common only", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 1, name: "Component gallery" })).toBeVisible();
    for (const name of ["Primary", "Secondary", "Ghost", "Delete"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
      await expect(page.getByRole("button", { name: `${name} (disabled)` })).toBeDisabled();
    }
    await expect(page.getByLabel("Food name")).toBeEditable();
    await expect(page.getByLabel("Servings")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Source")).toBeDisabled();
    await expect(page.getByRole("checkbox", { name: "Show calories first" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Share with friends" })).toBeDisabled();
    await expect(page.getByRole("alert").filter({ hasText: "Could not save" })).toBeVisible();
    await expect(page.getByText("Good to know")).toBeVisible();
    await expect(page.getByRole("button", { name: "Show a toast" })).toBeVisible();
    await expect(page.getByTestId("tabular-wide")).toBeVisible();
  });

  test("AC-9: the form shows one invalid field with a linked, announced message and no CSP error", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    await page.goto(GALLERY);
    const name = page.getByLabel("Display name");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    const describedBy = (await name.getAttribute("aria-describedby")) ?? "";
    const ids = describedBy.split(" ");
    expect(ids).toHaveLength(2);
    await expect(page.locator(`[id="${ids[1] ?? ""}"]`)).toHaveText("Use at least 3 characters.");
    await expect(page.locator(`[id="${ids[1] ?? ""}"]`)).toHaveAttribute("role", "alert");
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "false");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(name).toBeFocused();

    // Radix renders a hidden form input per checkbox with an inline style, which the nonce-only CSP
    // blocks (style-src-attr, ADR-007 relaxes it in NUT-15). Exactly one such violation per
    // checkbox, reported on an INPUT, is allowed; every other violation and console line is fatal
    // (SEC-03).
    const issues = await watch.issues();
    const allowedCsp = issues.filter((issue) => issue === RADIX_CHECKBOX_VIOLATION);
    expect(allowedCsp).toHaveLength(RADIX_CHECKBOX_COUNT);
    const unexpected = issues.filter(
      (issue) => issue !== RADIX_CHECKBOX_VIOLATION && !/inline style violates/.test(issue),
    );
    expect(unexpected).toEqual([]);
    // The browser's console line for each allowed violation: no more than one per checkbox.
    expect(
      issues.filter((issue) => /inline style violates/.test(issue)).length,
    ).toBeLessThanOrEqual(RADIX_CHECKBOX_COUNT);
  });

  test("AC-3: the toast is styled, has an action and shows the tooltip on keyboard focus", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await page.getByRole("button", { name: "Show a toast" }).click();
    const toast = page.locator("[data-sonner-toast]").first();
    await expect(toast).toContainText("Entry added to Breakfast");
    await expect(toast.getByRole("button", { name: "Undo" })).toBeVisible();
    // Sonner's own CSS reached the page (the nonce bridge): the toaster is fixed to the viewport.
    expect(
      await page.locator("[data-sonner-toaster]").evaluate((el) => getComputedStyle(el).position),
    ).toBe("fixed");

    await page.getByRole("button", { name: "What is a tooltip?" }).focus();
    await expect(page.getByRole("tooltip")).toHaveText("A short hint on hover or keyboard focus.");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });

  test("AC-3: buttons are 40 px high on the website layout and 44 px on the phone layout", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(GALLERY);
    const button = page.getByRole("button", { name: "Primary", exact: true });
    const input = page.getByLabel("Food name");
    expect((await button.boundingBox())?.height).toBe(40);
    expect((await input.boundingBox())?.height).toBe(40);
    await page.setViewportSize({ width: 767, height: 900 });
    expect((await button.boundingBox())?.height).toBe(44);
    await page.setViewportSize({ width: 768, height: 900 });
    expect((await button.boundingBox())?.height).toBe(40);
    await page.setViewportSize(PHONE);
    expect((await input.boundingBox())?.height).toBe(44);
  });

  test("AC-2: the type scale and the tabular numbers utility", async ({ page }) => {
    await page.goto(GALLERY);
    const widthOf = (id: string) =>
      page.getByTestId(id).evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().width;
      });
    expect(await widthOf("tabular-wide")).toBe(await widthOf("tabular-narrow"));
    expect(await widthOf("proportional-wide")).not.toBe(await widthOf("proportional-narrow"));

    const used = await page.evaluate(() => {
      const sizes = new Set<string>();
      const weights = new Set<string>();
      for (const element of document.querySelectorAll("main *")) {
        if (!(element instanceof HTMLElement) || element.textContent.trim() === "") continue;
        if (
          ![...element.childNodes].some(
            (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
          )
        )
          continue;
        const style = getComputedStyle(element);
        sizes.add(style.fontSize);
        weights.add(style.fontWeight);
      }
      return { sizes: [...sizes].sort(), weights: [...weights].sort() };
    });
    expect(used.sizes).toEqual(["12px", "14px", "18px", "24px"]);
    expect(used.weights).toEqual(["400", "600", "700"]);
  });

  test("AC-7: Tab shows a 3 px solid brand-ink outline with 2 px offset, Card and Input use one 12 px radius", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(GALLERY);
    await page.keyboard.press("Tab");
    // Colours transition for 200 ms (UX motion), so wait for the final value.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const style = getComputedStyle(document.activeElement ?? document.body);
          return {
            style: style.outlineStyle,
            width: style.outlineWidth,
            offset: style.outlineOffset,
            color: style.outlineColor,
          };
        }),
      )
      .toEqual({ style: "solid", width: "3px", offset: "2px", color: "rgb(15, 118, 110)" });

    const radii = await page.evaluate(() =>
      ["[data-slot=card]", "[data-slot=input]", "[data-slot=button]", "[data-slot=alert]"].map(
        (selector) => {
          const style = getComputedStyle(document.querySelector(selector) ?? document.body);
          return { selector, radius: style.borderRadius, shadow: style.boxShadow };
        },
      ),
    );
    for (const entry of radii) expect(entry.radius, entry.selector).toBe("12px");
    expect(radii.find((entry) => entry.selector === "[data-slot=card]")?.shadow).toContain(
      "rgba(15, 23, 42, 0.08) 0px 4px 24px",
    );
  });

  test("AC-7: animations are off under prefers-reduced-motion and on otherwise", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const animation = () =>
      page
        .locator("[data-slot=skeleton]")
        .first()
        .evaluate((element) => getComputedStyle(element).animationName);
    expect(await animation()).not.toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animation).toBe("none");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`AC-5: rendered button text meets 4.5:1 in ${scheme}, destructive included`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(GALLERY);
      const canvas = parseColor(scheme === "dark" ? DARK_BG : LIGHT_BG);
      for (const name of ["Primary", "Secondary", "Ghost", "Delete"]) {
        const colours = await page
          .getByRole("button", { name, exact: true })
          .evaluate((element) => {
            const style = getComputedStyle(element);
            return { text: style.color, background: style.backgroundColor };
          });
        // A transparent button sits on the card surface; measure against the page background.
        const ratio = contrastRatio(
          parseColor(colours.text),
          parseColor(colours.background),
          canvas,
        );
        expect(ratio, `${name} in ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    });

    test(`AC-5: axe finds no serious or critical violation on the gallery in ${scheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(GALLERY);
      for (const viewport of [DESKTOP, PHONE]) {
        await page.setViewportSize(viewport);
        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations
          .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
          .map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`,
          );
        expect(serious, `${scheme} ${String(viewport.width)} px`).toEqual([]);
      }
    });
  }

  test("AC-8: the logo mark gradient resolves to --logo-a then --logo-b", async ({ page }) => {
    await page.goto(GALLERY);
    const stops = await page
      .locator("main header svg stop")
      .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).stopColor));
    expect(stops).toEqual(["rgb(13, 148, 136)", "rgb(15, 118, 110)"]);
  });
});

// Inverted toast (UX section 7 "Toast look" and "Toast focus ring"; QLT-01, QLT-02, QLT-11).
// Expected colours are the token values of UX section 7 in each theme.
const TOAST_THEMES = {
  light: {
    surface: "rgb(15, 23, 42)", // --text
    text: "rgb(246, 248, 251)", // --bg
    ring: "rgb(15, 118, 110)", // --brand-ink, on the page behind the toast
    pageBg: LIGHT_BG,
  },
  dark: {
    surface: "rgb(241, 245, 249)",
    text: "rgb(11, 18, 32)",
    ring: "rgb(45, 212, 191)",
    pageBg: DARK_BG,
  },
} as const;

/** Opens the gallery toast with the keyboard, so later focus() calls count as keyboard focus. */
async function showToastByKeyboard(page: Page) {
  await page.goto(GALLERY);
  await page.getByRole("button", { name: "Show a toast" }).focus();
  await page.keyboard.press("Enter");
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toContainText("Entry added to Breakfast");
  await expect(toast.getByRole("button", { name: "Undo" })).toBeVisible();
  return toast;
}

function ringOf(element: ReturnType<Page["locator"]>) {
  return element.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      style: style.outlineStyle,
      width: style.outlineWidth,
      offset: style.outlineOffset,
      color: style.outlineColor,
      boxShadow: style.boxShadow,
    };
  });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`toast: ${scheme}`, () => {
    test.use({ colorScheme: scheme });
    const expected = TOAST_THEMES[scheme];

    test(`AC-3 QLT-02: the toast uses the inverted tokens, 12 px radius and Inter in ${scheme}`, async ({
      page,
    }) => {
      const toast = await showToastByKeyboard(page);
      await expect
        .poll(() =>
          toast.evaluate((node) => {
            const style = getComputedStyle(node);
            return {
              background: style.backgroundColor,
              color: style.color,
              border: style.borderTopColor,
              radius: style.borderRadius,
              size: style.fontSize,
              family: /Inter/.test(style.fontFamily),
              shadow: style.boxShadow.includes("0px 4px 24px"),
            };
          }),
        )
        .toEqual({
          background: expected.surface,
          color: expected.text,
          border: expected.surface,
          radius: "12px",
          size: "14px",
          family: true,
          shadow: true,
        });
      const ratio = contrastRatio(
        parseColor(expected.text),
        parseColor(expected.surface),
        parseColor(expected.pageBg),
      );
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    test(`AC-3 QLT-02: Undo looks like a ghost button with --bg text, underlined, in ${scheme}`, async ({
      page,
    }) => {
      const toast = await showToastByKeyboard(page);
      const action = toast.getByRole("button", { name: "Undo" });
      const look = () =>
        action.evaluate((node) => {
          const style = getComputedStyle(node);
          return {
            color: style.color,
            background: style.backgroundColor,
            radius: style.borderRadius,
            weight: style.fontWeight,
            size: style.fontSize,
            underline: style.textDecorationLine,
            height: style.height,
            border: style.borderTopWidth,
          };
        });
      await expect.poll(look).toEqual({
        color: expected.text,
        background: "rgba(0, 0, 0, 0)",
        radius: "12px",
        weight: "600",
        size: "14px",
        underline: "underline",
        height: "40px",
        border: "0px",
      });
      // Hover adds a 16 % tint of --bg, and keeps the underline.
      await action.hover();
      await expect
        .poll(() => action.evaluate((node) => getComputedStyle(node).backgroundColor))
        .not.toBe("rgba(0, 0, 0, 0)");
      expect((await look()).underline).toBe("underline");
    });

    test(`AC-7 QLT-01: the toast, Undo and the close button show a 3 px ring with 2 px offset in ${scheme}`, async ({
      page,
    }) => {
      const toast = await showToastByKeyboard(page);
      const targets = [
        { name: "the toast", element: toast, color: expected.ring },
        {
          name: "Undo",
          element: toast.getByRole("button", { name: "Undo" }),
          color: expected.text,
        },
        {
          name: "the close button",
          element: toast.locator("[data-close-button]"),
          color: expected.text,
        },
      ];
      for (const target of targets) {
        await target.element.focus();
        await expect(target.element, target.name).toBeFocused();
        // Outline colours transition for 200 ms (UX motion): wait for the final value.
        await expect
          .poll(
            async () => {
              const ring = await ringOf(target.element);
              return { ...ring, boxShadow: undefined };
            },
            { message: target.name },
          )
          .toEqual({
            style: "solid",
            width: "3px",
            offset: "2px",
            color: target.color,
            boxShadow: undefined,
          });
        // Sonner's own focus ring (a 2 px black or grey box shadow) no longer renders.
        const { boxShadow } = await ringOf(target.element);
        expect(boxShadow, target.name).not.toMatch(/0px 0px 0px 2px/);
        if (target.name !== "the toast") expect(boxShadow, target.name).toBe("none");
        // Rendered ring against what lies behind it: the page for the toast, the toast surface for
        // the buttons (UX section 7: 3:1 minimum, WCAG 1.4.11).
        const behind = target.name === "the toast" ? expected.pageBg : expected.surface;
        expect(
          contrastRatio(parseColor(target.color), parseColor(behind), parseColor(expected.pageBg)),
          target.name,
        ).toBeGreaterThanOrEqual(3);
      }
    });
  });
}
