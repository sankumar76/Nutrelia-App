import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator } from "@playwright/test";
import { contrast, over, parseColour, WHITE, type Rgba } from "../tests/acceptance/nut-14/colour";
import {
  colourDiff,
  openTooltipByFocus,
  appendProbe,
  waitForHydration,
  computed,
  DESKTOP,
  GALLERY,
  NOT_FOUND,
  PHONE,
  THEMES,
  token,
} from "../tests/acceptance/nut-14/browser";

// NUT-14 QA, AC-5 rendered contrast (NFR-05: a failing rendered state is a defect in this story),
// axe scans, and the Logo's size, colour and visual evidence (AC-8). Test cases AC5-04, X-05,
// AC8-06, AC8-07, EXP-3 evidence.

interface Sample {
  readonly label: string;
  readonly foreground: string;
  /** Background colours from the element up to <html>. */
  readonly layers: readonly string[];
  readonly faded: boolean;
}

/** Collects, in the page, the colour data of every text-bearing element (or filled field). */
function collect(scope: Locator): Promise<Sample[]> {
  return scope.evaluateAll((roots) => {
    const samples: {
      label: string;
      foreground: string;
      layers: string[];
      faded: boolean;
    }[] = [];
    const seen = new Set<Element>();
    for (const start of roots) {
      for (const element of [start, ...start.querySelectorAll("*")]) {
        if (seen.has(element)) continue;
        seen.add(element);
        const ownText = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
        );
        const filledField = element instanceof HTMLInputElement && element.value !== "";
        if (!ownText && !filledField) continue;
        const layers: string[] = [];
        let faded = false;
        for (let node: Element | null = element; node !== null; node = node.parentElement) {
          const css = getComputedStyle(node);
          if (Number.parseFloat(css.opacity) < 1) faded = true;
          layers.push(css.backgroundColor);
        }
        const label = `${element.tagName.toLowerCase()}${element.id === "" ? "" : `#${element.id}`} "${element.textContent.trim().slice(0, 28)}"`;
        samples.push({ label, foreground: getComputedStyle(element).color, layers, faded });
      }
    }
    return samples;
  });
}

function effectiveBackground(layers: readonly string[]): Rgba {
  // Paint from the outermost layer inwards over the white canvas.
  return [...layers]
    .reverse()
    .reduce<Rgba>((below, layer) => over(parseColour(layer), below), WHITE);
}

function ratio(sample: Sample): number {
  const background = effectiveBackground(sample.layers);
  return contrast(parseColour(sample.foreground), background, background);
}

function failing(samples: readonly Sample[], minimum = 4.5): string[] {
  return samples
    .filter((sample) => !sample.faded)
    .filter((sample) => ratio(sample) < minimum)
    .map((sample) => `${sample.label}: ${ratio(sample).toFixed(2)}`);
}

