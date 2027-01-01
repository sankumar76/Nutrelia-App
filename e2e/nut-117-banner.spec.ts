import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  loginThroughForm,
  signUpThroughForm,
  uniqueCredentials,
} from "./support/auth";
import { mailCount, useOwnClientIp, verificationPath } from "./support/verification";

// NUT-117 AC-10 (ux-spec 4.9.1): the unverified banner on the Diary.

const t = messages.Auth.verification;
const banner = (page: Page) => page.getByRole("region", { name: t.banner.title });

test.describe("an unverified person who signed in", () => {
  test.use({ storageState: GUEST_STATE });

  test.beforeEach(async ({ context }) => {
    await useOwnClientIp(context);
  });

  test("sees the banner on the Diary only, can ask for a link, and loses it once confirmed", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const credentials = uniqueCredentials("v117b");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    await loginThroughForm(page, credentials.username, credentials.password);

    await expect(banner(page)).toBeVisible();
    await expect(banner(page)).toContainText(credentials.email);
    await expect(page.locator('[data-slot="unverified-banner"] [role="alert"]')).toHaveCount(0);
    await expect(banner(page).getByRole("button")).toHaveCount(1);
    const button = banner(page).getByRole("button", { name: t.resend.button });
    await expect(button).toHaveAttribute("aria-disabled", "false");
    const [outer, inner] = [await banner(page).boundingBox(), await button.boundingBox()];
    expect(inner?.height ?? 0).toBeGreaterThanOrEqual(44);
    // Full width of the banner's text column at 320 px, and nothing scrolls sideways.
    expect(inner?.width ?? 0).toBeGreaterThan((outer?.width ?? 0) * 0.7);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );

    await button.click();
    await expect(banner(page).getByRole("status")).toHaveText(
      t.resend.sentToOwn.replace("{email}", credentials.email),
    );
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect.poll(() => mailCount(credentials.email)).toBe(2);

    await page.goto("/more");
    await waitForAppReady(page);
    await expect(page.getByText(t.banner.title)).toHaveCount(0);

    // Confirmed in another tab: gone on the next load of the Diary.
    const other = await context.newPage();
    await other.goto(path);
    await expect(other.getByRole("heading", { level: 1 })).toHaveText(t.confirmed.title);
    await other.close();
    await page.goto("/diary");
    await waitForAppReady(page);
    await expect(page.getByText(t.banner.title)).toHaveCount(0);
  });
});

test.describe("a send that does not happen", () => {
  test.use({ storageState: GUEST_STATE });

  test.beforeEach(async ({ context }) => {
    await useOwnClientIp(context);
  });

  test("is said in the banner's one polite region, never in an alert", async ({
    page,
    context,
  }) => {
    const credentials = uniqueCredentials("v117n");
    await signUpThroughForm(page, credentials);
    await verificationPath(credentials.email);
    await loginThroughForm(page, credentials.username, credentials.password);
    const status = banner(page).getByRole("status");
    const alerts = banner(page).locator('[role="alert"]');

    // Another tab uses up the address's one link a minute.
    const other = await context.newPage();
    await other.goto("/diary");
    await waitForAppReady(other);
    await banner(other).getByRole("button", { name: t.resend.button }).click();
    await expect(banner(other).getByRole("status")).toHaveText(
      t.resend.sentToOwn.replace("{email}", credentials.email),
    );
    await other.close();

    await banner(page).getByRole("button", { name: t.resend.button }).click();
    await expect(status).toHaveText(t.errors.rateLimited);
    await expect(alerts).toHaveCount(0);

    await page.route("**/diary/**", (route) =>
      route.request().method() === "POST" ? route.abort() : route.fallback(),
    );
    await banner(page).getByRole("button", { name: t.resend.button }).click();
    await expect(status).toHaveText(t.errors.internal);
    await expect(alerts).toHaveCount(0);
    await expect(banner(page).getByRole("status")).toHaveCount(1);
  });
});

test.describe("a verified person", () => {
  test("has no banner", async ({ page }) => {
    await page.goto("/diary");
    await waitForAppReady(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(t.banner.title)).toHaveCount(0);
  });
});
