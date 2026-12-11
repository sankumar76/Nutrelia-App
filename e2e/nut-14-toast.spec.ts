import { expect, test, type Page } from "@playwright/test";
import { contrastRatio, parseColor } from "../tests/design/contrast";
import { DARK_BG, GALLERY, LIGHT_BG } from "./support/gallery";

// NUT-14 (DS-01): the toast in a real browser, on a production build. Split from
// nut-14-design-tokens.spec.ts (STD-14). The gallery toast is the only toast in the product yet.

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
      // WebKit reports "" for a box shadow that is none while the page is still settling; both
      // mean "no shadow", so the value is normalised here and nowhere else (DEF-007).
      boxShadow: style.boxShadow === "" ? "none" : style.boxShadow,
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
        // Sonner's own focus ring (a 2 px black or grey box shadow) no longer renders. Poll: the
        // box shadow also settles after the outline in some engines.
        await expect
          .poll(async () => (await ringOf(target.element)).boxShadow, { message: target.name })
          .not.toMatch(/0px 0px 0px 2px/);
        if (target.name !== "the toast")
          await expect
            .poll(async () => (await ringOf(target.element)).boxShadow, { message: target.name })
            .toBe("none");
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

test.describe("toast look applies to Sonner-styled toasts only", () => {
  test('QLT-14: a toast Sonner marks data-styled="false" (custom or unstyled) gets none of the toast-look rules', async ({
    page,
  }) => {
    const toast = await showToastByKeyboard(page);
    const look = () =>
      toast.evaluate((node) => {
        const style = getComputedStyle(node);
        const action = node.querySelector("[data-button]");
        return {
          padding: style.paddingTop,
          shadow: style.boxShadow === "" ? "none" : style.boxShadow,
          actionUnderline: action === null ? null : getComputedStyle(action).textDecorationLine,
        };
      });
    // Styled toast: padding of --s3 and the --shadow token, Undo underlined.
    await expect.poll(look).toMatchObject({ padding: "12px", actionUnderline: "underline" });
    expect((await look()).shadow).toContain("0px 4px 24px");

    // Sonner writes data-styled="false" for toast.custom() and unstyled toasts. Flip the live
    // attribute: a presence selector (the QLT-14 defect) would still match; "true" no longer does.
    await toast.evaluate((node) => {
      node.setAttribute("data-styled", "false");
    });
    await expect.poll(look).toEqual({ padding: "0px", shadow: "none", actionUnderline: "none" });
  });
});
