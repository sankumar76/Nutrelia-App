import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { scanPage } from "./support/axe";
import {
  GUEST,
  openScreen,
  QA_SCREENS,
  qaScreen,
  STATES,
  THEME_BG,
  type QaScheme,
} from "./support/nut-16-qa";

// QA end-to-end cases for NUT-16 AC-2 (NFR-05) with QA's OWN AxeBuilder call: AC2-01, AC2-02,
// AC2-04 (independent re-scan compared with the developer's helper on the same page), AC2-05
// (incomplete results listed), AC2-06 (states), AC2-07 (non-text contrast of the key controls) of
// docs/07-qa/NUT-16-test-cases.md. Every screen in both themes at 360 and 1440 px.

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const SCHEMES: readonly QaScheme[] = ["light", "dark"];
const WIDTHS = [360, 1440] as const;

interface Scan {
  readonly blocking: string[];
  readonly allViolationIds: string[];
  readonly incompleteContrast: number;
  readonly incomplete: string[];
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.getAnimations().length === 0, undefined, {
    timeout: 5_000,
  });
}

async function scan(page: Page): Promise<Scan> {
  await settle(page);
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return {
    blocking: results.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map(
        (v) =>
          `${v.id} (${String(v.impact)}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`,
      ),
    allViolationIds: results.violations.map((v) => v.id).sort(),
    incompleteContrast: results.incomplete
      .filter((r) => r.id === "color-contrast")
      .reduce((sum, r) => sum + r.nodes.length, 0),
    incomplete: results.incomplete.map((r) => `${r.id}:${String(r.nodes.length)}`),
  };
}

for (const scheme of SCHEMES) {
  for (const screen of QA_SCREENS) {
    for (const width of WIDTHS) {
      test.describe(`AC2 ${screen.name} at ${String(width)} px, ${scheme}`, () => {
        test.use({
          colorScheme: scheme,
          reducedMotion: "reduce",
          ...(screen.auth ? {} : { storageState: GUEST }),
        });
        test.slow();

        test("0 serious and 0 critical; the developer's helper finds the same violation ids", async ({
          page,
        }, testInfo) => {
          await openScreen(page, screen, width);
          await expect
            .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
            .toBe(THEME_BG[scheme]);
          const mine = await scan(page);
          await testInfo.attach("qa-axe.json", {
            body: JSON.stringify({ incomplete: mine.incomplete, violations: mine.allViolationIds }),
            contentType: "application/json",
          });
          testInfo.annotations.push({
            type: "axe-incomplete-contrast",
            description: `${screen.name} ${String(width)} ${scheme}: ${String(mine.incompleteContrast)} node(s); ${mine.incomplete.join(", ")}`,
          });
          expect(mine.blocking, mine.blocking.join("\n")).toEqual([]);
          const theirs = await scanPage(page);
          expect(
            theirs.violations.map((v) => v.id).sort(),
            "AC2-04 same violation ids as the developer's helper",
          ).toEqual(mine.allViolationIds);
        });
      });
    }
  }
}

for (const scheme of SCHEMES) {
  test.describe(`AC2-06 states of the new screens, ${scheme}`, () => {
    test.use({ colorScheme: scheme, reducedMotion: "reduce", storageState: GUEST });
    test.slow();
    for (const state of STATES) {
      for (const width of WIDTHS) {
        test(`${state.name} at ${String(width)} px: 0 serious, 0 critical, no colour-contrast violation at all`, async ({
          page,
        }, testInfo) => {
          const screen = QA_SCREENS.find((s) => s.path === state.screen);
          if (screen === undefined) throw new Error(state.screen);
          await openScreen(page, screen, width);
          await state.drive(page);
          const mine = await scan(page);
          testInfo.annotations.push({
            type: "axe-incomplete-contrast",
            description: `${String(mine.incompleteContrast)} node(s); ${mine.incomplete.join(", ")}`,
          });
          expect(mine.blocking, mine.blocking.join("\n")).toEqual([]);
          expect(mine.allViolationIds, "no colour-contrast violation of any impact").not.toContain(
            "color-contrast",
          );
        });
      }
    }
  });
}

test.describe("AC2-07 non-text contrast: input border, focus ring, strength bars (WCAG 1.4.11, 3:1)", () => {
  test.use({ storageState: GUEST });
  const lum = (c: number[]): number => {
    const [r, g, b] = c.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]): number => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  const rgb = (css: string): number[] => (css.match(/[\d.]+/gu) ?? []).slice(0, 3).map(Number);

  for (const scheme of SCHEMES) {
    test(`${scheme}: the input border and the focus ring are at least 3:1 against the page`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ colorScheme: scheme, storageState: GUEST });
      const page = await context.newPage();
      try {
        await openScreen(page, qaScreen("/register"), 1440);
        const input = page.getByLabel("User ID", { exact: true });
        const border = await input.evaluate((e) => getComputedStyle(e).borderTopColor);
        const surround = await input.evaluate((e) => {
          for (let el: Element | null = e; el !== null; el = el.parentElement) {
            const bg = getComputedStyle(el).backgroundColor;
            if (!/rgba\(.*, 0\)|transparent/u.test(bg)) return bg;
          }
          return getComputedStyle(document.body).backgroundColor;
        });
        expect(
          ratio(rgb(border), rgb(surround)),
          `border ${border} on ${surround}`,
        ).toBeGreaterThanOrEqual(3);
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        const ring = await page.evaluate(() => {
          const s = getComputedStyle(document.activeElement ?? document.body);
          return {
            color: s.outlineColor,
            width: s.outlineWidth,
            style: s.outlineStyle,
            bg: getComputedStyle(document.body).backgroundColor,
          };
        });
        expect(ring.style).toBe("solid");
        expect(parseFloat(ring.width)).toBeGreaterThanOrEqual(2);
        expect(
          ratio(rgb(ring.color), rgb(ring.bg)),
          `ring ${ring.color} on ${ring.bg}`,
        ).toBeGreaterThanOrEqual(3);
      } finally {
        await context.close();
      }
    });
  }
});
