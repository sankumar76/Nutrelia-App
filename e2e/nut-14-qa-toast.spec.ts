import { expect, test, type Page } from "@playwright/test";
import { contrast, over, parseColour } from "../tests/acceptance/nut-14/colour";
import {
  colourDiff,
  computed,
  DESKTOP,
  GALLERY,
  PHONE,
  ringDiff,
  ringIsClipped,
  ringOf,
  THEMES,
  token,
  watchPage,
} from "../tests/acceptance/nut-14/browser";

// NUT-14 QA, toast (Sonner) against UX spec 0.7.2 "Toast look" and "Toast focus ring" (QLT-01,
// QLT-02, QLT-11) and the behaviour rules (5 s, pause on hover and focus, polite live region).
// Test cases AC3-14, AC5-04 (toast), AC7-01 (toast, action, close).
// Runs on the production build with APP_ENV=ci, like the rest of the e2e suite.

const TOAST = "[data-sonner-toast]";
const ACTION = "[data-sonner-toast] [data-button]";
const CLOSE = "[data-sonner-toast] [data-close-button]";
const TOAST_TEXT = "Entry added to Breakfast";

/** Opens the gallery and raises the toast with the keyboard, so focus-visible rules apply. */
async function showToast(page: Page, mode: "keyboard" | "mouse" = "keyboard"): Promise<void> {
  await page.goto(GALLERY);
  const trigger = page.getByRole("button", { name: "Show a toast" });
  if (mode === "keyboard") {
    await trigger.focus();
    await page.keyboard.press("Enter");
  } else {
    await trigger.click();
  }
  await expect(page.locator(TOAST).first()).toContainText(TOAST_TEXT);
}

