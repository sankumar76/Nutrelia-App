import { expect, test } from "@playwright/test";
import { GUEST, measure, openScreen, problemOf, qaScreen } from "./support/nut-16-qa";

// QA exploratory charters turned into repeatable checks (docs/07-qa/NUT-16-test-cases.md EXP-1,
// EXP-2): the guest screens without JavaScript, in forced-colours mode, and at 320 px with the
// browser's minimum font size raised. They are not part of an AC; they probe what the matrix and
// axe cannot see.

test.describe("EXP-2 JavaScript off: Register and Log in still render their labelled form", () => {
  test.use({ storageState: GUEST, javaScriptEnabled: false });

  for (const [path, labels] of [
    ["/register", ["User ID", "Email", "Date of birth", "Password"]],
    ["/login", ["User ID or email", "Password"]],
  ] as const) {
    test(`${path}: the server-rendered page has an h1, every field with its label and a submit button, and does not overflow`, async ({
      page,
    }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      for (const label of labels) {
        await expect(page.getByLabel(label, { exact: true }), label).toHaveCount(1);
      }
      await expect(page.locator('form button[type="submit"]')).toHaveCount(1);
      await page.setViewportSize({ width: 360, height: 740 });
      expect(problemOf(await measure(page))).toBeUndefined();
    });
  }
});

test.describe("EXP-2 forced colours (Windows high contrast): focus stays visible on the forms", () => {
  test.use({ storageState: GUEST, colorScheme: "dark" });

  for (const path of ["/register", "/login"]) {
    test(`${path}: with forcedColors active every field shows a solid outline of 2 px or more when focused`, async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await openScreen(page, qaScreen(path), 1440);
      const missing: string[] = [];
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press("Tab");
        const ring = await page.evaluate(() => {
          const el = document.activeElement;
          if (el === null || el === document.body) return undefined;
          const s = getComputedStyle(el);
          return {
            label:
              el.getAttribute("aria-label") ??
              ("labels" in el
                ? (el as HTMLInputElement).labels?.[0]?.textContent.trim()
                : undefined) ??
              (el.textContent || el.tagName).trim().slice(0, 30),
            type: el.getAttribute("type") ?? "",
            color: s.outlineColor,
            forced: matchMedia("(forced-colors: active)").matches,
            style: s.outlineStyle,
            width: parseFloat(s.outlineWidth),
          };
        });
        if (ring === undefined) break;
        // OBS-3 (test report): in Chromium forced-colours mode the native date input computes
        // `outline-style: none` on the outer element; the browser highlights the focused segment
        // instead. Not judged here (needs the H-05 check on a real Windows high-contrast theme).
        if (ring.type === "date") continue;
        if (ring.style !== "solid" || ring.width < 2)
          missing.push(
            `${ring.label} (type ${ring.type}, forced ${String(ring.forced)}): ${ring.style} ${String(ring.width)} ${ring.color}`,
          );
      }
      expect(missing, missing.join("\n")).toEqual([]);
    });
  }
});

test.describe("EXP-2 the user raised the browser's minimum text size: nothing overflows at 320 px", () => {
  test.use({ storageState: GUEST });
  for (const path of ["/register", "/login"]) {
    test(`${path}: root font 24 px at 320 px wide`, async ({ page }) => {
      await openScreen(page, qaScreen(path), 320);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "24px";
      });
      const m = await measure(page);
      expect(problemOf(m), JSON.stringify(m)).toBeUndefined();
    });
  }
});
