import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE, fillRegisterForm, uniqueCredentials } from "./support/auth";
import { devPagesHeaders } from "./support/dev-pages-key";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";
import { mailCount, useOwnClientIp, verificationPath } from "./support/verification";

// NUT-117 QA, check P-13 (NUT-98 AC-3 and AC-5) emulated on a local preview build: a test address
// gets one mail, listed in /dev/outbox behind the developer key, whose link confirms; a real-looking
// address gets nothing. The hosted check stays with the delivery lead. One engine: server behaviour.

const BASE_PORT = "3480";

test.use({ storageState: GUEST_STATE });
test.skip(({ browserName }) => browserName !== "chromium", "server behaviour: once, on Chromium");

let preview: VariantServer | undefined;

test.beforeAll(async ({ browserName }) => {
  if (browserName !== "chromium") return;
  test.setTimeout(120_000);
  preview = await startVariantServer(variantPort(BASE_PORT), { APP_ENV: "preview" });
});
test.afterAll(() => {
  preview?.stop();
});

test("P13-05 a test address gets one mail, listed behind the key, and its link confirms", async ({
  page,
  context,
  browser,
}) => {
  const origin = preview?.origin ?? "";
  await useOwnClientIp(context);
  const id = randomBytes(5).toString("hex");
  const credentials = { ...uniqueCredentials("p117"), email: `p117.${id}@example.com` };
  await page.goto(`${origin}/register`);
  await waitForAppReady(page);
  await fillRegisterForm(page, credentials);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.Auth.verification.checkEmail.title,
  );
  const path = await verificationPath(credentials.email);
  expect(await mailCount(credentials.email)).toBe(1);

  const tester = await browser.newContext({
    storageState: GUEST_STATE,
    extraHTTPHeaders: devPagesHeaders(),
  });
  try {
    const mailbox = await tester.newPage();
    await mailbox.goto(`${origin}/dev/outbox`);
    await expect(mailbox.getByText(credentials.email)).toHaveCount(1);
    await expect(mailbox.getByText(path, { exact: false }).first()).toBeVisible();
  } finally {
    await tester.close();
  }

  await page.goto(`${origin}${path}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.Auth.verification.confirmed.title,
  );
});

test("P13-05 a real-looking address is refused and writes nothing to the mailbox", async ({
  page,
  context,
}) => {
  const origin = preview?.origin ?? "";
  await useOwnClientIp(context);
  const email = `p117.${randomBytes(5).toString("hex")}@gmail.com`;
  await page.goto(`${origin}/register`);
  await waitForAppReady(page);
  await fillRegisterForm(page, { ...uniqueCredentials("p117g"), email });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(messages.Auth.register.errors.previewEmail).first()).toBeVisible();
  expect(await mailCount(email)).toBe(0);
});
