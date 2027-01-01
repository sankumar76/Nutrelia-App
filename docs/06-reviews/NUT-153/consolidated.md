# Consolidated review: NUT-153 (error surfaces), PR #185

- **Head reviewed:** `1ee1baaa410b7f185ceb44e4f17bb9c905d6ebdd` (with `master` `66d211c` merged in)
- **Compiled by:** orchestrator, 2027-01-01

## Verdicts

| Reviewer | Verdict | B | C | M | Minor | Info | Report |
|----------|---------|---|---|---|-------|------|--------|
| quality | APPROVE WITH COMMENTS | 0 | 0 | 0 | 5 | 6 | `quality.md` (13806b7) |
| security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 5 | `security.md` (6f69865) |
| standards | APPROVE WITH COMMENTS | 0 | 0 | 0 | 8 | 2 | `standards.md` (1a61312) |
| performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 1 | 1 | `performance.md` (49137d6) |

There are no open Blocker, Critical or Major findings.

## Fix list (one pass)

The list is de-duplicated and sorted by severity, then by area. Every row is Minor. The full text of each finding is in its report.

| # | IDs | File:line | Fix |
|---|-----|-----------|-----|
| F1 | SEC-01, QLT-10 | `src/instrumentation.ts:21`; `src/server/log/log-request-error.ts:15-19` | For a proxy fault, do not pass the client's headers to the logger: `args[2].routeType === "proxy" ? {} : args[1].headers`. The route type is `"proxy"` in Next.js 16.5, not `"middleware"`. Add a unit test for that route type. |
| F2 | QLT-01 | `src/server/security/closed-pages.ts:30-35`; `closed-pages.test.ts:46` | `isBadDiaryDay` tests the raw, still-encoded path, so `/diary/2026%2D11%2D18` answers 404 while rendering the real Diary. Decode the path the same way the route parameter is decoded before testing it, and add a test row for an encoded real date. |
| F3 | QLT-02 | `e2e/support/auth.ts:105` | Set `maxRedirects: 0` on the WebKit sign-in `route.fetch`, so a broken session cannot pass on the login page. |
| F4 | QLT-03, PRF-01 | `src/app/global-error.tsx:49-55` | Stop the copied button classes drifting from the shared `Button`. **Do not move the full classes into a shared module**, because `/register` has about 100 B of budget headroom. Add a unit test that fails when the two diverge. Do not hand-write a file in `components/ui`. |
| F5 | QLT-04 | `tests/acceptance/nut-19/c73-boot.test.ts:181-188` | Restore the "why it fails" assertion (`expectNotBoot(fixture)` or an equivalent) for the static import, require and re-export cases. |
| F6 | STD-01 | `src/server/config/env.ts:9`; `src/sentry.server.config.ts:6-7`; `README.md:20` | Update the three references so they name `instrumentation-node.ts` as the home of the boot check. |
| F7 | STD-02 | `src/proxy.ts:77`; `src/app/global-error.tsx:40`; `e2e/nut-98-dev-gate.spec.ts:75` | Rename `badDay`, `dark` and `open` so the names read as predicates or values (for example `isBadDay`, `isDark`, `closedStatus`). |
| F8 | STD-03 | `src/proxy.ts:36-83` | `proxy()` is 48 lines against the 40-line limit. Extract a helper, or add an inline justification. |
| F9 | STD-04 | `src/server/security/closed-pages.ts:9-10` | Add a test that fails when a `src/app/dev/*` page is missing from the closed-page list. |
| F10 | STD-05 | `tests/support/sentry-boot.ts:68-77` | Replace the three-level nested ternary and remove the fallback that can never run. |
| F11 | STD-06 | PR #185 body | Dev Record: list the rewritten `nut-14` gate assertions, mark the axe, focus and 44 px checks as left to QA, name the 8 e2e specs, and say which checks ran on which commit. |

No code action in this PR:

- **STD-07:** the 12 files edited by script. This is a process finding and goes to the retrospective through the scrum-master. The PR disclosed it and quality found no unrelated change.
- **STD-08:** commit `6148353` does not follow Conventional Commits. The orchestrator sets the squash title by hand at merge: `feat(observability): error surfaces, closed pages and boot-check split (NFR-13) [NUT-153] (#185)`.
- **QLT-05:** the `/register` headroom is handled by merge order (below).
- **PRF-02:** the root error page adds about 1,575 B to every route. Accepted.
- **QLT-06, QLT-07, QLT-09, QLT-11, SEC-02 to SEC-06, STD-09, STD-10:** informational. QA covers the rows these ask for: the SEC-02 Cache-Control check and the SEC-03 spellings.
- **QLT-08 / SEC-03:** the hosted check of the closed `/dev/*` pages belongs to the story that adds the `production` `APP_ENV`, before C40 lifts. It is also noted for the solution-architect, together with the two §8 notes: the `onRequestError` proxy-fault line and the plain-button exception.

## Merge order and budget

NUT-153 merges first. NUT-119 then merges `master` and must pass G-03 again, both on its PR head and on the `master` push run. Dependency PR #163 waits until NUT-119 is in. G-03 is re-proven after every merge that touches the client bundle.

## Re-review scope

No reviewer requested changes, so no reviewer re-review is needed. The developer adds a short delta note per F-item to the PR. QA verifies the new head with the full regression: stage B of its brief.
