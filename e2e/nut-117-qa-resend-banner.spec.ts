import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady, waitForRequestQuiet } from "./support/app-ready";
import { formAlert, GUEST_STATE, signUpThroughForm, uniqueCredentials } from "./support/auth";
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import {
  expectNoAddFoodControl,
  gate,
  interceptPosts,
  longestEmail,
  openFresh,
  recordTexts,
  sidewaysOverflow,
  signInUnverified,
} from "./support/nut-117-qa";
import { mailCount, useOwnClientIp, verificationPath } from "./support/verification";

// NUT-117 QA acceptance in a real browser (docs/07-qa/NUT-117-test-cases.md): resend and its
// states (AC-6, AC-8) and the unverified banner (AC-10). The developer's specs are not edited.

const t = messages.Auth.verification;
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const resendButton = (page: Page) => page.getByRole("button", { name: t.resend.button });
const banner = (page: Page) => page.locator('[data-slot="unverified-banner"]');
const bannerStatus = (page: Page) => banner(page).getByRole("status");
const bannerButton = (page: Page) => banner(page).getByRole("button");
const sentToOwn = (email: string) => t.resend.sentToOwn.replace("{email}", email);
const DIARY_POSTS = "**/diary/**";

test.describe("guest and unverified screens", () => {
  test.use({ storageState: GUEST_STATE });

  test.beforeEach(async ({ context }) => {
    await useOwnClientIp(context);
  });

  /** Signs up with the clock under control and ends the arrival cooldown. */
  async function checkEmailReady(page: Page, prefix: string) {
    await page.clock.install();
    const credentials = uniqueCredentials(prefix);
    await signUpThroughForm(page, credentials);
    await verificationPath(credentials.email);
    await page.clock.fastForward(61_000);
    await expect(resendButton(page)).toHaveAttribute("aria-disabled", "false");
    return credentials;
  }

  test("AC8-04 and AC6-14 while sending: the label, aria-busy and focus stay, and a second press sends nothing", async ({
    page,
  }) => {
    const credentials = await checkEmailReady(page, "r117a");
    const held = gate();
    const posts = await interceptPosts(page, "**/register", async (route) => {
      await held.wait;
      await route.continue();
    });
    const button = page.locator('[data-slot="check-email"] button');
    await button.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expect(button).toHaveText(t.resend.sending);
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toBeFocused();
    await button.click({ force: true });
    held.open();
    await expect(page.getByRole("status")).toHaveText(t.resend.sent);
    await waitForRequestQuiet(page);
    expect(posts.count()).toBe(1);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("AC8-05 a rate-limit refusal on Check your email is an alert; the button stays enabled and focused", async ({
    page,
    context,
  }) => {
    // Scoped exception (DEF-045, NUT-255): one sign-up and two tabs took just over 30 s on WebKit with
    // two workers. The second tab is the designed way to reach the server's limit, so it stays.
    test.slow();
    const credentials = await checkEmailReady(page, "r117b");
    const other = await context.newPage();
    await openFresh(other, "/verify-email");
    await other.getByLabel(t.sendNew.email).fill(credentials.email);
    await other.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(other)).toHaveText(t.checkEmail.title);
    await other.close();

    await resendButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(formAlert(page)).toHaveText(t.errors.rateLimited);
    await expect(resendButton(page)).toHaveAttribute("aria-disabled", "false");
    await expect(resendButton(page)).toBeFocused();
    await expect(page.locator('[data-slot="resend-countdown"]')).toHaveCount(0);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("AC8-06 and AC6-15 a failed send on Check your email is an alert, starts no cooldown and can be retried", async ({
    page,
  }) => {
    const credentials = await checkEmailReady(page, "r117c");
    await interceptPosts(page, "**/register", (route, call) =>
      call === 1 ? route.abort() : route.continue(),
    );
    await resendButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(formAlert(page)).toHaveText(t.errors.internal);
    await expect(resendButton(page)).toHaveAttribute("aria-disabled", "false");
    await expect(resendButton(page)).toBeFocused();
    await expect(page.locator('[data-slot="resend-countdown"]')).toHaveCount(0);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText(t.resend.sent);
    await expect(formAlert(page)).toHaveCount(0);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("AC8-06 a failed send on Send a new link is an alert and keeps the address", async ({
    page,
  }) => {
    await interceptPosts(page, "**/verify-email", (route) => route.abort());
    await openFresh(page, "/verify-email");
    const email = uniqueCredentials("r117d").email;
    await page.getByLabel(t.sendNew.email).fill(email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(formAlert(page)).toHaveText(t.errors.internal);
    await expect(page.getByRole("button", { name: t.sendNew.submit })).toBeFocused();
    await expect(page.getByLabel(t.sendNew.email)).toHaveValue(email);
    await expect(heading(page)).toHaveText(t.sendNew.title);
  });

  test("AC8-07 an unknown address gets the same Check your email, and nothing is mailed", async ({
    page,
  }) => {
    await openFresh(page, "/verify-email");
    const email = uniqueCredentials("r117e").email;
    await page.getByLabel(t.sendNew.email).fill(email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect(heading(page)).toBeFocused();
    await expect(page.locator("main strong")).toHaveText(email);
    expect(await mailCount(email)).toBe(0);
  });

  test("AC8-17 a held first press on Log in navigates while the email field is invalid (DEF-021)", async ({
    page,
  }) => {
    await openFresh(page, "/verify-email");
    await page.getByLabel(t.sendNew.email).fill("nope");
    await page.getByRole("link", { name: t.sendNew.loginLink }).click({ delay: 150 });
    await expect(page).toHaveURL(/\/login$/);
  });

  test("AC6-18 a resend replayed with a foreign Origin is refused and sends nothing", async ({
    page,
    request,
    baseURL,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "request-only: once, on Chromium");
    const credentials = uniqueCredentials("r117f");
    await signUpThroughForm(page, credentials);
    await verificationPath(credentials.email);
    let captured: { url: string; headers: Record<string, string>; body: string } | undefined;
    await interceptPosts(page, "**/verify-email", async (route) => {
      const sent = route.request();
      const drop = new Set(["cookie", "content-length", "host", "connection", "accept-encoding"]);
      captured = {
        url: sent.url(),
        headers: Object.fromEntries(
          Object.entries(await sent.allHeaders()).filter(
            ([name]) => !drop.has(name) && !name.startsWith(":"),
          ),
        ),
        body: sent.postData() ?? "",
      };
      await route.abort();
    });
    await openFresh(page, "/verify-email");
    await page.getByLabel(t.sendNew.email).fill(credentials.email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(formAlert(page)).toHaveText(t.errors.internal);
    expect(captured).toBeDefined();
    const replay = (origin: string) =>
      request.post(captured?.url ?? "", {
        headers: {
          ...captured?.headers,
          origin,
          referer: `${origin}/verify-email`,
          "x-forwarded-for": "198.19.117.18",
        },
        data: captured?.body ?? "",
        maxRedirects: 0,
      });

    const foreign = await replay("https://evil.example");
    expect(foreign.status()).toBeGreaterThanOrEqual(400);
    expect(await mailCount(credentials.email)).toBe(1);
    // Positive control: the same request from our own origin sends the mail.
    const own = await replay(new URL(baseURL ?? "").origin);
    expect(own.status()).toBe(200);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("AC10-03 the banner says a link is on its way, then that one can be sent again", async ({
    page,
  }) => {
    await page.clock.install();
    const { credentials } = await signInUnverified(page, "b117a");
    await waitForAppReady(page);
    await expect(bannerStatus(page)).toHaveText("");
    await bannerButton(page).click();
    await expect(bannerStatus(page)).toHaveText(sentToOwn(credentials.email));
    await expect(page.locator('[data-slot="resend-countdown"]')).toHaveText(
      /^You can ask again in \d+ seconds?\.$/,
    );
    await page.clock.fastForward(61_000);
    await expect(bannerStatus(page)).toHaveText(t.resend.ready);
    await expect(bannerButton(page)).toHaveAttribute("aria-disabled", "false");
  });

  test("AC10-04 a real refusal after a reload is said in the status region, sends nothing and is said again", async ({
    page,
  }) => {
    const { credentials } = await signInUnverified(page, "b117b");
    await waitForAppReady(page);
    await bannerButton(page).click();
    await expect(bannerStatus(page)).toHaveText(sentToOwn(credentials.email));
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
    await page.reload();
    await waitForAppReady(page);

    await bannerButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(bannerStatus(page)).toHaveText(t.errors.rateLimited);
    await expect(banner(page).locator('[role="alert"]')).toHaveCount(0);
    await expect(bannerStatus(page)).toHaveCount(1);
    await expect(bannerButton(page)).toHaveAttribute("aria-disabled", "false");
    await expect(bannerButton(page)).toBeFocused();
    await expect(page.locator('[data-slot="resend-countdown"]')).toHaveCount(0);

    // AC10-06: the next refusal empties the region and fills it again, so it is announced again.
    const texts = await recordTexts(page, '[data-slot="unverified-banner"] [role="status"]');
    await page.keyboard.press("Enter");
    await expect
      .poll(async () => (await texts()).join("|"))
      .toBe([t.errors.rateLimited, "", t.errors.rateLimited].join("|"));
    expect(await mailCount(credentials.email)).toBe(2);
  });

  test("AC10-05 and AC10-06 a failed send is said in the status region, and a later success replaces it", async ({
    page,
  }) => {
    const { credentials } = await signInUnverified(page, "b117c");
    await waitForAppReady(page);
    await interceptPosts(page, DIARY_POSTS, (route, call) =>
      call === 1 ? route.abort() : route.continue(),
    );
    await bannerButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(bannerStatus(page)).toHaveText(t.errors.internal);
    await expect(banner(page).locator('[role="alert"]')).toHaveCount(0);
    await expect(bannerButton(page)).toBeFocused();
    await expect(bannerButton(page)).toHaveAttribute("aria-disabled", "false");
    await page.keyboard.press("Enter");
    await expect(bannerStatus(page)).toHaveText(sentToOwn(credentials.email));
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  for (const width of [360, 1440]) {
    test(`AC10-08 there is no Add food control at ${String(width)} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await signInUnverified(page, "b117d");
      await waitForAppReady(page);
      await expect(banner(page)).toBeVisible();
      await expectNoAddFoodControl(page);
      await page.goto("/more");
      await waitForAppReady(page);
      await expectNoAddFoodControl(page);
    });
  }

  test("AC10-10 confirmed in another tab: a press before the reload sends nothing, and the reload removes the banner", async ({
    page,
    context,
  }) => {
    const { credentials, path } = await signInUnverified(page, "b117e");
    await waitForAppReady(page);
    const other = await context.newPage();
    await other.goto(path);
    await expect(heading(other)).toHaveText(t.confirmed.title);
    await expect(other.getByRole("link", { name: t.confirmed.toDiary })).toBeVisible();
    await other.close();

    await bannerButton(page).click();
    await expect(bannerStatus(page)).toHaveText(sentToOwn(credentials.email));
    await waitForRequestQuiet(page);
    expect(await mailCount(credentials.email)).toBe(1);
    await page.reload();
    await waitForAppReady(page);
    await expect(banner(page)).toHaveCount(0);
  });

  test("AC10-11 and AC10-12 the banner is on every Diary date, after client-side navigation too, and not on the not-found page", async ({
    page,
  }) => {
    await signInUnverified(page, "b117f");
    await page.goto("/diary/2026-11-18");
    await waitForAppReady(page);
    await expect(banner(page)).toBeVisible();
    await expect(page.getByRole("region", { name: t.banner.title })).toBeVisible();
    await page.goto("/more");
    await waitForAppReady(page);
    await expect(banner(page)).toHaveCount(0);
    await page.getByRole("link", { name: "Diary" }).first().click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
    await expect(banner(page)).toBeVisible();
    await page.goto("/diary/not-a-date");
    await waitForAppReady(page);
    await expect(heading(page)).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
  });

  test("AC10-13 a 254-character address wraps at 320 px; the button is full width, 44 px, and 40 px from 768 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    const email = longestEmail();
    await signInUnverified(page, "b117g", { email });
    await waitForAppReady(page);
    await expect(banner(page)).toContainText(email);
    expect(await sidewaysOverflow(page)).toBe(0);
    const text = await banner(page).locator("strong").boundingBox();
    expect((text?.x ?? 0) + (text?.width ?? 0)).toBeLessThanOrEqual(320);
    const widths = await bannerButton(page).evaluate((button) => ({
      button: button.getBoundingClientRect().width,
      column: button.parentElement?.getBoundingClientRect().width ?? 0,
      height: button.getBoundingClientRect().height,
    }));
    expect(widths.button).toBeGreaterThanOrEqual(widths.column - 1);
    expect(widths.height).toBeGreaterThanOrEqual(44);
    await page.setViewportSize({ width: 768, height: 900 });
    expect((await bannerButton(page).boundingBox())?.height).toBeGreaterThanOrEqual(40);
    expect(await sidewaysOverflow(page)).toBe(0);
  });
});

test.describe("a signed-in verified person on Send a new link", () => {
  test("AC8-16 is asked for an address and is shown the one typed", async ({ page }) => {
    await useOwnClientIp(page.context());
    await openFresh(page, "/verify-email");
    const email = uniqueCredentials("r117g").email;
    await page.getByLabel(t.sendNew.email).fill(email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect(page.locator("main strong")).toHaveText(email);
  });
});

async function expectNoBlockingViolation(page: Page, label: string): Promise<void> {
  const violations = blockingViolations(await scanPage(page));
  expect(violations, `${label}\n${describeViolations(violations)}`).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`axe on the added states, ${colorScheme}`, () => {
    test.use({ colorScheme, storageState: GUEST_STATE });

    test.beforeEach(async ({ context }) => {
      await useOwnClientIp(context);
    });

    // One state per test: three scans in one test do not fit the 30 s limit on WebKit.
    const cooldownEnded = async (page: Page, prefix: string): Promise<void> => {
      await page.clock.install();
      await signUpThroughForm(page, uniqueCredentials(prefix));
      await page.clock.fastForward(61_000);
      await expect(page.getByRole("status")).toHaveText(t.resend.ready);
      await page.clock.resume();
    };

    test("AC8-12 cooldown ended on Check your email", async ({ page }) => {
      await cooldownEnded(page, "x117a");
      await expectNoBlockingViolation(page, "cooldown ended");
    });

    test("AC8-12 sending on Check your email", async ({ page }) => {
      await cooldownEnded(page, "x117d");
      // The sending spinner turns for ever, and the scan waits for animations to end. Reduced motion
      // stops it (`motion-reduce:animate-none`) without changing any colour or name.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const held = gate();
      await interceptPosts(page, "**/register", async (route) => {
        await held.wait;
        await route.abort();
      });
      const button = page.locator('[data-slot="check-email"] button');
      await button.click();
      await expect(button).toHaveText(t.resend.sending);
      await expectNoBlockingViolation(page, "sending");
      held.open();
    });

    test("AC8-12 failed send on Check your email", async ({ page }) => {
      await cooldownEnded(page, "x117e");
      await interceptPosts(page, "**/register", (route) => route.abort());
      await page.locator('[data-slot="check-email"] button').click();
      await expect(formAlert(page)).toHaveText(t.errors.internal);
      await expectNoBlockingViolation(page, "error");
    });

    test("AC8-12 the retry state and a failed Send a new link", async ({ page }) => {
      await interceptPosts(page, "**/verify-email", (route) => route.abort());
      await openFresh(page, "/verify-email#token=a.b.c");
      await expect(heading(page)).toHaveText(t.failed.title);
      await expectNoBlockingViolation(page, "retry");
      await openFresh(page, "/verify-email");
      await page.getByLabel(t.sendNew.email).fill("x117b@example.test");
      await page.getByRole("button", { name: t.sendNew.submit }).click();
      await expect(formAlert(page)).toHaveText(t.errors.internal);
      await expectNoBlockingViolation(page, "send new error");
    });

    test("AC10-14 the banner after a refusal", async ({ page }) => {
      await signInUnverified(page, "x117c");
      await waitForAppReady(page);
      await interceptPosts(page, DIARY_POSTS, (route) => route.abort());
      await banner(page).locator("button").click();
      await expect(banner(page).locator('[role="status"]')).toHaveText(t.errors.internal);
      await expectNoBlockingViolation(page, "banner refused");
    });
  });
}
