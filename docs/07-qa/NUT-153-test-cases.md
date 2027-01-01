# Test Cases: NUT-153 (STORY-01.08b), error surfaces and closed pages

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Story | NUT-153 (sub-tasks NUT-162 to NUT-167), PR #185 |
| Sources | Jira NUT-153 AC-7 to AC-11; architecture v1.0.46 section 8 "Error surfaces" and "Closed pages", section 9.3; ux-spec 4.8.1; review reports in `docs/06-reviews/NUT-153/` |
| Designed | 2027-01-01, against head `1ee1baa` (the story was already in review, so design and stage A run together) |

Risk order: closed pages (C40 hard stop), information leaks on error pages, then the alert path, WebKit parity and boot.

## Conditions

Types: U = unit or integration (Vitest), E = Playwright spec in the suite, S = scratch check by QA (never committed),
R = static reading.

### AC-7 `/dev/fail` alert probe

| ID | Condition | Technique | Type |
|----|-----------|-----------|------|
| TC-7.1 | `local`, `ci`, `preview`: the page throws `DEV_FAIL_PROBE`; other or unset `APP_ENV`: `notFound()` | Equivalence partitions | U |
| TC-7.2 | Real server: `GET /dev/fail` answers 500, body has no probe text, stack, source path or request ID | Security smoke | E |
| TC-7.3 | Every engine: error page with the four strings, no probe text, digest or ID; axe | AC check | E |
| TC-7.4 | Real server log holds one `request.failed` line with the same ID as the `x-request-id` response header, and no path, header or message | Decision table | S |
| TC-7.5 | Sentry receives the event through `onRequestError` (stub transport); the log line is written when the SDK throws | Error guessing | U |
| TC-7.6 | Closed environment: document, RSC, prefetch, HEAD and POST answer like an unknown URL | Decision table | U + S |
| TC-7.7 | Key gate closed (`preview`, no key): `/dev/fail` answers exactly like an unknown `/dev/` address (401, no page) | Decision table | S |
| TC-7.8 | A client-sent `x-request-id` is neither echoed nor logged for a render fault | Abuse case | S |
| TC-7.9 | `routeType: "proxy"` fault logs no request ID (SEC-01 fix, stage B) | Review-driven | U |

### AC-8 `global-error`

| ID | Condition | Technique | Type |
|----|-----------|-----------|------|
| TC-8.1 | Own `<html lang="en">` and `<body>`, four strings from the one JSON, React `<title>`, one H1, one `main`, one native `button type="button"`, no autofocus, no provider, no Sentry import | Checklist | U + R |
| TC-8.2 | Scratch throw in the root layout: status 500, the page renders, title and strings as specified | State | S |
| TC-8.3 | Nothing about the fault or request in the DOM or the visible text: message, digest, status, route, request ID | Security smoke | S |
| TC-8.4 | axe: no serious or critical violation in light and in dark, at 1440 and 360 wide | Accessibility | S |
| TC-8.5 | Keyboard: nothing focused on arrival, Tab reaches the button, focus ring visible (3 px) and not clipped; Enter and Space reload | Accessibility | S |
| TC-8.6 | Button height at least 44 px at 320, 360 and 767 wide | Boundary values | S |
| TC-8.7 | Dark follows `prefers-color-scheme`, and a change while open is applied; font is not a serif fallback | Error guessing | S |
| TC-8.8 | The server fault still reaches `onRequestError` (`request.failed` line in the log) | AC check | S |
| TC-8.9 | No horizontal scroll at 320 wide | Boundary | S |
| TC-8.10 | First-load JS within 204,800 B on every measured route (G-03) | NFR-01 | E |

### AC-9 closed pages and bad Diary day

