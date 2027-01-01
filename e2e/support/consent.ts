import type { Page } from "@playwright/test";

// The consent tick box of sign-up (NUT-119, UX 4.9.2). Every spec that sends the register form ticks
// it through this helper, so the wording lives in one place on the e2e side. The text is typed from
// the UX spec, not read from the messages file: a changed word in the product must fail visibly.

export const CONSENT_LABEL = "I agree to how Nutrelia uses my data.";

export const consentBox = (page: Page) => page.getByRole("checkbox", { name: CONSENT_LABEL });

export async function acceptConsent(page: Page): Promise<void> {
  await consentBox(page).check();
}
