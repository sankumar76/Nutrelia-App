import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { MESSAGES } from "../tests/acceptance/nut-17/oracle";
import {
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  uniqueCredentials,
} from "./support/auth";

// NUT-17 QA, the pointer path of the submit button (exploratory finding EXP-2). Leaving a field
// validates it (UX 4.4: "on blur and on submit"), and the message that appears or goes moves the
// button. A mouse press blurs the field first, so the release can land on something that has moved,
// and the click is not delivered: the user has to press "Create account" a second time. Playwright
// presses and releases at once, so the held press below (150 ms, a normal human click) is what
// shows it. Keyboard submit (Enter) is not affected and is what the other QA specs use.

test.use({ storageState: GUEST_STATE });

const t = messages.Auth.register;
const submitButton = (page: Page) => page.getByRole("button", { name: t.submit });
const HELD_MS = 150;

test.describe("EXP-2 the first press on Create account is not lost to a layout shift", () => {
  test("a message appearing under the last field (blur) does not swallow the click", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("ptr"), password: "abc" });
    await submitButton(page).click({ delay: HELD_MS });
    await expect(formAlert(page)).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password", exact: true })).toBeFocused();
  });

  test("the summary going away (fields fixed after a failed submit) does not swallow the click", async ({
    page,
  }) => {
    await openRegister(page);
    const password = page.getByLabel("Password", { exact: true });
    await submitButton(page).click({ delay: HELD_MS });
    await expect(formAlert(page)).toBeVisible();
    await fillRegisterForm(page, { ...uniqueCredentials("ptr2"), password: "Password1" });
    await submitButton(page).click({ delay: HELD_MS });
    // The form must have been submitted: the server answers with the common-password refusal.
    await expect(page.getByText(MESSAGES.passwordCommon).last()).toBeVisible();
    await expect(password).toBeFocused();
  });
});
