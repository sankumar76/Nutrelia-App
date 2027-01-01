import { expect, test, type Page } from "@playwright/test";
import { CONSENT_VERSION } from "../src/config/consent";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  expectCheckEmail,
  fillRegisterForm,
  formAlert,
  openRegister,
  uniqueCredentials,
} from "./support/auth";
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import { CONSENT_LABEL, consentBox } from "./support/consent";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { SCHEMES, expectSchemeApplied } from "./support/theme";

// NUT-119 / STORY-02.07, on the production build: the consent tick box of sign-up (AC-3, AC-8, UX
// 4.9.2) and the public privacy notice (AC-6, UX 4.9.3). What is stored, and that a refusal stores
// nothing, is proven against the database in tests/integration/register-consent.test.ts.

const t = messages.Auth.register;
const notice = messages.Privacy;

const createButton = (page: Page) => page.getByRole("button", { name: t.submit, exact: true });
const consentLink = (page: Page) =>
  page.getByRole("link", { name: messages.Legal.consent.link, exact: true });

/** The four fields filled, the box left unticked. */
async function fillWithoutConsent(page: Page): Promise<void> {
  await fillRegisterForm(page, uniqueCredentials("cns"));
  await consentBox(page).uncheck();
}

test.describe("the consent tick box on /register", () => {
  test.use({ storageState: GUEST_STATE });

  test("AC-3 only the tick missing: only its error, the box focused and invalid; ticking clears it and creates the account", async ({
    page,
  }) => {
    await openRegister(page);
    await fillWithoutConsent(page);
    await createButton(page).click();

    await expect(formAlert(page).locator("li")).toHaveText([t.errors.consentUnticked]);
    const box = consentBox(page);
    await expect(box).toBeFocused();
    // The summary entry is a link to the box.
    await page.getByLabel("User ID").focus();
    await formAlert(page).getByRole("link", { name: t.errors.consentUnticked }).click();
    await expect(box).toBeFocused();
    await expect(page).toHaveURL(/\/register$/);
    await expect(box).toHaveAttribute("aria-invalid", "true");
    await expect(box).toHaveAccessibleDescription(
      `Read the privacy notice first. It is a draft for this test version. ${t.errors.consentUnticked}`,
    );
    await expect(page).toHaveURL(/\/register$/);

    await box.press("Space");
    await expect(box).toBeChecked();
    await expect(box).toHaveAttribute("aria-invalid", "false");
    await expect(page.getByText(t.errors.consentUnticked)).toHaveCount(0);
    await createButton(page).click();
    // Sign-up signs nobody in (NUT-117): Check your email takes the place of the form.
    await expectCheckEmail(page);
  });

  test("ADR-007 the tick box's hidden mirror input stays invisible under the production CSP", async ({
    page,
  }) => {
    await openRegister(page);
    const mirror = page.locator('input[type="checkbox"][aria-hidden="true"]');
    await expect(mirror).toHaveCount(1);
    await expect(mirror).toHaveCSS("opacity", "0");
    await expect(mirror).toHaveCSS("position", "absolute");
    await expect(mirror).toHaveCSS("pointer-events", "none");
  });

  test("AC-3 a press on the label ticks and unticks, and leaving the box shows no error", async ({
    page,
  }) => {
    await openRegister(page);
    const box = consentBox(page);
    const label = page.locator("label", { hasText: CONSENT_LABEL });
    await label.click();
    await expect(box).toBeChecked();
    await label.click();
    await expect(box).not.toBeChecked();
    await box.focus();
    await box.blur();
    await expect(box).toHaveAttribute("aria-invalid", "false");
    await expect(page.getByText(t.errors.consentUnticked)).toHaveCount(0);
  });

  for (const [width, height] of [
    [360, 44],
    [1280, 40],
  ] as const) {
    test(`UX 4.9.2 at ${String(width)} px the row is a ${String(height)} px target and the box is 20 px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openRegister(page);
      const label = await page.locator("label", { hasText: CONSENT_LABEL }).boundingBox();
      expect(Math.round(label?.height ?? 0)).toBeGreaterThanOrEqual(height);
      const box = await consentBox(page).boundingBox();
      expect([Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)]).toEqual([20, 20]);
    });
  }

  test("AC-3 the notice opens in the same tab, and Back returns the typed values and the tick, without the password", async ({
    page,
    context,
  }) => {
    const credentials = uniqueCredentials("back");
    await openRegister(page);
    await fillRegisterForm(page, credentials);
    await consentLink(page).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(notice.title);
    expect(context.pages()).toHaveLength(1);

    await page.goBack();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByLabel("User ID")).toHaveValue(credentials.username);
    await expect(page.getByLabel("Email")).toHaveValue(credentials.email);
    await expect(page.getByLabel("Date of birth")).toHaveValue(credentials.dateOfBirth);
    await expect(consentBox(page)).toBeChecked();
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  });

  for (const scheme of SCHEMES) {
    test.describe(scheme, () => {
      test.use({ colorScheme: scheme });

      test(`${scheme}: the consent error has no serious axe violation and nothing scrolls sideways at 320 px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await openRegister(page);
        await expectSchemeApplied(page, scheme);
        await fillWithoutConsent(page);
        await createButton(page).click();
        await expect(formAlert(page)).toBeVisible();
        const blocking = blockingViolations(await scanPage(page));
        expect(blocking, describeViolations(blocking)).toEqual([]);
        expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
      });
    });
  }
});

