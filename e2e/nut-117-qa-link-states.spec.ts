import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady, waitForRequestQuiet } from "./support/app-ready";
import {
  fillRegisterForm,
  GUEST_STATE,
  openRegister,
  signUpThroughForm,
  uniqueCredentials,
} from "./support/auth";
import { isVerified } from "./support/db";
import {
  gate,
  interceptPosts,
  longestEmail,
  mintToken,
  openFresh,
  recordTexts,
  shortTargets,
  sidewaysOverflow,
} from "./support/nut-117-qa";
import { mailCount, useOwnClientIp, verificationPath } from "./support/verification";

// NUT-117 QA acceptance in a real browser (docs/07-qa/NUT-117-test-cases.md): the sign-up answer on
// screen (AC-1), the link page and its states (AC-3 to AC-5) and the layout of the guest screens
// (AC-8). The developer's specs are not edited.

const t = messages.Auth.verification;
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const HOUR = 3600;

test.use({ storageState: GUEST_STATE });

test.beforeEach(async ({ context }) => {
  await useOwnClientIp(context);
});

async function newLink(page: Page): Promise<{ email: string; path: string; token: string }> {
  const credentials = uniqueCredentials("q117");
  await signUpThroughForm(page, credentials);
  const path = await verificationPath(credentials.email);
  return { email: credentials.email, path, token: path.split("token=")[1] ?? "" };
}

test.describe("AC-1 the answer on screen", () => {
  test("AC1-04 a duplicate sign-up shows the same screen, title, focus and cooldown", async ({
    page,
  }) => {
    const first = uniqueCredentials("q117a");
    await signUpThroughForm(page, first);
    const main = page.getByRole("main");
    const shown = async (): Promise<string> =>
      (await main.innerText()).replace(/\d+ seconds?/, "n seconds");
    const created = await shown();
    await signUpThroughForm(page, { ...uniqueCredentials("q117b"), email: first.email });
    expect(await shown()).toBe(created);
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveTitle("Check your email | Nutrelia");
    await expect(page.getByRole("button", { name: t.resend.button })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await expect.poll(() => mailCount(first.email)).toBe(1);
  });

  test("AC1-10 the address is stored nowhere in the browser, and a reload shows the empty form", async ({
    page,
    context,
  }) => {
    const credentials = uniqueCredentials("q117c");
    await signUpThroughForm(page, credentials);
    await expect(page.locator("form")).toHaveCount(0);
    const stored = await page.evaluate(
      () =>
        `${location.href} ${document.cookie} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)}`,
    );
    for (const value of [credentials.email, encodeURIComponent(credentials.email)]) {
      expect(stored).not.toContain(value);
    }
    expect(await context.cookies()).toEqual([]);

    await page.reload();
    await waitForAppReady(page);
    await expect(page).toHaveURL(/\/register$/);
    for (const label of ["User ID", "Email", "Date of birth"]) {
      await expect(page.getByLabel(label)).toHaveValue("");
    }
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  });

  test("AC1-03 the headers of both answers are equal once the CSP nonce is replaced", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "request-only: once, on Chromium");
    const csp = async (email: string): Promise<string> => {
      await openRegister(page);
      await fillRegisterForm(page, { ...uniqueCredentials("q117d"), email });
      const answer = page.waitForResponse(
        (response) => response.request().headers()["next-action"] !== undefined,
      );
      await page.getByRole("button", { name: "Create account" }).click();
      const value = (await (await answer).allHeaders())["content-security-policy"] ?? "";
      return value.replace(/'nonce-[^']+'/g, "'nonce-N'");
    };
    const email = uniqueCredentials("q117e").email;
    const created = await csp(email);
    const duplicate = await csp(email);
    expect(created).toContain("'nonce-N'");
    expect(duplicate).toBe(created);
  });
});

