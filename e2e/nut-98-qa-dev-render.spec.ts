import { expect, test } from "@playwright/test";
import { E2E_DEV_PAGES_KEY } from "./support/dev-pages-key";
import { recentUtc } from "./support/outbox-db";
import { createScratch, type Scratch } from "./support/qa-nut13";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";

// QA e2e, NUT-98 AC-3 and AC-6 on every engine (docs/07-qa/NUT-98-test-cases.md AC3-11, AC3-12, AC6-18,
// AC6-20): on a preview server with a key, the browser's own Basic prompt handling shows the mailbox,
// and the mailbox lists only recent rows to test addresses. Rendering and credentials are browser
// behaviour, so this runs on Chromium, Firefox and WebKit.

const BASE_PORT = "3520";
const SHOWN = "QA98 shown synthetic recent";
const HIDDEN_REAL = "QA98 hidden real-looking recent";
const HIDDEN_OLD = "QA98 hidden synthetic old";
const SHOWN_SINK = "QA98 shown sink recent";

let server: VariantServer;
let scratch: Scratch | undefined;

test.beforeAll(async () => {
  test.setTimeout(120_000);
  // DEF-044: a scratch database per worker (migrated, so the outbox starts empty); the other NUT-98 QA
  // spec writes the same table and, on the shared database, cleared these rows mid-run.
  scratch = await createScratch();
  server = await startVariantServer(variantPort(BASE_PORT), {
    APP_ENV: "preview",
    DEV_PAGES_KEY: E2E_DEV_PAGES_KEY,
    DATABASE_URL: scratch.url,
    DATABASE_URL_UNPOOLED: scratch.url,
  });
  await scratch.seed([
    { to: "ana@example.test", subject: SHOWN, text: "body", createdAt: recentUtc(0, 2) },
    { to: "someone@gmail.com", subject: HIDDEN_REAL, text: "body", createdAt: recentUtc(0, 3) },
    {
      to: "ana@example.test",
      subject: HIDDEN_OLD,
      text: "body",
      createdAt: new Date(Date.now() - 8 * 86_400_000),
    },
    {
      to: "Delivered+Qa98@Resend.DEV",
      subject: SHOWN_SINK,
      text: "body",
      createdAt: recentUtc(0, 4),
    },
  ]);
});
test.afterAll(async () => {
  test.setTimeout(120_000);
  // Same guard as the gate spec: on a skipped engine nothing was started.
  (server as VariantServer | undefined)?.stop();
  await scratch?.drop();
});

test("AC6-18 without the key the browser gets the prompt: no page, no heading, no row", async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const response = await page.goto(`${server.origin}/dev/outbox`).catch(() => null);
  // Chromium and WebKit report the 401 document; Firefox may show its prompt and give no response object.
  if (response !== null) expect(response.status()).toBe(401);
  await expect(page.getByText(SHOWN)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  await context.close();
});

test("AC6-18 a wrong key keeps the prompt (401), never the page", async ({ browser }) => {
  const context = await browser.newContext({
    httpCredentials: {
      username: "qa",
      password: `${E2E_DEV_PAGES_KEY}-wrong`,
      origin: server.origin,
    },
  });
  const page = await context.newPage();
  const response = await page.goto(`${server.origin}/dev/outbox`).catch(() => null);
  if (response !== null) expect(response.status()).toBe(401);
  await expect(page.getByText(SHOWN)).toHaveCount(0);
  await context.close();
});

test("AC3-11 with the key the mailbox lists the test rows and hides the real-looking and the old row", async ({
  browser,
}) => {
  const context = await browser.newContext({
    httpCredentials: { username: "qa", password: E2E_DEV_PAGES_KEY, origin: server.origin },
  });
  const page = await context.newPage();
  const response = await page.goto(`${server.origin}/dev/outbox`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(SHOWN, { exact: true })).toBeVisible();
  await expect(page.getByText(SHOWN_SINK, { exact: true })).toBeVisible();
  await expect(page.getByText(HIDDEN_REAL)).toHaveCount(0);
  await expect(page.getByText(HIDDEN_OLD)).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toContain("someone@gmail.com");
  expect(html).not.toContain(E2E_DEV_PAGES_KEY);
  await context.close();
});

test("AC3-12 a later client-side navigation keeps working with the credentials (no second prompt, no 401 on /dev/components)", async ({
  browser,
}) => {
  const context = await browser.newContext({
    httpCredentials: { username: "qa", password: E2E_DEV_PAGES_KEY, origin: server.origin },
  });
  const page = await context.newPage();
  expect((await page.goto(`${server.origin}/dev/outbox`))?.status()).toBe(200);
  expect((await page.goto(`${server.origin}/dev/components`))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.close();
});
