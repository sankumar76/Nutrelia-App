import { expect, test, type Page, type Route } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady, waitForRequestQuiet } from "./support/app-ready";
import {
  formAlert,
  GUEST_STATE,
  loginThroughForm,
  signUpThroughForm,
  uniqueCredentials,
} from "./support/auth";
import { isVerified } from "./support/db";
import { ageMail, mailCount, useOwnClientIp, verificationPath } from "./support/verification";

// NUT-117 (AUTH-03) in a real browser on a production build: sign up, Check your email, the mailed
// link, the bad links, resend and its cooldown. The banner is in nut-117-banner.spec.ts, the
// request-only checks and the axe scans in nut-117-answers-a11y.spec.ts.

const t = messages.Auth.verification;
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const resendButton = (page: Page) => page.getByRole("button", { name: t.resend.button });
const status = (page: Page) => page.getByRole("status");

test.use({ storageState: GUEST_STATE });

test.beforeEach(async ({ context }) => {
  await useOwnClientIp(context);
});

/** Opens a path with a fragment in a fresh document, as a mail link does. */
async function openLink(page: Page, path: string): Promise<void> {
  await page.goto("about:blank");
  await page.goto(path);
  await waitForAppReady(page);
}

test.describe("sign-up to verified (AC-1, AC-3, AC-8)", () => {
  test("shows Check your email, mails a link that confirms once and again, and signs nobody in", async ({
    page,
    context,
  }) => {
    const credentials = uniqueCredentials("v117");
    await signUpThroughForm(page, credentials);
    await expect(page).toHaveURL(/\/register$/);
    await expect(page).toHaveTitle("Check your email | Nutrelia");
    await expect(heading(page)).toBeFocused();
    await expect(page.locator("strong")).toHaveText(credentials.email);
    await expect(page.getByText("Open my email app")).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    expect(await context.cookies()).toEqual([]);

    // The test mailbox shows the message, and only for 7 days (P-13, NUT-98 AC-3 and AC-5).
    const path = await verificationPath(credentials.email);
    await page.getByRole("link", { name: t.mailbox.link }).click();
    await expect(page.getByText(credentials.email).first()).toBeVisible();
    await expect(page.getByText(path, { exact: false }).first()).toBeVisible();
    await ageMail(credentials.email, 8);
    await page.reload();
    await expect(page.getByText(credentials.email)).toHaveCount(0);

    const token = path.split("token=")[1] ?? "?";
    const requested: string[] = [];
    page.on("request", (request) => {
      requested.push(`${request.url()} ${JSON.stringify(request.headers())}`);
    });
    await openLink(page, path);
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveTitle("Email confirmed | Nutrelia");
    await expect(page).toHaveURL(/\/verify-email$/);
    await expect(page.getByRole("link", { name: t.confirmed.toLogin })).toBeVisible();
    expect(await isVerified(credentials.email)).toBe(true);
    // The fragment never leaves the browser: no request line or header carries the token.
    expect(requested.join("\n")).not.toContain(token);
    expect(await context.cookies()).toEqual([]);

    await openLink(page, path);
    await expect(heading(page)).toHaveText(t.confirmed.title);
  });

  test("offers the Diary to a visitor who has a session", async ({ page }) => {
    const credentials = uniqueCredentials("v117s");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    await loginThroughForm(page, credentials.username, credentials.password);
    await openLink(page, path);
    await page.getByRole("link", { name: t.confirmed.toDiary }).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
  });
});

/** Takes over the Server Action posts of the landing page, so the states on the way can be seen. */
async function interceptPosts(
  page: Page,
  handle: (route: Route, call: number) => Promise<void>,
): Promise<void> {
  let calls = 0;
  await page.route("**/verify-email", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    calls += 1;
    await handle(route, calls);
  });
}

test.describe("on the way to the result (AC-3)", () => {
  test("says it is checking after a moment, then focuses the result heading", async ({ page }) => {
    const credentials = uniqueCredentials("v117w");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await interceptPosts(page, async (route) => {
      await held;
      await route.continue();
    });

    await openLink(page, path);
    await expect(heading(page)).toHaveText(t.checking.title);
    release();
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(heading(page)).toBeFocused();
  });

  test("offers a retry after a fault, and the retry confirms", async ({ page }) => {
    const credentials = uniqueCredentials("v117f");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    await interceptPosts(page, (route, call) => (call === 1 ? route.abort() : route.continue()));

    await openLink(page, path);
    await expect(heading(page)).toHaveText(t.failed.title);
    await expect(heading(page)).toBeFocused();
    expect(await isVerified(credentials.email)).toBe(false);
    await page.getByRole("button", { name: t.failed.retry }).click();
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(heading(page)).toBeFocused();
    expect(await isVerified(credentials.email)).toBe(true);
  });

  test("reads a link pasted into the same tab, and removes its fragment", async ({ page }) => {
    const credentials = uniqueCredentials("v117p");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    await openLink(page, "/verify-email#token=header.payload.signature");
    await expect(heading(page)).toHaveText(t.expired.title);

    await page.evaluate(
      (fragment) => {
        window.location.hash = fragment;
      },
      path.slice(path.indexOf("#")),
    );
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveURL(/\/verify-email$/);
  });
});

