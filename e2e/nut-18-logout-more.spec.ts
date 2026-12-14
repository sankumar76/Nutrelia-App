import { expect, test } from "@playwright/test";
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  isSessionCookie,
  loginThroughForm,
  uniqueCredentials,
  type Credentials,
} from "./support/auth";
import { DIARY_URL, registerElsewhere } from "./support/nut-18";
import { bottomBar, sideMenu } from "./support/shell";
import { WIDTHS } from "./support/viewports";

// NUT-18 / STORY-02.02 in a real browser on a production build, part 2: log out (AC-6) and the More
// page and the user card (AC-7).

test.use({ storageState: GUEST_STATE });

/** Credentials of a User ID with upper-case letters, registered once for the file. */
let user: Credentials;

test.beforeAll(async ({ browser, baseURL }) => {
  user = { ...uniqueCredentials("Login"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
});

test.describe("AC-6 log out", () => {
  test("from More on a phone: the session row goes, the cookie is cleared, the person is on /login, Back does not show the Diary", async ({
    page,
    request,
    baseURL,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await loginThroughForm(page, user.username, user.password);
    await page.getByRole("link", { name: "More" }).click();
    await expect(page).toHaveURL(/\/more$/);
    const before = (await page.context().cookies()).find((cookie) => isSessionCookie(cookie.name));
    expect(before).toBeDefined();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    const after = (await page.context().cookies()).filter((cookie) => isSessionCookie(cookie.name));
    expect(after).toEqual([]);

    // The old cookie is dead on the server too: the session row was deleted.
    const replay = await request.get(`${baseURL ?? ""}/diary`, {
      headers: { cookie: `${before?.name ?? ""}=${before?.value ?? ""}` },
      maxRedirects: 0,
    });
    expect(replay.status()).toBe(307);
    expect(replay.headers()["location"]).toBe("/login?next=/diary");

    // Back must not show the Diary or More, in any browser.
    await page.goBack();
    await expect(page).toHaveURL(/\/login(\?next=\/more)?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Log in");
    await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
  });

  test("from the user card on a wide screen", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    await sideMenu(page).getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(
      (await page.context().cookies()).filter((cookie) => isSessionCookie(cookie.name)),
    ).toEqual([]);
  });

  test("a second tab with a stale page lands on /login too, with no error", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    const second = await page.context().newPage();
    await second.setViewportSize(WIDTHS.site1440);
    await second.goto("/diary");
    await waitForAppReady(second);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await second.getByRole("button", { name: "Log out" }).click();
    await expect(second).toHaveURL(/\/login(\?next=.*)?$/);
    await expect(second.getByRole("heading", { level: 1 })).toHaveText("Log in");
  });

  test("is a POST: a GET to the sign-out paths does nothing and /api/auth does not exist", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    for (const path of [
      "/api/auth/sign-out",
      "/api/auth/sign-in/email",
      "/api/auth/sign-in/username",
    ]) {
      expect((await request.get(`${baseURL ?? ""}${path}`)).status()).toBe(404);
      expect(
        (
          await request.post(`${baseURL ?? ""}${path}`, {
            data: {},
            headers: { origin: "https://evil.example" },
          })
        ).status(),
      ).toBe(404);
    }
    await page.goto("/diary");
    await expect(page).toHaveURL(DIARY_URL);
  });
});

test.describe("AC-7 More tab, /more and the user card", () => {
  test("phone: the bottom bar has Diary and More, More opens /more and is the current tab there", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.phone360);
    await loginThroughForm(page, user.username, user.password);
    const bar = bottomBar(page);
    await expect(bar.getByRole("link")).toHaveText(["Diary", "More"]);
    await expect(bar.getByRole("link", { name: "Diary" })).toHaveAttribute("aria-current", "page");

    await bar.getByRole("link", { name: "More" }).click();
    await expect(page).toHaveURL(/\/more$/);
    await expect(page).toHaveTitle("More | Nutrelia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("More");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(bar.getByRole("link", { name: "More" })).toHaveAttribute("aria-current", "page");
    await expect(bar.locator('[aria-current="page"]')).toHaveCount(1);

    const list = page.locator("main ul");
    await expect(list.locator("li")).toHaveText(["Log out"]);
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(1);
    const box = await page.getByRole("button", { name: "Log out" }).boundingBox();
    expect(Math.round(box?.height ?? 0)).toBeGreaterThanOrEqual(44);
    await expect(page.locator('[data-slot="sidebar"]')).toBeHidden();
  });

  test("website: /more renders the same list with a 40 px button, the side menu, no bottom bar and no current item", async ({
    page,
  }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    await page.goto("/more");
    await waitForAppReady(page);
    await expect(page).toHaveURL(/\/more$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("More");
    await expect(sideMenu(page)).toBeVisible();
    await expect(bottomBar(page)).toBeHidden();
    await expect(sideMenu(page).locator('[aria-current="page"]')).toHaveCount(0);
    await expect(sideMenu(page).getByRole("link", { name: "More" })).toHaveCount(0);
    const button = page.locator("main").getByRole("button", { name: "Log out" });
    const box = await button.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBe(40);
  });

  test("website: the card shows the name, Signed in and a 32 px Log out", async ({ page }) => {
    await page.setViewportSize(WIDTHS.site1440);
    await loginThroughForm(page, user.username, user.password);
    const card = sideMenu(page).getByRole("button", { name: "Log out" });
    await expect(card).toBeVisible();
    await expect(sideMenu(page)).toContainText("Signed in");
    const box = await card.boundingBox();
    expect(Math.round(box?.height ?? 0)).toBe(32);
  });

  test("tablet rail: Log out is display none (not in the tab order), and appears when the menu is expanded", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize(WIDTHS.tablet768);
    await loginThroughForm(page, user.username, user.password);
    // A display:none element is not in the accessibility tree, so it is found by its text here.
    const logout = sideMenu(page).locator("button", { hasText: "Log out" });
    await expect(logout).toBeHidden();
    // The wrapper around the form (button, form, wrapper) is what the rail hides, so no tab stop is left.
    await expect(logout.locator("xpath=../..")).toHaveCSS("display", "none");

    await page.getByRole("button", { name: "Expand menu" }).click();
    await expect(logout).toBeVisible();
    await logout.focus();
    await expect(logout).toBeFocused();
    if (browserName !== "webkit") {
      // The last stop in the menu's tab order.
      await page.keyboard.press("Tab");
      await expect(logout).not.toBeFocused();
    }
    await page.getByRole("button", { name: "Collapse menu" }).click();
    await expect(logout).toBeHidden();
  });

  test("a guest asking for /more is sent to /login?next=/more", async ({ request, baseURL }) => {
    const response = await request.get(`${baseURL ?? ""}/more`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toBe("/login?next=/more");
    expect(await response.text()).not.toContain("Log out");
  });

  test("an authenticated page is not cacheable, so Back runs the guard again", async ({
    page,
    request,
    baseURL,
  }) => {
    await loginThroughForm(page, user.username, user.password);
    const cookies = await page.context().cookies();
    const header = cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
    for (const path of ["/more", "/diary/2026-11-18"]) {
      const response = await request.get(`${baseURL ?? ""}${path}`, {
        headers: { cookie: header },
      });
      expect(response.headers()["cache-control"]).toMatch(/no-store|no-cache|private/);
    }
  });
});
