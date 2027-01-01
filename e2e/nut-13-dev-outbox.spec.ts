import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import type { RunningServer } from "./support/next-server";
import { recentUtc, shownUtc } from "./support/outbox-db";
import { createScratch, type Scratch } from "./support/qa-nut13";

// NUT-13 AC-4 and AC-5 against a production build: the mailbox page (APP_ENV=ci,
// EMAIL_TRANSPORT=outbox) and the closed gate (resend on ci), each on its own server. These tests
// need to know every row in the table, and every sign-up in the suite mails one (NUT-117), so both
// servers use a scratch database (DEF-044). They share it, so they run in order and in Chromium only.

const SENTINEL_ROW = "SENTINEL_ROW_BODY_6c4e";

// The hooks migrate a database and start servers, which the default 30 s does not always cover.
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.skip(({ browserName }) => browserName !== "chromium");

// Undefined outside Chromium, where the hooks do not run.
let started: Scratch | undefined;

function scratch(): Scratch {
  if (started === undefined) throw new Error("beforeAll did not complete");
  return started;
}

test.beforeAll(async () => {
  started = await createScratch();
});
// Stops the servers it started, then drops the database.
test.afterAll(async () => {
  await started?.drop();
});

test.describe("AC-4 /dev/outbox with the gate open", () => {
  let open: RunningServer | undefined;

  const mailbox = (): string => {
    if (open === undefined) throw new Error("beforeAll did not complete");
    return `${open.baseURL}/dev/outbox`;
  };

  test.beforeAll(async () => {
    open = await scratch().server({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox" });
  });
  test.beforeEach(async () => {
    await scratch().clear();
  });

  test("AC-4 shows No messages yet and no table when the outbox is empty", async ({ page }) => {
    const response = await page.goto(mailbox());
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByText("No messages yet")).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("AC-4 is not indexable and not cached", async ({ page, request }) => {
    const response = await request.get(mailbox());
    expect(response.headers()["cache-control"] ?? "").not.toMatch(/public|s-maxage/);
    await page.goto(mailbox());
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("AC-4 lists newest first with to, subject, time and body, and says it is capped", async ({
    page,
  }) => {
    // Computed once: seed and assertion must name the same day even if the run crosses 00:00 UTC.
    const newest = recentUtc(1, 8);
    await scratch().seed([
      {
        to: "old@example.test",
        subject: "Oldest",
        text: "one",
        createdAt: recentUtc(3, 8),
      },
      {
        to: "new@example.test",
        subject: "Newest",
        text: "three",
        createdAt: newest,
      },
      {
        to: "mid@example.test",
        subject: "Middle",
        text: "two",
        createdAt: recentUtc(2, 8),
      },
    ]);
    await page.goto(mailbox());

    const rows = page.getByRole("row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1)).toContainText("new@example.test");
    await expect(rows.nth(1)).toContainText("Newest");
    await expect(rows.nth(1)).toContainText(shownUtc(newest));
    await expect(rows.nth(2)).toContainText("Middle");
    await expect(rows.nth(3)).toContainText("Oldest");
    await expect(page.getByRole("columnheader")).toHaveText([
      "To",
      "Subject",
      "Sent (UTC)",
      "Message",
    ]);
    await expect(page.getByText("Shows the newest 100 messages at most.")).toBeVisible();
  });

  test("AC-4 links only http and https URLs, with rel noopener noreferrer, and keeps HTML as text", async ({
    page,
  }) => {
    const body = [
      "Open https://example.test/verify?token=abc&x=1.",
      "Also http://example.test/plain",
      "Plain: mailto:ana@example.test www.example.test javascript:alert(1)",
      '<script>window.__xss=1</script><img src=x onerror="window.__xss=1">',
    ].join("\n");
    await scratch().seed([{ to: "ana@example.test", subject: "Links", text: body }]);
    await page.goto(mailbox());

    // Scoped to the table: the app shell adds its own navigation links.
    const links = page.getByRole("table").getByRole("link");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute("href", "https://example.test/verify?token=abc&x=1");
    await expect(links.nth(0)).toHaveAttribute("rel", "noopener noreferrer");
    await expect(links.nth(1)).toHaveAttribute("href", "http://example.test/plain");
    await expect(page.getByText("<script>window.__xss=1</script>", { exact: false })).toBeVisible();
    expect(await page.evaluate((): unknown => Reflect.get(window, "__xss"))).toBeUndefined();
    await expect(page.locator("main script, main img")).toHaveCount(0);
    // Line breaks in the body are kept.
    await expect(page.getByText("Open https://example.test/verify")).toHaveCSS(
      "white-space",
      "pre-wrap",
    );
  });

  test("AC-4 shows the newest 100 of 101 rows", async ({ page }) => {
    await scratch().seed(
      Array.from({ length: 101 }, (_unused, index) => ({
        to: "bulk@example.test",
        subject: `Message ${String(index + 1)}`,
        text: "b",
        createdAt: new Date(recentUtc(2, 0).getTime() + index * 60_000),
      })),
    );
    await page.goto(mailbox());
    await expect(page.getByRole("row")).toHaveCount(101);
    await expect(page.getByRole("row").nth(1)).toContainText("Message 101");
    await expect(page.getByText("Message 1", { exact: true })).toHaveCount(0);
  });

  test("AC-4 has no serious or critical axe violation and no horizontal scroll at 360 px", async ({
    page,
  }) => {
    await scratch().seed([
      {
        to: "ana@example.test",
        subject: "x".repeat(300),
        text: `https://example.test/${"a".repeat(2_000)} ${"w".repeat(5_000)}`,
      },
    ]);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(mailbox());
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(blocking.map((violation) => violation.id)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("AC-5 /dev/outbox with the gate closed", () => {
  let closed: RunningServer;

  test.beforeAll(async () => {
    await scratch().clear();
    await scratch().seed([{ to: "ana@example.test", subject: "Hidden", text: SENTINEL_ROW }]);
    closed = await scratch().server({
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
      EMAIL_FROM: "Nutrelia <noreply@example.test>",
    });
  });

  test("AC-5 answers 404 on the first response, like an unknown URL, without leaking a row", async ({
    request,
    page,
  }) => {
    const mailbox = await request.get(`${closed.baseURL}/dev/outbox`, { maxRedirects: 0 });
    const unknown = await request.get(`${closed.baseURL}/qa-no-such-page`, { maxRedirects: 0 });
    expect(mailbox.status()).toBe(404);
    expect(unknown.status()).toBe(404);
    expect(mailbox.headers()["content-type"]).toBe(unknown.headers()["content-type"]);
    const body = await mailbox.text();
    expect(body).not.toContain(SENTINEL_ROW);
    expect(body).not.toContain("Test mailbox");

    // What a visitor sees: Next.js answers a 404 raised in a page with its client-side shell, so
    // the visible text is compared after the page has booted rather than as raw HTML.
    const seen = async (url: string): Promise<{ title: string; text: string; h1: string }> => {
      await page.goto(url);
      await waitForAppReady(page);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      return {
        title: await page.title(),
        h1: await page.getByRole("heading", { level: 1 }).innerText(),
        text: await page.locator("body").innerText(),
      };
    };
    expect(await seen(`${closed.baseURL}/dev/outbox`)).toEqual(
      await seen(`${closed.baseURL}/qa-no-such-page`),
    );
  });

  test("AC-5 stays closed for variants and for request data that names the preview", async ({
    request,
  }) => {
    const headers = {
      "x-app-env": "preview",
      "x-vercel-env": "preview",
      cookie: "APP_ENV=preview",
    };
    // Each variant must behave like the same variant of an unknown URL. The app redirects a trailing
    // slash (308) for every route, so the first response of `/dev/outbox/` is that redirect and the
    // page it leads to is the 404.
    const variants: readonly (readonly [string, string])[] = [
      ["/dev/outbox/", "/qa-no-such-page/"],
      ["/dev/outbox?env=preview", "/qa-no-such-page?env=preview"],
      ["/dev/outbox/x", "/qa-no-such-page/x"],
    ];
    for (const [path, unknownPath] of variants) {
      const first = await request.get(`${closed.baseURL}${path}`, { maxRedirects: 0, headers });
      const unknown = await request.get(`${closed.baseURL}${unknownPath}`, {
        maxRedirects: 0,
        headers,
      });
      expect(first.status(), path).toBe(unknown.status());
      expect([308, 404], path).toContain(first.status());
      const settled = await request.get(`${closed.baseURL}${path}`, { headers });
      expect(settled.status(), path).toBe(404);
      expect(await settled.text(), path).not.toContain(SENTINEL_ROW);
    }
  });
});
