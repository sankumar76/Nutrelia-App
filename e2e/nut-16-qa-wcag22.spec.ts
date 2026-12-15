import { expect, test } from "@playwright/test";
import { STRONG_PASSWORD } from "./support/auth";
import {
  GUEST,
  injectCss,
  measure,
  openScreen,
  problemOf,
  QA_SCREENS,
  type QaScreen,
} from "./support/nut-16-qa";

// QA end-to-end cases for the WCAG 2.2 map (docs/07-qa/NUT-16-test-cases.md section 9) that axe
// cannot decide: 2.4.2 titles, 1.3.1 and 2.4.1 landmarks, 1.3.5 input purpose, 1.4.12 text spacing,
// 3.3.7 redundant entry, 3.3.8 paste, 3.1.1 language.

const screenOf = (path: string): QaScreen => {
  const found = QA_SCREENS.find((s) => s.path === path);
  if (found === undefined) throw new Error(path);
  return found;
};

const TITLES = new Map<string, string>();

test.describe
  .serial("2.4.2, 1.3.1, 2.4.1, 3.1.1 every screen has a unique title, one main, one h1, a language", () => {
  for (const screen of QA_SCREENS) {
    test.describe(screen.name, () => {
      test.use(screen.auth ? {} : { storageState: GUEST });
      test("has a title, exactly one main and one h1, and lang en", async ({ page }) => {
        await openScreen(page, screen, 1440);
        const title = await page.title();
        expect(title.trim(), "title").not.toBe("");
        TITLES.set(screen.name, title);
        expect(await page.locator("main").count(), "main landmarks").toBe(1);
        expect(await page.locator("h1").count(), "h1 count").toBe(1);
        expect(await page.evaluate(() => document.documentElement.lang)).toBe("en");
      });
    });
  }

  test("the titles of the real screens are unique (the two not-found pages may share one)", () => {
    const real = [...TITLES.entries()].filter(
      ([name]) => !name.toLowerCase().includes("not found"),
    );
    expect(real.length).toBeGreaterThanOrEqual(4);
    expect(new Set(real.map(([, t]) => t)).size, JSON.stringify([...TITLES])).toBe(real.length);
  });
});

test.describe("1.3.5, 3.3.8 input purpose, paste allowed", () => {
  test.use({ storageState: GUEST });

  const EXPECTED: Record<string, Record<string, string>> = {
    "/register": {
      "User ID": "username",
      Email: "email",
      "Date of birth": "bday",
      Password: "new-password",
    },
    "/login": { "User ID or email": "username", Password: "current-password" },
  };

  for (const [path, fields] of Object.entries(EXPECTED)) {
    test(`${path}: each field declares its autocomplete purpose, and a paste into the password is not blocked`, async ({
      page,
    }) => {
      await openScreen(page, screenOf(path), 360);
      for (const [label, token] of Object.entries(fields)) {
        await expect(page.getByLabel(label, { exact: true }), label).toHaveAttribute(
          "autocomplete",
          token,
        );
      }
      const prevented = await page.getByLabel("Password", { exact: true }).evaluate((input) => {
        const event = new Event("paste", { bubbles: true, cancelable: true });
        input.dispatchEvent(event);
        return event.defaultPrevented || input.hasAttribute("onpaste");
      });
      expect(prevented, "paste is cancelled or blocked").toBe(false);
    });
  }
});

test.describe("3.3.7 redundant entry: after an error the User ID and the email are still there", () => {
  test.use({ storageState: GUEST });
  test("Register keeps the typed User ID and email when the submit is refused", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/register"), 360);
    await page.getByLabel("User ID", { exact: true }).fill("qa16_keep");
    await page.getByLabel("Email", { exact: true }).fill("qa16.keep@example.test");
    await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    await expect(page.getByLabel("User ID", { exact: true })).toHaveValue("qa16_keep");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("qa16.keep@example.test");
  });
});

test.describe("1.4.12 text spacing: the WCAG override does not clip or overflow the new forms", () => {
  test.use({ storageState: GUEST });
  for (const path of ["/register", "/login"]) {
    test(`${path} at 360 px with line-height 1.5, letter spacing 0.12em, word spacing 0.16em`, async ({
      page,
    }) => {
      await openScreen(page, screenOf(path), 360);
      await injectCss(
        page,
        "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }",
      );
      await page
        .getByRole("button", { name: /^(Create account|Log in)$/u })
        .first()
        .click();
      await page.locator('[data-slot="alert"][role="alert"]').waitFor();
      const m = await measure(page);
      expect(problemOf(m), JSON.stringify(m)).toBeUndefined();
      // The skip link is clipped until it has focus (by design); show it so it is measured too.
      await page.getByRole("link", { name: "Skip to main content" }).focus();
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll("button, label, h1, p, li, a")]
          .filter((e) => {
            const s = getComputedStyle(e);
            return (
              (s.overflow !== "visible" || s.textOverflow === "ellipsis") &&
              (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
            );
          })
          .map((e) => `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}"`),
      );
      expect(cut, "text cut off by its own box").toEqual([]);
    });
  }
});
