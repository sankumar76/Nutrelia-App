import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE, fillRegisterForm, formAlert, uniqueCredentials } from "./support/auth";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// NUT-98 AC-4 (D-030): on the preview build the register form refuses an address that is not a test
// address, with the exact message on the Email field. Every engine, because the field error, its
// description link and the focus move are browser behaviour. The refusal is the only path: a test
// address would create an account and a Secure session cookie, which WebKit does not keep on http.

const BASE_PORT = "3380";
const copy = messages.Auth.register.errors;

test.use({ storageState: GUEST_STATE });

let preview: VariantServer;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  preview = await startVariantServer(variantPort(BASE_PORT), { APP_ENV: "preview" });
});
test.afterAll(() => {
  preview.stop();
});

/** A documentation address per test, so the hosted throttle's shared IP key never trips (NUT-97). */
let counter = 0;
function uniqueClientIp(browserName: string): string {
  counter += 1;
  const engine = ["chromium", "firefox", "webkit"].indexOf(browserName) + 1;
  return `198.51.100.${String(engine * 40 + counter)}`;
}

async function openPreviewRegister(page: Page): Promise<void> {
  await page.goto(`${preview.origin}/register`);
  await waitForAppReady(page);
}

test("AC-4 a real-looking address is refused with the exact message on Email, described, focused, nothing saved", async ({
  page,
  context,
  browserName,
}) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": uniqueClientIp(browserName) });
  await openPreviewRegister(page);
  await fillRegisterForm(page, { ...uniqueCredentials("Prev"), email: "someone@gmail.com" });
  await page.getByRole("button", { name: "Create account" }).click();

  const email = page.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toBeFocused();
  await expect(page).toHaveURL(/\/register$/);
  // The field's own description holds the exact text.
  const describedBy = await email.getAttribute("aria-describedby");
  expect(describedBy).not.toBeNull();
  const texts = await Promise.all(
    (describedBy ?? "")
      .split(/\s+/)
      .filter((id) => id !== "")
      .map((id) => page.locator(`[id="${id}"]`).innerText()),
  );
  expect(texts.join(" ")).toContain(copy.previewEmail);
  // The error summary (role="alert") lists it exactly once, against the Email label. The shared summary
  // names the field in text and moves focus to it (checked above); it has no anchor links.
  const summary = formAlert(page);
  await expect(summary).toHaveCount(1);
  await expect(summary.locator("li")).toHaveCount(1);
  await expect(summary.locator("li")).toHaveText(`Email: ${copy.previewEmail}`);
  // Not the age, throttle or conflict messages.
  for (const other of [copy.underAge, copy.rateLimited, copy.conflict]) {
    await expect(page.getByText(other, { exact: true })).toHaveCount(0);
  }
  // The values the person typed are kept.
  await expect(email).toHaveValue("someone@gmail.com");
});

test("AC-4 the exact copy is the one in the message file", () => {
  expect(copy.previewEmail).toBe(
    "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address.",
  );
});
