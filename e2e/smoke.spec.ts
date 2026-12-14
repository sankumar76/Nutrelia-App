import { expect, test } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };

test.describe("smoke (AC-3)", () => {
  test("AC-3: the home page loads with HTTP 200 and opens today's Diary (NUT-15 AC-4)", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    // `/` redirects to `/diary/<today>`; the H1 is the date and the tab title names the app.
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /^\d{1,2} [A-Z][a-z]{2} \d{4}$/,
    );
    const title = await page.title();
    expect(title).toMatch(/^Diary: \d{1,2} [A-Z][a-z]{2} \d{4} \| /);
    expect(title.endsWith(messages.App.name)).toBe(true);
  });
});
