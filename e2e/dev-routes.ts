// Every route under `src/app/dev/` (NUT-98 AC-6, architecture section 8 "Developer pages: Tests").
// The `/dev/*` key gate is one check in `src/proxy.ts`, so a new developer page is covered without
// any per-page code, but only the routes listed here get the three-step e2e (no credentials, a wrong
// key, the right key). `tests/config/dev-routes-guard.test.ts` fails when a directory under
// `src/app/dev/` is missing from this list, so a new page cannot ship without its gate test.
//
// Plain data on purpose: no Playwright import, so a Vitest test can read it.

export const DEV_ROUTES: readonly string[] = ["/dev/components", "/dev/fail", "/dev/outbox"];
