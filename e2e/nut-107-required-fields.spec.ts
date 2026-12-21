import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { GUEST_STATE, formAlert, openLogin, openRegister } from "./support/auth";

// NUT-107 / STORY-02.12, AC-3, AC-5: the "All fields are required." line on the real Register and
// Log in pages when the error summary is shown. The first-paint rules (aria-required, the line once,
// above the first field, visible, not in a live region) are the registry check in
// e2e/required-fields.spec.ts. DOM order is a rendering check, so it runs on every engine
// (architecture 9.2 tactic 2).

const LINE = messages.Auth.allFieldsRequired;

test.use({ storageState: GUEST_STATE });

const FORMS = [
  { name: "Register", open: openRegister, submit: messages.Auth.register.submit },
  { name: "Log in", open: openLogin, submit: messages.Auth.login.submit },
] as const;

/** The form's direct children, reduced to what the order check needs. */
async function childOrder(page: Page): Promise<string[]> {
  // The callback runs in the browser, so the line text from en.json is passed in.
  return page.locator("form[novalidate]").evaluate(
    (form, line) =>
      [...form.children].map((child) => {
        if (child.getAttribute("role") === "alert") return "summary";
        if (child.tagName === "P" && child.textContent.trim() === line) return "line";
        return child.querySelector("input") === null ? child.tagName.toLowerCase() : "field";
      }),
    LINE,
  );
}

for (const form of FORMS) {
  test.describe(`${form.name}: the all-required line with the error summary`, () => {
    test("the summary stays first in the form, the line follows it, then the first field", async ({
      page,
    }) => {
      await form.open(page);
      expect((await childOrder(page)).slice(0, 2)).toEqual(["line", "field"]);

      await page.getByRole("button", { name: form.submit }).click();
      await expect(formAlert(page)).toBeVisible();

      expect((await childOrder(page)).slice(0, 3)).toEqual(["summary", "line", "field"]);
      await expect(page.getByText(LINE, { exact: true })).toHaveCount(1);
      await expect(formAlert(page).getByText(LINE)).toHaveCount(0);
    });

    test("the line is not a stop in the tab order and is not announced as an alert", async ({
      page,
    }) => {
      await form.open(page);
      const line = page.getByText(LINE, { exact: true });
      await expect(line).toHaveJSProperty("tabIndex", -1);
      await expect(line).not.toHaveAttribute("role", /.*/);
      await expect(line.locator("xpath=ancestor-or-self::*[@aria-live]")).toHaveCount(0);
    });
  });
}