test.describe("send a new link while signed in and unverified (AC-6)", () => {
  test("states the session address, asks for none, and mails that address", async ({ page }) => {
    const credentials = uniqueCredentials("v117o");
    await signUpThroughForm(page, credentials);
    await verificationPath(credentials.email);
    await loginThroughForm(page, credentials.username, credentials.password);
    await page.goto("/verify-email");
    await waitForAppReady(page);

    await expect(heading(page)).toHaveText(t.sendNew.title);
    await expect(page.getByLabel(t.sendNew.email)).toHaveCount(0);
    await expect(page.locator("main strong")).toHaveText(credentials.email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect(page.locator("main strong")).toHaveText(credentials.email);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });
});

test.describe("bad links (AC-4, AC-5)", () => {
  test("a refused token shows the expired page, which leads to a new link", async ({ page }) => {
    const credentials = uniqueCredentials("v117x");
    await signUpThroughForm(page, credentials);
    const path = await verificationPath(credentials.email);
    await openLink(page, `${path.slice(0, -3)}${path.endsWith("AAA") ? "BBB" : "AAA"}`);

    await expect(heading(page)).toHaveText(t.expired.title);
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveTitle("This link has expired | Nutrelia");
    await expect(page.getByText(t.mailbox.link)).toHaveCount(0);
    expect(await isVerified(credentials.email)).toBe(false);

    await page.getByRole("button", { name: t.expired.action }).click();
    await expect(heading(page)).toHaveText(t.sendNew.title);
    await expect(heading(page)).toBeFocused();
    await page.getByLabel(t.sendNew.email).fill(credentials.email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("a visit with no fragment verifies nothing and offers to send a new link", async ({
    page,
  }) => {
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await page.goto("/verify-email");
    await waitForAppReady(page);
    await expect(heading(page)).toHaveText(t.sendNew.title);
    await expect(page).toHaveTitle("Send a new link | Nutrelia");
    await waitForRequestQuiet(page);
    expect(posts).toEqual([]);

    await page.getByLabel(t.sendNew.email).fill("nope");
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(page.getByText(messages.Auth.register.errors.emailInvalid)).toBeVisible();
    expect(posts).toEqual([]);
    await expect(page.getByRole("link", { name: t.sendNew.loginLink })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});

test.describe("resend and the 60 second cooldown (AC-6, AC-8)", () => {
  test("is inert but focusable while cooling down, sends after it, and says so once", async ({
    page,
  }) => {
    await page.clock.install();
    const credentials = uniqueCredentials("v117c");
    await signUpThroughForm(page, credentials);
    const button = resendButton(page);
    const countdown = page.locator('[data-slot="resend-countdown"]');
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(countdown).toHaveText(/^You can ask again in \d+ seconds\.$/);
    await expect(countdown).toHaveAttribute("aria-hidden", "true");

    let posts = 0;
    page.on("request", (request) => {
      if (request.method() === "POST") posts += 1;
    });
    await button.focus();
    await page.keyboard.press("Enter");
    await page.clock.runFor(3_000);
    await expect(status(page)).toHaveText("");
    await expect(button).toBeFocused();
    expect(posts).toBe(0);

    await page.clock.fastForward(60_000);
    await expect(status(page)).toHaveText(t.resend.ready);
    await expect(button).toHaveAttribute("aria-disabled", "false");
    await expect(countdown).toHaveCount(0);

    await page.keyboard.press("Enter");
    await expect(status(page)).toHaveText(t.resend.sent);
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect.poll(() => mailCount(credentials.email)).toBe(2);
  });

  test("a second request inside 60 seconds is refused with the rate-limit text and sends nothing", async ({
    page,
  }) => {
    const credentials = uniqueCredentials("v117r");
    await signUpThroughForm(page, credentials);
    await verificationPath(credentials.email);
    const ask = async (): Promise<void> => {
      await page.goto("/verify-email");
      await waitForAppReady(page);
      await page.getByLabel(t.sendNew.email).fill(credentials.email);
      await page.getByRole("button", { name: t.sendNew.submit }).click();
    };
    await ask();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect.poll(() => mailCount(credentials.email)).toBe(2);

    await ask();
    await expect(formAlert(page)).toHaveText(t.errors.rateLimited);
    await expect(page.getByRole("button", { name: t.sendNew.submit })).toBeEnabled();
    expect(await mailCount(credentials.email)).toBe(2);
  });
});