for (const scheme of THEMES) {
  test.describe(`toast look and ring in ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: DESKTOP });

    test(`AC3-14 UX 0.7.2 toast look: inverted surface, --bg text, 12 px radius, Inter, shadow (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const toast = page.locator(TOAST).first();
      // The enter animation and colour transitions take up to 200 ms plus Sonner's own 400 ms.
      await expect
        .poll(async () =>
          colourDiff(
            (await computed(toast, ["background-color"]))["background-color"] ?? "",
            token(scheme, "--text"),
          ),
        )
        .toBe("");
      const css = await computed(toast, [
        "color",
        "border-radius",
        "font-family",
        "font-size",
        "font-weight",
        "box-shadow",
        "padding-top",
        "padding-right",
        "padding-bottom",
        "padding-left",
        "column-gap",
        "border-top-style",
        "border-top-width",
        "border-top-color",
      ]);
      expect(colourDiff(css["color"] ?? "", token(scheme, "--bg")), "text colour is --bg").toBe("");
      expect(css["border-radius"], "radius is --radius").toBe("12px");
      expect(css["font-family"], "font is Inter").toMatch(/Inter/);
      expect(css["font-size"], "14 px body size").toBe("14px");
      expect(css["font-weight"], "regular 400").toBe("400");
      expect(css["box-shadow"], "the one shadow token").toContain(
        scheme === "light"
          ? "rgba(15, 23, 42, 0.08) 0px 4px 24px"
          : "rgba(0, 0, 0, 0.4) 0px 4px 24px",
      );
      expect(
        [css["padding-top"], css["padding-right"], css["padding-bottom"], css["padding-left"]],
        "padding --s3 --s4",
      ).toEqual(["12px", "16px", "12px", "16px"]);
      expect(css["column-gap"], "gap --s3").toBe("12px");
      // Border: none, or a border whose colour equals the surface.
      if (css["border-top-style"] !== "none" && css["border-top-width"] !== "0px")
        expect(
          colourDiff(css["border-top-color"] ?? "", token(scheme, "--text")),
          "border equals surface",
        ).toBe("");
    });

    test(`AC5-04 the toast text and its title meet 4.5:1 as rendered (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const toast = page.locator(TOAST).first();
      await expect
        .poll(async () =>
          colourDiff(
            (await computed(toast, ["background-color"]))["background-color"] ?? "",
            token(scheme, "--text"),
          ),
        )
        .toBe("");
      const surface = parseColour(
        (await computed(toast, ["background-color"]))["background-color"] ?? "",
      );
      for (const selector of [TOAST, `${TOAST} [data-title]`]) {
        const text = parseColour(
          (await computed(page.locator(selector).first(), ["color"]))["color"] ?? "",
        );
        expect(contrast(text, surface, surface), `${selector} in ${scheme}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });

    test(`AC3-14 the action looks like ghost: transparent, 12 px radius, --tap high, 14 px 600, --bg text, underlined (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const action = page.locator(ACTION).first();
      await expect(action).toHaveText("Undo");
      await expect
        .poll(async () =>
          colourDiff((await computed(action, ["color"]))["color"] ?? "", token(scheme, "--bg")),
        )
        .toBe("");
      const css = await computed(action, [
        "background-color",
        "border-radius",
        "font-size",
        "font-weight",
        "text-decoration-line",
        "border-top-style",
        "border-top-color",
        "border-top-width",
      ]);
      expect(parseColour(css["background-color"] ?? "").a, "transparent at rest").toBe(0);
      expect(css["border-radius"]).toBe("12px");
      expect(css["font-size"]).toBe("14px");
      expect(css["font-weight"]).toBe("600");
      expect(css["text-decoration-line"]).toContain("underline");
      // "No border": none, zero width or a transparent border like the ghost Button.
      if (css["border-top-style"] !== "none" && css["border-top-width"] !== "0px")
        expect(parseColour(css["border-top-color"] ?? "").a, "border is invisible").toBe(0);
      const box = await action.boundingBox();
      expect(box?.height, "height --tap (40 px on the website)").toBeGreaterThanOrEqual(40);
    });

    test(`AC3-14 the action hover is --bg at 16% over the surface, underline kept; contrast stays 4.5:1 (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const action = page.locator(ACTION).first();
      await action.hover();
      const expected = { ...token(scheme, "--bg"), a: 0.16 };
      await expect
        .poll(
          async () =>
            colourDiff(
              (await computed(action, ["background-color"]))["background-color"] ?? "",
              expected,
            ),
          {
            message: "hover background",
          },
        )
        .toBe("");
      expect((await computed(action, ["text-decoration-line"]))["text-decoration-line"]).toContain(
        "underline",
      );
      const surface = token(scheme, "--text");
      const hover = over(expected, surface);
      const text = parseColour((await computed(action, ["color"]))["color"] ?? "");
      expect(contrast(text, hover, hover)).toBeGreaterThanOrEqual(4.5);
    });

    test(`AC7-01 the toast itself shows a 3 px solid --brand-ink ring with 2 px offset when focused (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const toast = page.locator(TOAST).first();
      await toast.focus();
      // The proof that this is the keyboard ring: the browser matches :focus-visible.
      expect(await toast.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
      await expect
        .poll(async () => ringDiff(await ringOf(toast), token(scheme, "--brand-ink")))
        .toBe("");
    });

    test(`AC7-01 the Undo action shows a 3 px solid --bg ring with 2 px offset, reached with Tab from the toast (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const toast = page.locator(TOAST).first();
      await toast.focus();
      await page.keyboard.press("Tab");
      const action = page.locator(ACTION).first();
      await expect(action).toBeFocused();
      expect(await action.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
      await expect.poll(async () => ringDiff(await ringOf(action), token(scheme, "--bg"))).toBe("");
      // The ring is visible: --bg on the toast surface is at least 3:1 (token proof in AC5-01).
      const surface = token(scheme, "--text");
      expect(contrast(token(scheme, "--bg"), surface, surface)).toBeGreaterThanOrEqual(3);
    });

    test(`AC7-01 the toast ring is not clipped by an ancestor, and --brand-ink is visible on the page behind it (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const toast = page.locator(TOAST).first();
      await toast.focus();
      expect(await ringIsClipped(toast)).toBe(false);
      expect(await ringIsClipped(page.locator(ACTION).first())).toBe(false);
      const pageBackground = parseColour(
        (await computed(page.locator("body"), ["background-color"]))["background-color"] ?? "",
      );
      expect(
        contrast(token(scheme, "--brand-ink"), pageBackground, pageBackground),
      ).toBeGreaterThanOrEqual(3);
    });

    test(`AC7-01 the close button, when the toast shows one, has the --bg ring and a --bg icon (${scheme})`, async ({
      page,
    }) => {
      await showToast(page);
      const close = page.locator(CLOSE).first();
      const shown = (await close.count()) > 0;
      test.info().annotations.push({
        type: "close-button",
        description: shown
          ? "rendered; ring checked"
          : "NOT rendered by the gallery toast (closeButton not enabled): UX 'if shown' branch not exercised",
      });
      test.skip(!shown, "the gallery toast has no close button (UX 0.7.2: close button if shown)");
      await page.locator(TOAST).first().focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await expect.poll(async () => ringDiff(await ringOf(close), token(scheme, "--bg"))).toBe("");
      expect(
        colourDiff((await computed(close, ["color"]))["color"] ?? "", token(scheme, "--bg")),
      ).toBe("");
    });
  });
}

test.describe("toast behaviour", () => {
  test.use({ colorScheme: "light", viewport: DESKTOP });

  test("AC3-14 the toast sits in a polite live region and Sonner's own layout CSS is applied", async ({
    page,
  }) => {
    const watch = await watchPage(page);
    await showToast(page);
    const region = page.locator("section[aria-live]").first();
    await expect(region).toHaveAttribute("aria-live", "polite");
    expect(
      await page
        .locator("[data-sonner-toaster]")
        .evaluate((element) => getComputedStyle(element).position),
    ).toBe("fixed");
    // Only the known Radix hidden-input style attributes may be reported (ADR-007 lands in NUT-15).
    expect(watch.logged.filter((entry) => !/inline style/i.test(entry))).toEqual([]);
  });

  test("AC3-14 the toast dismisses itself after 5 s (not 4 s, UX global rule)", async ({
    page,
  }) => {
    await showToast(page, "mouse");
    const toast = page.locator(TOAST).first();
    // Keep the pointer away from the toast: hover would pause the timer.
    await page.mouse.move(2, 2);
    const shownAt = Date.now();
    await expect(toast).toBeVisible();
    await page.waitForTimeout(4200);
    await expect(toast, "still there at 4.2 s").toBeVisible();
    await expect(toast).toBeHidden({ timeout: 4000 });
    const elapsed = Date.now() - shownAt;
    expect(elapsed).toBeGreaterThanOrEqual(4600);
    expect(elapsed).toBeLessThanOrEqual(7500);
  });

  test("AC3-14 hovering the toast pauses the 5 s timer (UX A-07)", async ({ page }) => {
    await showToast(page, "mouse");
    const toast = page.locator(TOAST).first();
    await toast.hover();
    await page.waitForTimeout(6500);
    await expect(toast).toBeVisible();
    await page.mouse.move(2, 2);
    await expect(toast).toBeHidden({ timeout: 8000 });
  });

  test("AC3-14 keyboard focus on the toast pauses the 5 s timer (UX A-07)", async ({ page }) => {
    await showToast(page);
    const toast = page.locator(TOAST).first();
    await toast.focus();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(6500);
    await expect(toast).toBeVisible();
  });

  test("AC3-14 the Undo action is a real button operable with the keyboard and closes the toast", async ({
    page,
  }) => {
    await showToast(page);
    const toast = page.locator(TOAST).first();
    await toast.focus();
    await page.keyboard.press("Tab");
    await expect(page.locator(ACTION).first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(toast).toBeHidden({ timeout: 3000 });
  });

  test("AC7-05 under reduced motion the toast and its action have no transition", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await showToast(page);
    for (const selector of [TOAST, ACTION]) {
      const css = await computed(page.locator(selector).first(), [
        "transition-duration",
        "animation-name",
      ]);
      expect(css["transition-duration"], selector).toMatch(/^0s(?:, 0s)*$/);
      expect(css["animation-name"], selector).toBe("none");
    }
  });
});

test.describe("toast on a phone", () => {
  test.use({ colorScheme: "dark", viewport: PHONE });

  test("AC3-14 / AC3-06 the action is 44 px high on the phone layout and the toast stays inside the viewport", async ({
    page,
  }) => {
    await showToast(page);
    const box = await page.locator(ACTION).first().boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    const toastBox = await page.locator(TOAST).first().boundingBox();
    expect(toastBox).not.toBeNull();
    expect((toastBox?.x ?? -1) >= 0).toBe(true);
    expect((toastBox?.x ?? 0) + (toastBox?.width ?? 0)).toBeLessThanOrEqual(PHONE.width);
  });
});
