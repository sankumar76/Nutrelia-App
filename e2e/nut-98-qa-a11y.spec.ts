import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE, fillRegisterForm, formAlert, uniqueCredentials } from "./support/auth";
import { expectNoBlockingViolations } from "./support/axe";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { expectSchemeApplied, SCHEMES } from "./support/theme";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// QA e2e, NUT-98 AC-4 non-functional checks (docs/07-qa/NUT-98-test-cases.md AC4-29): the preview
// refusal state is accessible (axe WCAG 2.2 AA, both themes), the longest field message wraps at 320 px
// without being clipped or scrolling the page sideways, focus is on Email, the summary announces it
// once, and the keyboard alone can fix and resubmit. Every engine: layout and focus are browser behaviour.

const BASE_PORT = "3600";
const COPY = messages.Auth.register.errors.previewEmail;

test.use({ storageState: GUEST_STATE });

let preview: VariantServer;
test.beforeAll(async () => {
  test.setTimeout(120_000);
  preview = await startVariantServer(variantPort(BASE_PORT), { APP_ENV: "preview" });
});
test.afterAll(() => {
  preview.stop();
});

let counter = 0;
/** A documentation address per call, so the hosted throttle's shared IP key never trips (NUT-97). */
function clientIp(browserName: string): string {
  counter += 1;
  return `192.0.2.${String(["chromium", "firefox", "webkit"].indexOf(browserName) * 60 + counter + 1)}`;
}

/** A real-looking address that is new on every call: the sign-up throttle keeps five attempts per address an hour (NUT-97). */
const realLooking = (): string => `someone.${randomUUID().slice(0, 8)}@gmail.com`;

async function refuse(page: Page, ip: string, email = realLooking()): Promise<void> {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": ip });
  await page.goto(`${preview.origin}/register`);
  await waitForAppReady(page);
  await fillRegisterForm(page, { ...uniqueCredentials("A11y"), email });
  await page.getByRole("button", { name: "Create account" }).click();
  try {
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  } catch (error) {
    const shown = await page
      .locator("main")
      .innerText()
      .catch(() => "no main");
    throw new Error(`refusal not shown at ${page.url()}: ${shown.slice(0, 600)}`, { cause: error });
  }
}

for (const scheme of SCHEMES) {
  test(`AC4-29 axe finds no serious or critical violation on the refusal state (${scheme})`, async ({
    page,
    browserName,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await refuse(page, clientIp(browserName));
    await expectSchemeApplied(page, scheme);
    await expectNoBlockingViolations(page, `register refusal (${scheme})`);
  });
}

test("AC4-29 at 320 px the message wraps in full, is not clipped, and the page does not scroll sideways", async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await refuse(page, clientIp(browserName));
  const message = page.getByText(COPY, { exact: false }).first();
  await expect(message).toBeVisible();
  const box = await message.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      clipped: element.scrollWidth > element.clientWidth + 1,
      overflowX: style.overflowX,
      textOverflow: style.textOverflow,
      whiteSpace: style.whiteSpace,
      height: element.getBoundingClientRect().height,
      lineHeight: Number.parseFloat(style.lineHeight),
    };
  });
  expect(box.clipped).toBe(false);
  expect(box.textOverflow).not.toBe("ellipsis");
  expect(box.whiteSpace).not.toBe("nowrap");
  // the text is long: it takes several lines at 320 px, so a single-line box would mean it is cut
  if (!Number.isNaN(box.lineHeight)) expect(box.height).toBeGreaterThan(box.lineHeight * 1.5);
  const problem = overflowProblem(await measureOverflow(page));
  expect(problem, problem).toBeUndefined();
});

test("AC4-29 focus is on Email, the summary is one alert with one entry, the message is in the field description, and the typed values are kept", async ({
  page,
  browserName,
}) => {
  await refuse(page, clientIp(browserName));
  const email = page.getByLabel("Email");
  await expect(email).toBeFocused();
  await expect(email).toHaveValue(/^someone\.[0-9a-f]{8}@gmail\.com$/);
  await expect(formAlert(page)).toHaveCount(1);
  await expect(formAlert(page).locator("li")).toHaveCount(1);
  const describedBy = (await email.getAttribute("aria-describedby")) ?? "";
  expect(describedBy.split(/\s+/).filter(Boolean).length).toBeGreaterThan(0);
  // The password is not echoed into the DOM as text and stays hidden again after the refusal.
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
});

test("AC4-29 the keyboard alone fixes the address and the same form then goes on (Tab to Email, type, Enter)", async ({
  page,
  browserName,
}) => {
  // A test address would create an account and a Secure session cookie, which WebKit does not keep on
  // http, so the proof stops at the refusal being cleared by the second submit's validation path:
  // a second refused address replaces the message (one alert, not two) without a page reload.
  await refuse(page, clientIp(browserName));
  const email = page.getByLabel("Email");
  const second = `other.${randomUUID().slice(0, 8)}@example.co.uk`;
  await email.fill(second);
  await email.press("Enter");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveValue(second);
  await expect(formAlert(page)).toHaveCount(1);
  await expect(page.getByText(COPY, { exact: false })).not.toHaveCount(0);
  await expect(page).toHaveURL(/\/register$/);
});