| ID | Condition | Technique | Type |
|----|-----------|-----------|------|
| TC-9.1 | `/diary/not-a-date`, `/diary/2026-13-45`, `/diary/2026-02-29`: 404, one `main`, H1 in the server HTML; `2028-02-29` and `2026-11-18`: 200 | Boundary values | E + S |
| TC-9.2 | Bad day as RSC, prefetch and HEAD: 404; POST keeps its status | Decision table | U + E |
| TC-9.3 | Guest on a bad day gets the login redirect | Role | E |
| TC-9.4 | `/dev/outbox` closed by transport and by `APP_ENV`: document, RSC, prefetch 404, same shell as unknown URL, no row or address | Decision table | E |
| TC-9.5 | `/dev/fail`, `/dev/components`, `/dev/outbox` closed on a running server (scratch switch in the env rule): all forms 404 and the same not-found H1 as an unknown URL | State | S |
| TC-9.6 | Spellings `/dev/fail/`, `/DEV/fail`, `/dev/%66ail`, `//dev/fail`, `/dev/fail?x=1`, `/dev/fail%2F`, open and closed | Error guessing (SEC-03) | S |
| TC-9.7 | Percent-encoded real date `/diary/2026%2D11%2D18`: status and rendered content (QLT-01) | Error guessing | S |
| TC-9.8 | `Cache-Control` of that response is `private` and `no-store`; CSP carries a nonce (SEC-02) | Security smoke | S |
| TC-9.9 | Malformed percent-encoding still 404 (DEF-009 regression) | Regression | E |
| TC-9.10 | The DEF-011 and DEF-016 `test.fail` markers are gone and no assertion was weakened | Static | R |

### AC-10 boot check split

| ID | Condition | Technique | Type |
|----|-----------|-----------|------|
| TC-10.1 | `npm run build` prints no "Edge Runtime" or `process.exit` warning | AC check | S (build log) |
| TC-10.2 | `src/instrumentation.test.ts` and `e2e/env-fail-fast.spec.ts` pass; the `SENTRY_*` refusal (S6) fires before the Sentry config import | Regression | U + E |
| TC-10.3 | A bad environment stops the real server with a non-zero exit and names only, no values | Error guessing | E |

### AC-11 WebKit banner checks

| ID | Condition | Technique | Type |
|----|-----------|-----------|------|
| TC-11.1 | `nut-15-qa-banner-cookie` and `nut-15-app-shell-preview` run on WebKit with no skip and pass | AC check | E |
| TC-11.2 | No check deleted or weakened against `master` | Static | R |
| TC-11.3 | With a bad session value the banner check on the Diary fails on WebKit (QLT-02 fix, stage B) | Mutation | S |

## Data
Synthetic only: the suite's throwaway users, a local dummy database (`nutrelia_e2e_qa153`), the e2e dev-pages key.

## Not testable here
Behaviour on the hosted Vercel preview (the Diary 404, issue #178; closed pages with `APP_ENV=production`, which does
not exist yet). Santhosh checks the preview at H6b.

## Progress notes (paused 2027-01-01, head `1ee1baa`)

Done:
- `npm ci`, migrations on the private database, and `npm run build` on the unmodified head: exit 0, no
  "Edge Runtime" or `process.exit` warning in the log (TC-10.1 pass).
- Static reading of the story's source, unit tests and e2e changes. No `test.fail` or `test.skip` was added for
  DEF-011 or DEF-016 (TC-9.10); the three WebKit cookie skips are gone and no banner assertion changed (TC-11.2).

Not run yet: every other condition. No test suite, e2e spec or server was started by QA. No defect raised. No
source, test or e2e file was changed.

Next step on resume:
1. Recreate `nutrelia_e2e_qa153`, run `prisma migrate deploy`, move the worktree to the post-fix head and build.
2. Run the local scratch probes in `.claude/tmp/qa153/` (gitignored, written but never run): `probe-clean.spec.ts`
   with `scratch.config.ts` for QLT-01, SEC-02, SEC-03 and the AC-7 log line.
3. Run `nut-15-qa-banner-cookie`, `nut-15-app-shell-preview` and `nut-153-*` with WebKit.
4. Scratch build with two temporary switches, then `probe-scratch.spec.ts`, then revert: in `src/app/layout.tsx`
   after `await connection()`, throw when `QA_ROOT_THROW=1`; in `isDevPageEnv`
   (`src/server/config/dev-pages-config.ts`), return `false` when `QA_CLOSE_DEV=1`.
5. Stage B as briefed: full `npm test`, the named specs on three engines, then the test report.