test.describe("AC-3 the link page", () => {
  test("AC3-05 the token is gone from history, and a reload asks to send a new link", async ({
    page,
  }) => {
    const { path } = await newLink(page);
    await page.goto("/login");
    await page.goto(path);
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(page).toHaveURL(/\/verify-email$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/login$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/verify-email$/);
    await page.reload();
    await waitForAppReady(page);
    await expect(heading(page)).toHaveText(t.sendNew.title);
    expect(page.url()).not.toContain("token");
  });

  test("AC3-11 a failed post keeps the token for Try again, with its own title; a reload drops it", async ({
    page,
  }) => {
    const { email, path, token } = await newLink(page);
    const posts = await interceptPosts(page, "**/verify-email", (route, call) =>
      call === 1 ? route.abort() : route.continue(),
    );
    await openFresh(page, path);
    await expect(heading(page)).toHaveText(t.failed.title);
    await expect(page).toHaveTitle("Something went wrong | Nutrelia");
    await expect(page.getByText(messages.Auth.verification.errors.internal)).toBeVisible();
    await expect(page.getByText(t.expired.title)).toHaveCount(0);
    await page.getByRole("button", { name: t.failed.retry }).click();
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(page).toHaveTitle("Email confirmed | Nutrelia");
    expect(posts.count()).toBe(2);
    expect(posts.bodies[1]).toBe(posts.bodies[0]);
    expect(posts.bodies[0]).toContain(token);
    expect(await isVerified(email)).toBe(true);
  });

  test("AC3-11 a reload on the retry state shows Send a new link and verifies nothing", async ({
    page,
  }) => {
    const { email, path } = await newLink(page);
    await interceptPosts(page, "**/verify-email", (route) => route.abort());
    await openFresh(page, path);
    await expect(heading(page)).toHaveText(t.failed.title);
    await page.reload();
    await waitForAppReady(page);
    await expect(heading(page)).toHaveText(t.sendNew.title);
    expect(await isVerified(email)).toBe(false);
  });

  test("AC3-12 the late answer of an older link never replaces the newer link's result", async ({
    page,
  }) => {
    const { email, path } = await newLink(page);
    const held = gate();
    const posts = await interceptPosts(page, "**/verify-email", async (route, call) => {
      if (call === 1) await held.wait;
      await route.continue();
    });
    await openFresh(page, "/verify-email#token=header.payload.signature");
    await expect(heading(page)).toHaveText(t.checking.title);
    const titles = await recordTexts(page, "h1");
    await page.evaluate(
      (fragment) => {
        window.location.hash = fragment;
      },
      path.slice(path.indexOf("#")),
    );
    await expect(page).toHaveURL(/\/verify-email$/);
    held.open();
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await expect(heading(page)).toBeFocused();
    await waitForRequestQuiet(page);
    await expect(heading(page)).toHaveText(t.confirmed.title);
    expect(await titles()).not.toContain(t.expired.title);
    expect(posts.count()).toBe(2);
    expect(await isVerified(email)).toBe(true);
  });

  test("AC3-13 the skip link's fragment is kept and posts nothing", async ({ page }) => {
    const posts = await interceptPosts(page, "**/verify-email", (route) => route.continue());
    await openFresh(page, "/verify-email");
    await expect(heading(page)).toHaveText(t.sendNew.title);
    await page.evaluate(() => {
      window.location.hash = "main-content";
    });
    await waitForRequestQuiet(page);
    await expect(page).toHaveURL(/\/verify-email#main-content$/);
    await expect(heading(page)).toHaveText(t.sendNew.title);
    expect(posts.count()).toBe(0);
  });

  test("AC3-14 an empty, foreign or query token is never posted or used", async ({ page }) => {
    const { email, token } = await newLink(page);
    const posts = await interceptPosts(page, "**/verify-email**", (route) => route.continue());
    for (const path of [
      "/verify-email#token=",
      "/verify-email#abc",
      `/verify-email?token=${token}`,
    ]) {
      await openFresh(page, path);
      await expect(heading(page), path).toHaveText(t.sendNew.title);
      await waitForRequestQuiet(page);
    }
    expect(posts.count()).toBe(0);
    expect(await isVerified(email)).toBe(false);
  });

  test("AC3-16 carries the security headers and the CSP nonce, with no console or CSP error", async ({
    page,
    request,
  }) => {
    const { path } = await newLink(page);
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        console.error(`CSP ${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    await openFresh(page, path);
    await expect(heading(page)).toHaveText(t.confirmed.title);
    await waitForRequestQuiet(page);
    expect(problems).toEqual([]);

    const link = (await request.get("/verify-email")).headers();
    const login = (await request.get("/login")).headers();
    expect(link["content-security-policy"]).toContain("'nonce-");
    for (const name of [
      "x-content-type-options",
      "referrer-policy",
      "x-frame-options",
      "permissions-policy",
      "strict-transport-security",
      "cross-origin-opener-policy",
    ]) {
      expect(link[name], name).toBe(login[name]);
    }
    expect(link["x-content-type-options"]).toBe("nosniff");
  });
});

test.describe("AC-4, AC-5 expired and bad links", () => {
  test("AC4-02 a correctly signed expired token shows the expired page, which leads to Send a new link", async ({
    page,
  }) => {
    const { email } = await newLink(page);
    await openFresh(page, `/verify-email#token=${mintToken(email, -HOUR)}`);
    await expect(heading(page)).toHaveText(t.expired.title);
    await expect(heading(page)).toBeFocused();
    await expect(page.getByText(t.expired.body)).toBeVisible();
    expect(await isVerified(email)).toBe(false);
    await page.getByRole("button", { name: t.expired.action }).click();
    await expect(heading(page)).toHaveText(t.sendNew.title);
    await expect(heading(page)).toBeFocused();
    await expect(page).toHaveTitle("Send a new link | Nutrelia");

    // Not vacuous: the same kind of token, not expired, confirms.
    await openFresh(page, `/verify-email#token=${mintToken(email, HOUR)}`);
    await expect(heading(page)).toHaveText(t.confirmed.title);
  });

  test("AC5-02 tampered, unknown and expired links get the same status and body", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "request-only: once, on Chromium");
    const { email, token } = await newLink(page);
    const answers: { status: number; body: string }[] = [];
    for (const bad of [
      `${token.slice(0, -3)}${token.endsWith("AAA") ? "BBB" : "AAA"}`,
      mintToken("nobody.q117@example.test", HOUR),
      mintToken(email, -HOUR),
    ]) {
      await page.goto("about:blank");
      const answer = page.waitForResponse(
        (response) => response.request().headers()["next-action"] !== undefined,
      );
      await page.goto(`/verify-email#token=${bad}`);
      const response = await answer;
      answers.push({ status: response.status(), body: await response.text() });
      await expect(heading(page)).toHaveText(t.expired.title);
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
    expect(await isVerified(email)).toBe(false);
  });
});

test.describe("AC-8 guest screens: focus, targets and layout", () => {
  test("AC8-03 a full load of /verify-email moves no focus by script", async ({ page }) => {
    await openFresh(page, "/verify-email");
    await expect(heading(page)).toHaveText(t.sendNew.title);
    await waitForRequestQuiet(page);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  });

  for (const [width, minimum] of [
    [360, 44],
    [1440, 40],
  ] as const) {
    // Two tests per width, so that no one test walks all five states (WebKit needs about 30 s).
    const size = `${String(minimum)} px at ${String(width)} px`;

    test(`AC8-10 targets are at least ${size} on Check your email and confirmed`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const { path } = await newLink(page);
      expect(await shortTargets(page, minimum), "Check your email").toEqual([]);
      await openFresh(page, path);
      await expect(heading(page)).toHaveText(t.confirmed.title);
      expect(await shortTargets(page, minimum), "confirmed").toEqual([]);
    });

    test(`AC8-10 targets are at least ${size} on send new, expired and retry`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const [state, link, title] of [
        ["send new", "/verify-email", t.sendNew.title],
        ["expired", "/verify-email#token=a.b.c", t.expired.title],
      ] as const) {
        await openFresh(page, link);
        await expect(heading(page)).toHaveText(title);
        expect(await shortTargets(page, minimum), state).toEqual([]);
      }
      await interceptPosts(page, "**/verify-email", (route) => route.abort());
      await openFresh(page, "/verify-email#token=a.b.c");
      await expect(heading(page)).toHaveText(t.failed.title);
      expect(await shortTargets(page, minimum), "retry").toEqual([]);
    });
  }

  test("AC8-11 a 254-character address wraps at 320 px with no sideways scroll", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const email = longestEmail();
    await openFresh(page, "/verify-email");
    await page.getByLabel(t.sendNew.email).fill(email);
    await page.getByRole("button", { name: t.sendNew.submit }).click();
    await expect(heading(page)).toHaveText(t.checkEmail.title);
    await expect(page.locator("main strong")).toHaveText(email);
    expect(await sidewaysOverflow(page)).toBe(0);
    const box = await page.locator("main strong").boundingBox();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
  });

  for (const width of [320, 768, 1024, 1440]) {
    test(`AC8-14 no state scrolls sideways at ${String(width)} px, and the spinner is still under reduced motion`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      const held = gate();
      await interceptPosts(page, "**/verify-email", async (route) => {
        await held.wait;
        await route.abort();
      });
      await openFresh(page, "/verify-email#token=a.b.c");
      await expect(heading(page)).toHaveText(t.checking.title);
      expect(await sidewaysOverflow(page), "checking").toBe(0);
      const spinner = page.locator("main svg").first();
      expect(await spinner.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
      held.open();
      await expect(heading(page)).toHaveText(t.failed.title);
      expect(await sidewaysOverflow(page), "retry").toBe(0);
    });
  }
});
