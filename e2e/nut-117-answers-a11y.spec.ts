import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import {
  fillRegisterForm,
  GUEST_STATE,
  loginThroughForm,
  openRegister,
  signUpThroughForm,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import { verificationPath } from "./support/verification";

// NUT-117: the uniform sign-up answer on the wire (AC-1) and the axe scans of every verification
// state in light and dark (AC-8, AC-10).

const t = messages.Auth.verification;

test.use({ storageState: GUEST_STATE });

/** Headers that differ between any two requests: the clock, the request ID and the CSP nonce. */
const PER_REQUEST = new Set(["date", "x-request-id", "content-security-policy"]);

/** What the browser got back, read at once: the body is gone after the next navigation. */
interface Answer {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: string;
}

async function submitAndCapture(page: Page, credentials: Credentials): Promise<Answer> {
  await openRegister(page);
  await fillRegisterForm(page, credentials);
  const answer = page.waitForResponse(
    (response) => response.request().headers()["next-action"] !== undefined,
  );
  await page.getByRole("button", { name: "Create account" }).click();
  const response = await answer;
  return {
    status: response.status(),
    headers: await response.allHeaders(),
    body: await response.text(),
  };
}

const comparable = (headers: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(headers).filter(([name]) => !PER_REQUEST.has(name)));

test.describe("AC-1 the answer on the wire", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "request-only: once, on Chromium");

  test("is byte for byte the same for a new and an existing address, with no cookie", async ({
    page,
    context,
  }) => {
    const first = uniqueCredentials("u117");
    const created = await submitAndCapture(page, first);
    const duplicate = await submitAndCapture(page, {
      ...uniqueCredentials("u117d"),
      email: first.email,
    });
    expect(duplicate.status).toBe(created.status);
    expect(duplicate.body).toBe(created.body);
    expect(comparable(duplicate.headers)).toEqual(comparable(created.headers));
    expect(created.headers["set-cookie"]).toBeUndefined();
    expect(await context.cookies()).toEqual([]);
  });
});

async function expectNoBlockingViolation(page: Page): Promise<void> {
  const violations = blockingViolations(await scanPage(page));
  expect(violations, describeViolations(violations)).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`axe in ${colorScheme}`, () => {
    test.use({ colorScheme });

    test("Check your email, confirmed, expired, send a new link and the banner", async ({
      page,
    }) => {
      // Scoped exception (DEF-045, NUT-255): one axe walk, about 32 s on Firefox with two workers.
      test.slow();
      const credentials = uniqueCredentials("a117");
      await signUpThroughForm(page, credentials);
      await expectNoBlockingViolation(page);

      const path = await verificationPath(credentials.email);
      await loginThroughForm(page, credentials.username, credentials.password);
      // A CSS locator, not getByRole("region"): Firefox's content process crashes when a getByRole
      // region query runs between two axe scans in the same tab (issue #169). The region's role and
      // name are asserted in nut-117-banner.spec.ts and the Diary page test.
      await expect(page.locator('[data-slot="unverified-banner"]')).toBeVisible();
      await expectNoBlockingViolation(page);

      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.confirmed.title);
      await expectNoBlockingViolation(page);

      await page.goto("about:blank");
      await page.goto("/verify-email#token=a.b.c");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.expired.title);
      await expectNoBlockingViolation(page);

      await page.getByRole("button", { name: t.expired.action }).click();
      await waitForAppReady(page);
      await expectNoBlockingViolation(page);
    });
  });
}
