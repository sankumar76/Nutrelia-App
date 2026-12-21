import { expect, test } from "@playwright/test";
import { GUEST_STATE } from "./support/auth";

// QA (NUT-97) X-10: the throttle lives in the Server Actions, so a request that reaches Better Auth's
// own HTTP routes would skip it. There is no `/api/auth` route handler in the app (only /api/live and
// /api/health), so the routes must answer 404 whatever the body: nothing to throttle, nothing to
// bypass. If this ever returns anything but 404, escalate to the architect (test-cases X-10).

test.use({ storageState: GUEST_STATE });

const ROUTES = [
  "/api/auth/sign-in/email",
  "/api/auth/sign-in/username",
  "/api/auth/sign-up/email",
  "/api/auth/get-session",
];

test.describe("X-10 Better Auth's own routes are not reachable", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "HTTP checks run once, on Chromium");
  });

  for (const path of ROUTES) {
    test(`POST ${path} answers 404 and nothing is written`, async ({ request }) => {
      const response = await request.post(path, {
        data: { email: "nobody@example.test", username: "nobody", password: "Wr0ng-password 1" },
        failOnStatusCode: false,
      });
      expect(response.status()).toBe(404);
      expect(response.headers()["set-cookie"]).toBeUndefined();
    });
  }
});
