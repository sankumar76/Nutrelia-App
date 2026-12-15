import { expect, type APIRequestContext } from "@playwright/test";
import type { RouteEntry } from "../routes";

/**
 * Deny by default (SEC-02): a guest asking for a row marked `auth: true` is sent to
 * `/login?next=<the path>` with a 307 and gets no page content. Run it on a context with no
 * cookies. A new screen that forgets its session guard, or a row marked `auth: true` that is
 * really public, fails here by name. Kept apart from `registry.ts` because that file is also
 * imported by Vitest, which must not load Playwright's `expect`.
 */
export async function expectGuestTurnedAway(
  request: APIRequestContext,
  route: RouteEntry,
): Promise<void> {
  const response = await request.get(route.path, { maxRedirects: 0 });
  const where = `${route.name} (${route.path}) for a guest`;
  expect(response.status(), `${where}: HTTP status`).toBe(307);
  expect(response.headers()["location"], `${where}: redirect target`).toBe(
    `/login?next=${route.path}`,
  );
}
