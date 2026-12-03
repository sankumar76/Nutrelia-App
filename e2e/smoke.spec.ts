import { expect, test } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };

test.describe("smoke (AC-3)", () => {
  test("AC-3: the home page loads with HTTP 200 and shows the app name", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.Home.title);
    await expect(page).toHaveTitle(messages.App.name);
  });
});