for (const scheme of THEMES) {
  test.describe(`rendered contrast, ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: DESKTOP });

    test(`AC5-04 every text element of the gallery meets 4.5:1 against its effective background (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const samples = await collect(page.locator("main"));
      expect(samples.length, "the scan found the text").toBeGreaterThan(30);
      expect(failing(samples)).toEqual([]);
    });

    test(`AC5-04 sanity: the measuring code can fail (it flags a deliberately weak colour) (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      await waitForHydration(page);
      await appendProbe(page, {
        tag: "p",
        id: "qa-weak",
        text: "weak",
        styles: { color: "rgb(200, 200, 200)", "background-color": "rgb(255, 255, 255)" },
      });
      const flagged = failing(await collect(page.locator("main")));
      expect(flagged.some((entry) => entry.includes('"weak"'))).toBe(true);
    });

    test(`AC5-04 each Button variant keeps 4.5:1 on hover, the destructive pair included (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const problems: string[] = [];
      for (const name of ["Primary", "Secondary", "Ghost", "Delete"]) {
        const button = page.getByRole("button", { name, exact: true });
        await button.hover();
        await page.waitForTimeout(350);
        const [sample] = await collect(button);
        if (sample === undefined) throw new Error(`no text sample for ${name}`);
        if (ratio(sample) < 4.5) problems.push(`${name} hover: ${ratio(sample).toFixed(2)}`);
      }
      await page.mouse.move(2, 2);
      expect(problems).toEqual([]);
    });

    test(`AC5-04 the destructive Button text is --on-error on --error, never white in dark (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const button = page.getByRole("button", { name: "Delete", exact: true });
      await expect
        .poll(async () =>
          colourDiff(
            (await computed(button, ["background-color"]))["background-color"] ?? "",
            token(scheme, "--error"),
          ),
        )
        .toBe("");
      expect(
        colourDiff((await computed(button, ["color"]))["color"] ?? "", token(scheme, "--on-error")),
      ).toBe("");
      const [sample] = await collect(button);
      expect(sample === undefined ? 0 : ratio(sample)).toBeGreaterThanOrEqual(4.5);
    });

    test(`AC5-04 the Tooltip content meets 4.5:1 (${scheme})`, async ({ page }) => {
      await page.goto(GALLERY);
      await waitForHydration(page);
      const trigger = page.getByRole("button", { name: "What is a tooltip?" });
      const content = page.locator("[data-slot=tooltip-content]");
      // Radix closes the tooltip on any scroll, and a late scroll after `focus()` was seen on CI
      // (Linux): the content was gone when the samples were taken. Reopen until a fully opaque
      // (fade-in finished) copy of the content is measured, so the check is never vacuous.
      let samples: Sample[] = [];
      await expect
        .poll(
          async () => {
            await openTooltipByFocus(trigger, page.getByRole("tooltip"));
            await content.waitFor({ state: "visible" });
            await page.waitForTimeout(350);
            samples = (await collect(content)).filter((sample) => !sample.faded);
            return samples.length;
          },
          { message: "an opaque tooltip text sample", timeout: 20_000 },
        )
        .toBeGreaterThan(0);
      expect(failing(samples)).toEqual([]);
    });

    test(`AC5-04 Checkbox graphics keep 3:1 against the Card: unchecked border, checked fill (${scheme})`, async ({
      page,
    }) => {
      await page.goto(GALLERY);
      const surround = async (locator: Locator): Promise<Rgba> =>
        effectiveBackground(
          await locator.evaluate((element) => {
            const layers: string[] = [];
            for (let node = element.parentElement; node !== null; node = node.parentElement)
              layers.push(getComputedStyle(node).backgroundColor);
            return layers;
          }),
        );
      for (const [id, property] of [
        ["#gallery-unchecked", "border-top-color"],
        ["#gallery-checked", "background-color"],
      ] as const) {
        const locator = page.locator(id);
        const colour = parseColour((await computed(locator, [property]))[property] ?? "");
        const around = await surround(locator);
        expect(contrast(colour, around, around), `${id} ${property}`).toBeGreaterThanOrEqual(3);
      }
    });

    test(`AC5-04 axe: no serious or critical violation, and none at all for colour contrast, on every page and state (${scheme})`, async ({
      page,
    }, testInfo) => {
      test.slow();
      const scan = async (label: string): Promise<void> => {
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const blocking = results.violations
          .filter(
            (violation) =>
              violation.impact === "serious" ||
              violation.impact === "critical" ||
              violation.id === "color-contrast",
          )
          .map(
            (violation) =>
              `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`,
          );
        const review = results.incomplete
          .filter((entry) => entry.id === "color-contrast")
          .flatMap((entry) => entry.nodes).length;
        if (review > 0)
          testInfo.annotations.push({
            type: "axe-incomplete",
            description: `${label}: ${String(review)} colour-contrast node(s) need manual review`,
          });
        expect(blocking, label).toEqual([]);
      };
      for (const path of ["/", NOT_FOUND]) {
        await page.goto(path);
        await scan(`${path} ${scheme}`);
      }
      for (const viewport of [DESKTOP, PHONE]) {
        await page.setViewportSize(viewport);
        await page.goto(GALLERY);
        await scan(`gallery ${scheme} ${String(viewport.width)} px`);
      }
      await page.setViewportSize(DESKTOP);
      await page.getByRole("button", { name: "Show a toast" }).click();
      await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
      await openTooltipByFocus(
        page.getByRole("button", { name: "What is a tooltip?" }),
        page.getByRole("tooltip"),
      );
      await expect(page.getByRole("tooltip")).toBeVisible();
      await page.waitForTimeout(600);
      await scan(`gallery with toast and tooltip open, ${scheme}`);
    });
  });
}

test.describe("Logo in the browser (AC-8)", () => {
  for (const scheme of THEMES) {
    test(`AC8-06 the mark is 3:1 against the glyph, the name is 18 px bold in --text on one line, nothing overflows at 320 px (${scheme})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(GALLERY);
      const logo = page.locator("main header span.inline-flex").first();
      const css = await computed(logo, ["font-size", "font-weight", "color"]);
      expect(css["font-size"]).toBe("18px");
      expect(["600", "700"]).toContain(css["font-weight"]);
      expect(colourDiff(css["color"] ?? "", token(scheme, "--text"))).toBe("");
      const box = await logo.boundingBox();
      expect(box?.height, "single line").toBeLessThanOrEqual(34);
      const metrics = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(metrics.scroll).toBeLessThanOrEqual(metrics.client);
      const stops = await page
        .locator("main header svg stop")
        .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).stopColor));
      const glyph = await page
        .locator("main header svg")
        .last()
        .evaluate((element) => getComputedStyle(element).color);
      const ink = parseColour(glyph);
      for (const stop of stops)
        expect(contrast(ink, parseColour(stop), parseColour(stop))).toBeGreaterThanOrEqual(3);
    });
  }

  for (const scheme of THEMES) {
    for (const viewport of [PHONE, { width: 1440, height: 900 }]) {
      test(`AC8-07 / EXP-3 evidence: gallery header and first screen, ${scheme} at ${String(viewport.width)} px`, async ({
        page,
      }, testInfo) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize(viewport);
        await page.goto(GALLERY);
        await testInfo.attach(`logo-${scheme}-${String(viewport.width)}`, {
          body: await page.locator("main header").screenshot(),
          contentType: "image/png",
        });
        await testInfo.attach(`gallery-${scheme}-${String(viewport.width)}`, {
          body: await page.screenshot(),
          contentType: "image/png",
        });
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      });
    }
  }
});
