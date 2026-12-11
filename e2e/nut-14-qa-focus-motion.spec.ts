import { expect, test, type Page } from "@playwright/test";
import { contrast, parseColour } from "../tests/acceptance/nut-14/colour";
import {
  activeDescription,
  appendProbe,
  waitForHydration,
  computed,
  DESKTOP,
  GALLERY,
  NOT_FOUND,
  PHONE,
  ringDiff,
  ringIsClipped,
  openTooltipByFocus,
  ringOf,
  THEMES,
  token,
} from "../tests/acceptance/nut-14/browser";

// NUT-14 QA, AC-7: a 3 px --brand-ink outline with 2 px offset on every focusable component,
// keyboard versus mouse, disabled controls, reduced motion, reflow and forced colours.
// Test cases AC7-01, AC7-02, AC7-03, AC7-05, AC7-06, AC7-07, AC7-08, AC7-09 (toast rings are in
// nut-14-qa-toast.spec.ts).

interface Stop {
  readonly key: string;
  readonly id: string;
  readonly text: string;
  readonly slot: string;
}

const REQUIRED_TEXT = [
  "Primary",
  "Secondary",
  "Ghost",
  "Delete",
  "Show a toast",
  "What is a tooltip?",
  "Save",
];
const REQUIRED_IDS = ["gallery-default", "gallery-invalid", "gallery-unchecked", "gallery-checked"];
const DISABLED_IDS = ["gallery-disabled", "gallery-disabled-checkbox"];
const MAX_STOPS = 40;

async function describeFocus(page: Page): Promise<Stop | null> {
  return page.evaluate(() => {
    const element = document.activeElement;
    if (element === null || element === document.body || element === document.documentElement)
      return null;
    const text = (element.getAttribute("aria-label") ?? element.textContent).trim();
    return {
      key: `${element.tagName}#${element.id}|${text}|${element.getAttribute("data-slot") ?? ""}`,
      id: element.id,
      text,
      slot: element.getAttribute("data-slot") ?? "",
    };
  });
}

/** Presses Tab through the page from the start and returns the stops until focus wraps or leaves. */
async function tabThrough(page: Page, onStop: (stop: Stop) => Promise<void>): Promise<Stop[]> {
  const stops: Stop[] = [];
  for (let press = 0; press < MAX_STOPS; press += 1) {
    await page.keyboard.press("Tab");
    const stop = await describeFocus(page);
    if (stop === null || stops.some((seen) => seen.key === stop.key)) break;
    stops.push(stop);
    await onStop(stop);
  }
  return stops;
}

for (const scheme of THEMES) {
  test.describe(`focus ring in ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: DESKTOP });

    test(`AC7-01 every stop of the Tab order shows the 3 px solid --brand-ink ring, offset 2 px, no box-shadow (${scheme})`, async ({
      page,
    }) => {
      // Walks every Tab stop of the gallery and reads the ring at each: about 30 s on a quiet machine.
      test.slow();
      await page.goto(GALLERY);
      const wrong: string[] = [];
      const clipped: string[] = [];
      const stops = await tabThrough(page, async (stop) => {
        const focused = page.locator(":focus");
        await expect
          .poll(async () => ringDiff(await ringOf(focused), token(scheme, "--brand-ink")), {
            message: `ring on ${stop.key}`,
            timeout: 3000,
          })
          .toBe("")
          .catch(async () => {
            wrong.push(
              `${stop.key}: ${ringDiff(await ringOf(focused), token(scheme, "--brand-ink"))}`,
            );
          });
        if (await ringIsClipped(focused)) clipped.push(stop.key);
      });
      expect(wrong).toEqual([]);
      expect(clipped, "ring cut off by an overflow ancestor").toEqual([]);

      // Every component the story lists is reachable: four button variants, input, checkbox, tooltip trigger.
      for (const text of REQUIRED_TEXT)
        expect(
          stops.map((stop) => stop.text),
          text,
        ).toContain(text);
      for (const id of REQUIRED_IDS)
        expect(
          stops.map((stop) => stop.id),
          id,
        ).toContain(id);
      // AC7-07: disabled controls never take focus.
      for (const id of DISABLED_IDS)
        expect(
          stops.map((stop) => stop.id),
          id,
        ).not.toContain(id);
      expect(stops.filter((stop) => /\(disabled\)$/.test(stop.text))).toEqual([]);
    });

    test(`AC7-07 Tab order has no trap: it leaves the page or returns to the first stop (${scheme})`, async ({
      page,
    }) => {
      test.slow();
      await page.goto(GALLERY);
      const stops = await tabThrough(page, async () => {});
      expect(stops.length).toBeGreaterThan(10);
      expect(stops.length).toBeLessThan(MAX_STOPS);
      // The walk ended because focus wrapped to a seen stop or left the page (body), not because of the cap.
    });

    test(`AC7-01 a link gets the same ring (no link exists in the gallery, so one is added to the DOM) (${scheme})`, async ({
      page,
      browserName,
    }) => {
      await page.goto(NOT_FOUND);
      await appendProbe(page, {
        tag: "a",
        id: "qa-link",
        text: "QA link",
        attributes: { href: "/" },
      });
      const link = page.getByRole("link", { name: "QA link" });
      if (browserName === "webkit") {
        // Safari and WebKit do not put links in the Tab order unless a system setting is on; after a
        // key press, programmatic focus matches :focus-visible there, which is what the ring needs.
        await page.keyboard.press("Shift");
        await link.focus();
      } else {
        // The skip link and the page's own links (NUT-15) come first in the Tab order; the probe is
        // appended last. Tab until it has focus.
        for (let press = 0; press < 8; press += 1) {
          await page.keyboard.press("Tab");
          if (await link.evaluate((element) => element === document.activeElement)) break;
        }
      }
      await expect(link).toBeFocused();
      await expect
        .poll(async () => ringDiff(await ringOf(link), token(scheme, "--brand-ink")))
        .toBe("");
      // Links use --brand-ink and 600 weight (UX section 7).
      const css = await computed(link, ["color", "font-weight"]);
      expect(parseColour(css["color"] ?? "")).toMatchObject({ a: 1 });
      expect(css["font-weight"]).toBe("600");
    });

    test(`AC7-04 the ring colour has 3:1 against the page background it is drawn on (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      await expect
        .poll(async () => ringDiff(await ringOf(focused), token(scheme, "--brand-ink")))
        .toBe("");
      const ring = parseColour((await ringOf(focused)).color);
      const background = parseColour(
        (await computed(page.locator("body"), ["background-color"]))["background-color"] ?? "",
      );
      expect(contrast(ring, background, background)).toBeGreaterThanOrEqual(3);
    });
  });
}

