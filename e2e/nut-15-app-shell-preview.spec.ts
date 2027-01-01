import { expect, test } from "@playwright/test";
import { settleAfterLoad } from "./support/app-ready";
import { signInToPreview } from "./support/auth";
import { DIARY_PATH } from "./routes";
import { openDiary } from "./support/shell";
import { startVariantServer, variantPort, type VariantServer } from "./support/variant-server";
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
  // A second server with a different APP_ENV, on Chromium and on WebKit (NUT-153 AC-11: WebKit is
  // signed in through route.fetch / route.fulfill). Firefox is covered by the NUT-15 QA banner spec.
  test.skip(({ browserName }) => browserName === "firefox");
  // One worker runs the whole group, so it starts one server.
  test.describe.configure({ mode: "serial" });

  let preview: VariantServer;
  let ORIGIN = "";

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    preview = await startVariantServer(variantPort(process.env["E2E_PREVIEW_PORT"] ?? "3198"), {
      APP_ENV: "preview",
    });
    ORIGIN = preview.origin;
  });

  test.afterAll(({ browserName }) => {
    // Firefox skips the group, so it never started a server.
    if (browserName !== "firefox") preview.stop();
  });
  test.beforeEach(async ({ context, browserName }) => {
    await signInToPreview(context, ORIGIN, browserName);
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
