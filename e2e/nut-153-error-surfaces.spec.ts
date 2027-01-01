import { expect, test } from "@playwright/test";
import text from "../src/messages/error-page.en.json" with { type: "json" };
import { expectNoBlockingViolations } from "./support/axe";

// NUT-153 AC-7 (#45): the deliberate failure route. It answers 500, the root `error.tsx` renders,
// and nothing about the fault or the request is shown. The request-only check runs once, on
// Chromium (architecture section 9.2 tactic 2); the page itself is checked on every engine. The
// closed pages of AC-9 are in `nut-13-qa-gate.spec.ts` and `nut-15-qa-routes.spec.ts`.

const HIDDEN = ["DEV_FAIL_PROBE", "node_modules", "    at ", "page.tsx"];

test("AC-7 /dev/fail answers 500 with no fault detail in the body", async ({
  request,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "request-only: run once");
  const response = await request.get("/dev/fail");
  expect(response.status()).toBe(500);
  const requestId = response.headers()["x-request-id"];
  expect(requestId).toBeTruthy();
  const body = await response.text();
  for (const leak of [...HIDDEN, String(requestId)]) expect(body).not.toContain(leak);
});

test("AC-7 /dev/fail shows the error page and nothing about the fault", async ({ page }) => {
  const response = await page.goto("/dev/fail");
  expect(response?.status()).toBe(500);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(text.title);
  await expect(page).toHaveTitle(text.documentTitle);
  await expect(page.getByText(text.body)).toBeVisible();
  await expect(page.getByRole("button", { name: text.retry })).toBeVisible();

  const shown = await page.locator("body").innerText();
  const requestId = response?.headers()["x-request-id"] ?? "";
  expect(requestId).not.toBe("");
  for (const leak of ["DEV_FAIL_PROBE", requestId, "digest"]) expect(shown).not.toContain(leak);
  await expectNoBlockingViolations(page, "/dev/fail error page");
});