test.describe("keyboard versus mouse and disabled controls", () => {
  test.use({ colorScheme: "light", viewport: DESKTOP });

  test("AC7-03 a mouse click on a Button leaves no ring; a click in an Input shows it", async ({
    page,
    browserName,
  }) => {
    await page.goto(GALLERY);
    const button = page.getByRole("button", { name: "Primary", exact: true });
    await button.click();
    // Safari and WebKit do not focus a button on a mouse click; the rest of the check holds anyway.
    if (browserName !== "webkit") await expect(button).toBeFocused();
    expect(await button.evaluate((element) => element.matches(":focus-visible"))).toBe(false);
    expect((await ringOf(button)).style).toBe("none");

    const input = page.getByLabel("Food name");
    await input.click();
    expect(await input.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
    await expect
      .poll(async () => ringDiff(await ringOf(input), token("light", "--brand-ink")))
      .toBe("");
  });

  test("AC7-02 the ring is an outline: no focus ring colour sits in the box-shadow of the Card, Input or Button", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await page.getByLabel("Food name").focus();
    for (const selector of ["[data-slot=input]", "[data-slot=button]", "[data-slot=card]"]) {
      const shadow =
        (await computed(page.locator(selector).first(), ["box-shadow"]))["box-shadow"] ?? "";
      expect(shadow, selector).not.toContain("15, 118, 110");
    }
  });

  test("AC7-07 disabled controls are disabled, 50% opaque, ignore the pointer and cannot take focus", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const buttons = ["Primary", "Secondary", "Ghost", "Delete"].map((name) =>
      page.getByRole("button", { name: `${name} (disabled)` }),
    );
    for (const button of buttons) {
      await expect(button).toBeDisabled();
      const css = await computed(button, ["opacity", "pointer-events"]);
      expect(css["opacity"]).toBe("0.5");
      expect(css["pointer-events"]).toBe("none");
      await button.focus({ timeout: 1000 }).catch(() => undefined);
      expect(await activeDescription(page)).not.toContain("disabled");
    }
    const input = page.getByLabel("Source");
    await expect(input).toBeDisabled();
    expect((await computed(input, ["opacity"]))["opacity"]).toBe("0.5");
    await expect(page.getByRole("checkbox", { name: "Share with friends" })).toBeDisabled();
  });
});

