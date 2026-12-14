import { expect, test } from "@playwright/test";
import { ROUTES } from "./routes";
import { GUEST_STATE } from "./support/auth";
import { expectGuestTurnedAway } from "./support/guest";

// NUT-16 SEC-02 (OWASP A01): every registry row marked `auth: true` turns a signed-out visitor
// away. The rows come from e2e/routes.ts, so a new signed-in screen is checked by adding its row
// and nothing here. Browser-independent (plain HTTP), so it needs no engine matrix.

test.use({ storageState: GUEST_STATE });

const SIGNED_IN_ROWS = ROUTES.filter((route) => route.auth);

test.describe("SEC-02 a guest is turned away from every signed-in row", () => {
  test("the registry has signed-in rows to check", () => {
    expect(SIGNED_IN_ROWS.length).toBeGreaterThan(0);
  });

  for (const route of SIGNED_IN_ROWS) {
    test(`${route.name}: 307 to /login?next=${route.path}`, async ({ request }) => {
      await expectGuestTurnedAway(request, route);
    });
  }
});

test.describe("SEC-02 the check can fail (negative)", () => {
  test("a row marked signed-in that is really public is reported", async ({ request }) => {
    await expect(
      expectGuestTurnedAway(request, { name: "Open page", path: "/api/live", auth: true }),
    ).rejects.toThrow(/Open page \(\/api\/live\) for a guest: HTTP status/);
  });

  test("a guest redirected somewhere other than Log in is reported", async ({ request }) => {
    // "/" is sent to a dated Diary path, not to /login.
    await expect(
      expectGuestTurnedAway(request, { name: "Home", path: "/", auth: true }),
    ).rejects.toThrow(/Home \(\/\) for a guest: redirect target/);
  });
});
