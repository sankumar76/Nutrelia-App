import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";
import { waitForAppReady } from "./support/app-ready";
import { GUEST_STATE, formAlert, openLogin, openRegister } from "./support/auth";
import { acceptConsent } from "./support/consent";

// QA for NUT-116 AC-1 against the built app, beyond the developer's four paths: every row of the
// route registry, as a guest and as the signed-in user, every method, a Server Action POST made by a
// real browser, a client-router (RSC) request, and the rule that the ID is never visible to a person.
// Request-only checks run once, on Chromium (architecture section 9.2 tactic 2); the browser checks
// below run on every engine.

const WELL_FORMED = /^[A-Za-z0-9:_-]{8,128}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const EXTRA_PATHS = [
  "/api/live",
  "/api/health",
  "/dev/components",
  "/dev/outbox",
  "/qa-missing-116",
  "/diary/%zz",
  "/%E0%A4%A",
  "/a/b/c/d/e/f",
];

test.describe("QA-E1 every registry route and extra path answers with an ID (AC-1)", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  for (const [label, storageState] of [
    ["a guest", GUEST_STATE],
    ["the signed-in user", undefined],
  ] as const) {
    test.describe(label, () => {
      if (storageState !== undefined) test.use({ storageState });

      test("pages, redirects, 404s and handlers each carry a well-formed x-request-id, all different", async ({
        request,
      }) => {
        const seen = new Set<string>();
        const paths = [...ROUTES.map((route) => route.path), ...EXTRA_PATHS];
        for (const path of paths) {
          const response = await request.get(path, { maxRedirects: 0 });
          const id = response.headers()["x-request-id"];
          expect(id, `${path} (${String(response.status())})`).toMatch(WELL_FORMED);
          expect(seen.has(id ?? ""), `${path}: an ID was reused`).toBe(false);
          seen.add(id ?? "");
        }
        expect(seen.size).toBe(paths.length);
      });
    });
  }

  test.describe("other methods and request kinds", () => {
    test.use({ storageState: GUEST_STATE });

    for (const method of ["HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"]) {
      test(`${method.toUpperCase()} on a page and on a route handler carries an ID`, async ({
        request,
      }) => {
        for (const path of ["/login", "/api/live", "/qa-missing-116"]) {
          const response = await request.fetch(path, { method, maxRedirects: 0 });
          expect(
            response.headers()["x-request-id"],
            `${method} ${path} (${String(response.status())})`,
          ).toMatch(WELL_FORMED);
        }
      });
    }

    test("a client-router request (RSC) and a prefetch carry an ID", async ({ request }) => {
      for (const headers of [
        { RSC: "1" },
        { RSC: "1", "Next-Router-Prefetch": "1" },
        { Purpose: "prefetch" },
      ]) {
        const response = await request.get("/login?_rsc=qa116", { headers, maxRedirects: 0 });
        expect(response.headers()["x-request-id"]).toMatch(WELL_FORMED);
      }
    });

    test("a client x-request-id or x-vercel-id is never trusted or echoed (R4): the ID is a generated UUID", async ({
      request,
    }) => {
      for (const hostile of [
        "a".repeat(8),
        "client-chosen-id-0001",
        "x".repeat(200),
        "bad value;with=junk",
      ]) {
        const response = await request.get("/login", {
          headers: { "x-request-id": hostile, "x-vercel-id": hostile },
          maxRedirects: 0,
        });
        const id = response.headers()["x-request-id"];
        expect(id).toMatch(UUID);
        expect(id).not.toBe(hostile);
        const body = await response.text();
        expect(body).not.toContain(hostile);
      }
    });

    test("the header is on the response only: no Set-Cookie, Location or Link carries it", async ({
      request,
    }) => {
      const response = await request.get("/dashboard-missing", { maxRedirects: 0 });
      const id = response.headers()["x-request-id"];
      expect(id).toMatch(WELL_FORMED);
      for (const [name, value] of Object.entries(response.headers())) {
        if (name === "x-request-id") continue;
        expect(value, `header ${name}`).not.toContain(id ?? "?");
      }
    });
  });
});

test.describe("QA-E2 a Server Action answers with an ID that no one sees (AC-1, ux-spec 4.8.1)", () => {
  test.use({ storageState: GUEST_STATE });

  test("a failed log-in: the action POST has an x-request-id, and neither the page nor its attributes show it", async ({
    page,
  }) => {
    await openLogin(page);
    await page.getByLabel("User ID or email").fill("qa116-nobody");
    await page.getByLabel("Password", { exact: true }).fill("qa116-wrong-password-0001");
    const posted = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/login",
    );
    await page.getByRole("button", { name: "Log in" }).click();
    const response = await posted;
    const id = response.headers()["x-request-id"];
    expect(id).toMatch(WELL_FORMED);

    await expect(formAlert(page)).toBeVisible();
    await waitForAppReady(page);
    const html = await page.content();
    expect(html).not.toContain(id ?? "?");
    expect(await page.locator("body").innerText()).not.toContain(id ?? "?");
    // The accessible name and description of the alert, and the document title, too.
    expect(await page.title()).not.toContain(id ?? "?");
    const alertText = (await formAlert(page).innerText()).toLowerCase();
    expect(alertText).not.toMatch(/request id|reference|trace|x-request/);
  });

  test("a refused register (validation): the action POST has an ID and the form text has none", async ({
    page,
  }) => {
    await openRegister(page);
    await page.getByLabel("User ID").fill("qa116_user");
    await page.getByLabel("Email").fill("qa116.user@example.test");
    await page.getByLabel("Date of birth").fill("2015-01-01"); // under 18: refused
    await page.getByLabel("Password", { exact: true }).fill("Tr0ub4dor&3 horse");
    await acceptConsent(page);
    const posted = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/register",
    );
    await page.getByRole("button", { name: "Create account" }).click();
    const id = (await posted).headers()["x-request-id"];
    expect(id).toMatch(WELL_FORMED);
    await expect(formAlert(page)).toBeVisible();
    expect(await page.content()).not.toContain(id ?? "?");
  });

  test("two actions in one page get two IDs", async ({ page }) => {
    await openLogin(page);
    const ids: string[] = [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await page.getByLabel("User ID or email").fill(`qa116-nobody-${String(attempt)}`);
      await page.getByLabel("Password", { exact: true }).fill("qa116-wrong-password-0001");
      const posted = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" && new URL(response.url()).pathname === "/login",
      );
      await page.getByRole("button", { name: "Log in" }).click();
      ids.push((await posted).headers()["x-request-id"] ?? "");
      await expect(formAlert(page)).toBeVisible();
    }
    expect(ids[0]).toMatch(WELL_FORMED);
    expect(ids[1]).toMatch(WELL_FORMED);
    expect(ids[0]).not.toBe(ids[1]);
  });
});
