import { spawn, type ChildProcess } from "node:child_process";
import { expect, test } from "@playwright/test";
import { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET, LOCAL_DATABASE_URL } from "../playwright.config";
import { settleAfterLoad } from "./support/app-ready";
import { addPreviewSession } from "./support/auth";
import { E2E_DEV_PAGES_KEY } from "./support/dev-pages-key";
import { DIARY_PATH } from "./routes";
import { openDiary } from "./support/shell";
import { WIDTHS } from "./support/viewports";

// NUT-15 AC-8: the test-version banner shows in preview only. The preview checks start a second
// server with APP_ENV=preview.

test.describe("AC-8 the test-version banner is absent outside preview", () => {
  test("not shown with APP_ENV=ci", async ({ page }) => {
    await openDiary(page, WIDTHS.site1440);
    await expect(page.getByText("Use made-up names only")).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Test version" })).toHaveCount(0);
  });
});

test.describe("AC-8 the test-version banner with APP_ENV=preview", () => {
  // A second server with a different APP_ENV: run once, not once per browser project.
  test.skip(({ browserName }) => browserName !== "chromium");
  // One worker runs the whole group: each worker would start (and later kill) a server on this
  // port, and a test could lose the server another worker had just stopped.
  test.describe.configure({ mode: "serial" });

  const PORT = process.env["E2E_PREVIEW_PORT"] ?? "3198";
  const ORIGIN = `http://localhost:${PORT}`;
  const BOOT_TIMEOUT_MS = 60_000;
  // The database URL playwright.config.ts gives the main server, so there is one copy of it.
  const DATABASE_URL = process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL;
  let server: ChildProcess | undefined;

  test.beforeAll(async () => {
    test.setTimeout(BOOT_TIMEOUT_MS + 10_000);
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--port", PORT], {
      env: {
        ...process.env,
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "outbox",
        DATABASE_URL,
        DATABASE_URL_UNPOOLED: process.env["DATABASE_URL_UNPOOLED"] ?? DATABASE_URL,
        BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET,
        RATE_LIMIT_HMAC_SECRET: process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET,
        // Required on the preview (NUT-98 AC-6); the labelled e2e key, never a real one.
        DEV_PAGES_KEY: E2E_DEV_PAGES_KEY,
      },
      stdio: "ignore",
    });
    const deadline = Date.now() + BOOT_TIMEOUT_MS;
    for (;;) {
      try {
        const response = await fetch(`${ORIGIN}/api/live`);
        if (response.ok) break;
      } catch {
        // not up yet
      }
      if (Date.now() > deadline) throw new Error("the preview server did not start in time");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  });

  test.afterAll(() => {
    server?.kill();
  });
  test.beforeEach(async ({ context }) => {
    await addPreviewSession(context);
  });

  test("the banner is on every page in the shell and outside it, above the header, and static", async ({
    page,
  }) => {
    for (const path of [DIARY_PATH, "/no-such-page", "/diary/not-a-date"]) {
      await page.setViewportSize(WIDTHS.site1440);
      await page.goto(`${ORIGIN}${path}`);
      const banner = page.getByRole("region", { name: "Test version" });
      await expect(banner, path).toBeVisible();
      await expect(banner, path).toContainText(
        "Use made-up names only. Please do not enter real health details.",
      );
      await expect(banner.getByRole("button")).toHaveCount(0);
    }
  });

  test("on a phone the banner is shown and the page still does not scroll sideways", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await page.goto(`${ORIGIN}${DIARY_PATH}`);
    await settleAfterLoad(page);
    await expect(page.getByRole("region", { name: "Test version" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  });

  test("with the banner, a short page does not scroll and the user card stays inside the window (QLT-02, AC8-05)", async ({
    page,
  }) => {
    for (const size of [WIDTHS.site1440, WIDTHS.tablet768]) {
      await page.setViewportSize(size);
      await page.goto(`${ORIGIN}${DIARY_PATH}`);
      await settleAfterLoad(page);
      await expect(page.getByRole("region", { name: "Test version" })).toBeVisible();
      const geometry = await page.evaluate(() => {
        const footer = document
          .querySelector('[data-slot="sidebar-footer"]')
          ?.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollHeight - window.innerHeight,
          footerBottom: footer?.bottom ?? Number.NaN,
          innerHeight: window.innerHeight,
        };
      });
      expect(geometry.overflow, `${String(size.width)} px`).toBeLessThanOrEqual(0);
      expect(geometry.footerBottom, `${String(size.width)} px`).toBeLessThanOrEqual(
        geometry.innerHeight,
      );
    }
  });
});
