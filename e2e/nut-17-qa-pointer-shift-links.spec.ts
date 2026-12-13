import { expect, test } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { GUEST_STATE, fillRegisterForm, openRegister, uniqueCredentials } from "./support/auth";

// NUT-17 QA round 2 (quality finding QLT-12): the lost-first-click pattern of DEF-019 for the things
// the fix does not cover. A held press (150 ms) on a link or a field label first blurs the Password
// field, whose message then appears and moves the target; the release lands elsewhere and the click
// is not delivered. Each case leaves an invalid password in the field, presses with the delay of a
// person, and asks whether the click arrived.

test.use({ storageState: GUEST_STATE });

const t = messages.Auth.register;
const HELD_MS = 150;

test.describe("QLT-12 a held first press on something other than the button", () => {
  // DEF-021: the message under Password pushes the link down between press and release, so the
  // first held press on "Log in" is lost (Chromium, Firefox and WebKit). The labels sit above the
  // message and do not move, so they pass. `test.fail` keeps the run green while the defect is open
  // and turns red the day it is fixed (then remove `test.fail`).
  test("the Log in link opens the log in page on the first press (DEF-021)", async ({ page }) => {
    test.fail(
      true,
      "DEF-021 (condition C50, deferred to NUT-19): the first held press on the Log in link is lost to a layout shift",
    );
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("lnk"), password: "abc" });
    await page.getByRole("link", { name: t.login.link }).click({ delay: HELD_MS });
    await expect(page).toHaveURL(/\/login$/);
  });

  for (const label of ["User ID", "Email"] as const) {
    test(`the ${label} label moves focus to its field on the first press`, async ({ page }) => {
      await openRegister(page);
      await fillRegisterForm(page, { ...uniqueCredentials("lbl"), password: "abc" });
      await page.locator("label", { hasText: label }).first().click({ delay: HELD_MS });
      await expect(page.getByLabel(label)).toBeFocused();
    });
  }
});