test.describe("reduced motion", () => {
  test.use({ colorScheme: "light", viewport: DESKTOP });

  async function motion(page: Page): Promise<Record<string, string>> {
    const skeleton =
      (await computed(page.locator("[data-slot=skeleton]").first(), ["animation-name"]))[
        "animation-name"
      ] ?? "";
    const button =
      (
        await computed(page.getByRole("button", { name: "Primary", exact: true }), [
          "transition-duration",
        ])
      )["transition-duration"] ?? "";
    const input =
      (await computed(page.getByLabel("Food name"), ["transition-duration"]))[
        "transition-duration"
      ] ?? "";
    const scroll =
      (await computed(page.locator("html"), ["scroll-behavior"]))["scroll-behavior"] ?? "";
    return { skeleton, button, input, scroll };
  }

  test("AC7-05 / AC7-06 animations and transitions stop under reduce, start again without it, live, no reload", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(GALLERY);
    // Sensitivity: with no preference the shimmer runs and the button transitions.
    expect((await motion(page))["skeleton"]).not.toBe("none");
    expect((await motion(page))["button"]).not.toBe("0s");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect
      .poll(() => motion(page))
      .toMatchObject({
        skeleton: "none",
        button: "0s",
        input: "0s",
      });
    expect((await motion(page))["scroll"]).toBe("auto");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(async () => (await motion(page))["skeleton"]).not.toBe("none");
  });

  test("AC7-05 under reduce the tooltip opens without an animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(GALLERY);
    await waitForHydration(page);
    const tip = page.getByRole("tooltip");
    await openTooltipByFocus(page.getByRole("button", { name: "What is a tooltip?" }), tip);
    await expect(tip).toHaveText("A short hint on hover or keyboard focus.");
    const css = await computed(page.locator("[data-slot=tooltip-content]").first(), [
      "animation-name",
    ]);
    expect(css["animation-name"]).toBe("none");
  });
});

test.describe("reflow and zoom", () => {
  for (const scheme of THEMES) {
    for (const path of [GALLERY, "/", NOT_FOUND]) {
      for (const width of [320, 360, 767, 768, 1023, 1024, 1440]) {
        test(`X-04 ${path} has no page-level horizontal scroll at ${String(width)} px in ${scheme}`, async ({
          page,
        }) => {
          await page.emulateMedia({ colorScheme: scheme });
          await page.setViewportSize({ width, height: 800 });
          await page.goto(path);
          const metrics = await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            client: document.documentElement.clientWidth,
          }));
          expect(metrics.scroll).toBeLessThanOrEqual(metrics.client);
        });
      }
    }
  }

  test("AC7-08 at 200% zoom (640 px wide, device scale 2) controls are not clipped and the ring is not cut off", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 640, height: 450 },
      deviceScaleFactor: 2,
      colorScheme: "light",
    });
    const page = await context.newPage();
    await page.goto(GALLERY);
    const metrics = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(metrics.scroll).toBeLessThanOrEqual(metrics.client);
    await page.keyboard.press("Tab");
    expect(await ringIsClipped(page.locator(":focus"))).toBe(false);
    await context.close();
  });

  test("AC7-08 at 320 px every control stays inside the viewport", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(GALLERY);
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main input")]
        .filter(
          (element) =>
            element.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5,
        )
        .map(
          (element) =>
            `${element.tagName} ${element.id} ${element.textContent.trim().slice(0, 20)}`,
        ),
    );
    expect(outside).toEqual([]);
  });

  test("WCAG 1.4.12 text spacing: widened spacing does not clip Button, Input or Alert text", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto(GALLERY);
    // Applied through the CSSOM (element.style): the nonce-only CSP blocks a style element.
    await page.evaluate(() => {
      for (const element of document.querySelectorAll<HTMLElement>("main *")) {
        element.style.setProperty("line-height", "1.5", "important");
        element.style.setProperty("letter-spacing", "0.12em", "important");
        element.style.setProperty("word-spacing", "0.16em", "important");
      }
    });
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, main input, main [role=alert]")]
        // Only elements that hold text can clip text (a checkbox button has none).
        .filter(
          (element) =>
            element.textContent.trim() !== "" ||
            (element instanceof HTMLInputElement && element.value !== ""),
        )
        .filter(
          (element) =>
            element.scrollHeight > element.clientHeight + 1 ||
            element.scrollWidth > element.clientWidth + 1,
        )
        .map(
          (element) =>
            `${element.tagName} ${element.id} ${element.textContent.trim().slice(0, 20)}`,
        ),
    );
    expect(clipped).toEqual([]);
    const metrics = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(metrics).toBeLessThanOrEqual(0);
  });
});

test.describe("forced colours (Chromium)", () => {
  test.use({ colorScheme: "light", viewport: DESKTOP });

  test("AC7-09 Button, Input and Checkbox keep a border and the focus outline survives", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "forcedColors emulation is Chromium only");
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto(GALLERY);
    for (const [name, locator] of [
      ["outline button", page.getByRole("button", { name: "Secondary", exact: true })],
      ["primary button", page.getByRole("button", { name: "Primary", exact: true })],
      ["input", page.getByLabel("Food name")],
      ["checkbox", page.getByRole("checkbox", { name: "Show calories first" })],
    ] as const) {
      const css = await computed(locator, ["border-top-style", "border-top-width"]);
      expect(css["border-top-style"], name).not.toBe("none");
      expect(css["border-top-width"], name).not.toBe("0px");
    }
    await page.keyboard.press("Tab");
    const ring = await ringOf(page.locator(":focus"));
    expect(ring.style).toBe("solid");
    expect(ring.width).toBe("3px");
    expect(parseColour(ring.color).a).toBeGreaterThan(0);
  });
});