test.describe("the privacy notice, signed out", () => {
  test.use({ storageState: GUEST_STATE });

  test("AC-6 the server's HTML holds the draft warning, the version and the sections; it sets no cookie", async ({
    request,
  }) => {
    const response = await request.get("/privacy", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()["set-cookie"]).toBeUndefined();
    const html = await response.text();
    for (const text of [
      notice.draft,
      notice.testVersion,
      CONSENT_VERSION,
      "better-auth.session_token",
      "sidebar_state",
      "Singapore",
    ]) {
      expect(html, text).toContain(text);
    }
    for (const title of Object.values(notice.sections)) expect(html).toContain(title);
  });

  test("AC-6 reads no third-party resource, has no form, and links to sign-up and log-in", async ({
    page,
    baseURL,
  }) => {
    const origins = new Set<string>();
    page.on("request", (request) => origins.add(new URL(request.url()).origin));
    await page.goto("/privacy");
    await waitForAppReady(page);

    await expect(page).toHaveTitle("Privacy notice | Nutrelia");
    await expect(page.getByRole("note")).toContainText(notice.draft);
    await expect(page.getByRole("alert").filter({ hasText: notice.draft })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 2 })).toHaveText(
      Object.values(notice.sections),
    );
    await expect(page.locator("form")).toHaveCount(0);
    await expect(
      page.getByRole("main").getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/register");
    await expect(page.getByRole("main").getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect([...origins]).toEqual([new URL(baseURL ?? "").origin]);
    expect(await page.context().cookies()).toEqual([]);
  });

  for (const scheme of SCHEMES) {
    test.describe(scheme, () => {
      test.use({ colorScheme: scheme });

      test(`${scheme}: the notice has no serious axe violation and nothing scrolls sideways at 320 px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto("/privacy");
        await waitForAppReady(page);
        await expectSchemeApplied(page, scheme);
        const blocking = blockingViolations(await scanPage(page));
        expect(blocking, describeViolations(blocking)).toEqual([]);
        expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
      });
    });
  }
});

test.describe("the privacy notice, signed in", () => {
  test("AC-6 is the same notice without the two links for a visitor", async ({ page }) => {
    await page.goto("/privacy");
    await waitForAppReady(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(notice.title);
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Log in" })).toHaveCount(0);
  });
});
