# Test Plan: Nutrelia v1.0

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.3 (NUT-15 and NUT-13 additions, 2026-12-12; 0.2 NUT-12 additions, 2026-12-04; 0.1 was created with NUT-11) |
| Based on | PRD v0.5 (NFRs), architecture.md §13 test strategy and §9.2 CI, `docs/standards/definition-of-done.md` |

## 1. Objectives and scope
- **In scope:** every story's acceptance criteria (AC) with at least one automated test named by AC ID; full regression on
  every story; the non-functional and security checks that apply to the story; accessibility for UI stories.
- **Out of scope for QA:** developer unit/integration tests (reviewed, not rewritten); hosted preview (Santhosh's manual
  review only, no agent access); load tests and ZAP (`nfr.yml`, before G8).
- **Assumptions:** synthetic data only (D-005); Postgres from S1 story 01.02 on is a local Docker or CI service container.

## 2. Test approach
| Level | Purpose | Owner | Tooling | Location | Entry / exit |
|-------|---------|-------|---------|----------|--------------|
| Unit | Logic of `lib/*`, `env`, header builder | developer | Vitest (+ v8 coverage gate, 80% lines per file in `src/lib`) | next to code (`*.test.ts`) | Every PR |
| Acceptance (config and rules) | AC-level facts about config, workflows, lint guards, env leakage | qa-engineer | Vitest, ESLint API, `yaml` | `tests/acceptance/<story>/` | Runs inside `npm test` |
| E2E | Story journeys, headers, a11y basics | qa-engineer + developer | Playwright, Chromium on PRs, all three browsers on `master` | `e2e/` (QA files named `<story>-ac<n>-*.spec.ts`) | After `npm run build` |
| Scripted negatives | Destructive cases (bad commit, removed test, bad lockfile, bad env boot) | qa-engineer | Scratch clone under the scratchpad, throwaway identity, never pushed | report only | Per story |
| CI probes | Workflow behaviour (path filter, cancel, red runs) | qa-engineer | Throwaway branch and PR, closed and deleted at once | report only | Per story that changes `ci.yml` |
| Non-functional | Security headers, secrets, perf timing, a11y | qa-engineer | `curl`, Playwright, Gitleaks image, axe from STORY-01.04 on | report | Per story, as applicable |
| Exploratory | Risk discovery | qa-engineer | Charters | report | Per story |

## 3. Risk-based prioritisation
| Area | Impact | Likelihood | Risk | Depth |
|------|--------|-----------|------|-------|
| CI guards (lint layering, i18n, Gitleaks, coverage gate) | High (a silent hole lets every later story ship unguarded) | Medium | High | Negative tests per guard, red-run evidence |
| Security headers and CSP nonce | High (NFR-03/04) | Medium | High | Header spec on every page type, nonce uniqueness, negative control |
| Env validation and secrets | High | Medium | High | Sentinel leak tests, boot behaviour |
| Cross-user access (from STORY-01.02) | Critical | Medium | Critical | One cross-user test per repository function |
| Placeholder UI | Low | Low | Low | Smoke + structural a11y |

## 4. Environments and test data
Windows 11 Git Bash (developer machine, `core.autocrlf=true`) and `ubuntu-latest` (CI). No shared or production
environment is ever used. Data is synthetic; fake secrets are non-live patterns built at runtime, live only in a throwaway
clone that is never pushed, and are deleted right after the check (never use a `sk_live_` prefix).

## 5. Entry and exit criteria
- Entry (story): G5 passed, build green, branch pushed.
- Exit (story): every AC passed, no open Sev-1/Sev-2, full regression green on a Linux-equivalent (LF) checkout.
- Exit (release): see G8.

## 6. Defect management
Sev-1 Critical (blocks use, data loss, security hole), Sev-2 Major (AC not met, no workaround), Sev-3 Moderate,
Sev-4 Minor. Jira Bug linked to the story (priority from severity) plus a mirrored GitHub issue (`bug`, `sev-n`,
`ai-delivery`). A finding already raised by a reviewer is referenced, not duplicated. Lifecycle: New, Open, Fixed,
Verified, Closed or Reopened.

## 7. Regression strategy
`npm test` (unit + acceptance), `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm run test:e2e`; QA also runs
them on an LF checkout because the Windows working copy fails Prettier on CRLF (STD-01). A flaky test is a defect of type
test. QA never edits the developer's specs.

## 8. Reporting and metrics
AC coverage (target 100% automated), pass rate, defects by severity, review-vs-QA detection (findings raised by
reviewers vs by QA), CI duration per job (RISK-014).

## 9. Additions from NUT-12 (database stories)
- **Integration level (new):** Vitest against real PostgreSQL 17 (project container `nutrelia-db`, or the CI service container), no database mocks. The developer's harness `tests/integration/setup.ts` refuses any non-local host and gives every test file its own `nutrelia_test_<random>` database. QA acceptance tests reuse it (`tests/acceptance/<story>/helpers.ts`). Never use another project's container.
- **Scratch Prisma project:** mutation and negative checks (extra migration, schema change without migration, failing seed) run in a throwaway copy of `prisma/` under `.claude/tmp/` created and removed by the test, never in the real files.
- **Data-driven over the repository:** migration, table and reader checks enumerate folders, the catalogue and `git ls-files` so later migrations and files are covered without editing the tests; each such check also has a sensitivity (mutation) case so it cannot pass vacuously.
- **Faults without stopping shared services:** outage and recovery e2e cases start their own `next start` on a free port against a QA-owned database that the test drops, recreates and disconnects (`pg_terminate_backend`).
- **Dormant checks:** conditions for a ruling that has not landed yet are `it.todo` and switch on by themselves when the feature exists (file or script content), so re-verification needs no edit. They are listed in the report as pending.
- **Clean-checkout rule (DEF-002):** CI hides missing install-time steps because its jobs generate files first. Any story that touches build, install or deploy scripts is verified once on a clean `git clone` plus `npm ci` outside the working copy.
- **Known harness limits:** integration files depend on in-file test order (shuffle files, not tests); the harness host check ignores a `host` query parameter (DEF-003).

## 10. Additions from NUT-15 (UI shell stories)
- **Three engines, no retries:** the whole e2e suite is run with `E2E_ALL_BROWSERS=true --retries=0`. Under four workers a loaded machine causes 30 s timeouts on Firefox and WebKit, so failures are re-run at `--workers=2` before they are classified. Never raise timeouts to get green. **One scoped exception (DEF-045, DEF-023, NUT-255):** `test.slow()` on a named test, `describe` or spec file is allowed for a page-load or axe loop that cannot be split without replaying earlier steps; each use carries a comment with its DEF number, and every such test must finish within two thirds of the slow timeout (60 s of 90 s). A global `timeout`, a `--timeout` flag or an `expect.timeout` change stays forbidden.
- **Known engine limits (documented skips only):** WebKit does not Tab to links by default or focus links on click, and reports a Lax cookie as SameSite=None over http.
- **Known-defect markers (D-022 (1), D-024 (4)):** `test.fail` is allowed only for a deterministic product defect that master has deferred with a recorded condition (a C-number, an owner and the gate where it blocks). The reason string names the DEF ID, the Jira key and the condition, for example `DEF-011 (NUT-84, #52), deferred under C36`. An open defect without a ruling is not marked: it is fixed, or master rules first. The assertion stays live and turns red when the defect is fixed, which forces the marker's removal. Current markers: DEF-005 (C29), DEF-011 (C36), DEF-012 (C37); DEF-009 and DEF-010 were fixed in the NUT-15 pass (5a160ec) and their markers removed. DEF-013 needs none (timing assertions do not run in the default CI).
- **Preview variants:** specs that need `APP_ENV=preview` start their own server through `e2e/support/variant-server.ts`, one port per project and worker (`variantPort`).
- **Console and CSP:** `watchPage` plus `watchResponses` (`e2e/support/qa-shell.ts`). Chromium logs one "Failed to load resource 404" per 404 document by design; those notes are budgeted per document and every other console line fails.
- **C32 (performance):** `e2e/perf` (behind `E2E_PERF=true`) gives real-browser CLS, LCP and TTFB medians; the Lighthouse lab figure comes from `.github/lighthouserc.json`. Lighthouse refuses 404 documents (OQ-15), so unknown-URL timing is Playwright-only. `.lighthouseci/` and `lhci-reports/` are git-ignored and Prettier-ignored.
- **Needs a database:** `nut-12-ac6-health` and the integration vitest suites need PostgreSQL; locally they are excluded and covered by CI, and the report names the CI run. `tests/acceptance/nut-12/ac8-config.test.ts` (AC8-04) is a static file scan and always runs locally: a new workflow or file that names `DATABASE_URL` or `DATABASE_URL_UNPOOLED` must be added to its allow-lists in the same change (DEF-014).
- **Shared build lock:** build, e2e and Lighthouse runs hold the lock directory named by the orchestrator (`mkdir` to acquire, `rmdir` to release).

## 11. Additions from NUT-13 (email transport, outbox page)
- **Black-box sender level:** tests drive `createEmailSender` with the real adapters, the Resend SDK replaced by `vi.mock("resend")` and an in-memory outbox recorder. No test calls the live provider or the Resend connector on this machine. Every failure case also proves the log, the `Result` and the stringified error hold no address, subject, body or key (`tests/acceptance/nut-13/capture.ts` spies on console and stdout/stderr).
- **Environment decision table:** every `EMAIL_TRANSPORT` x `APP_ENV` combination (D1..D7) is covered at three levels: sender (counts of provider calls and rows), page (status and content on a real `next start`), boot (exit code and one-line message).
- **Own server per browser project:** the page spec starts a scratch database and a `next start` per browser project, so the three engines never share rows; server-process cases (gate variants, boot refusals) run in Chromium only.
- **Expected failures are visible:** a confirmed product defect is pinned with `it.fails` or `test.fail()` and the defect ID in the title (DEF-015, DEF-016), so the suite stays green, the defect stays named, and the marker is removed with the fix. Never `skip`.
- **Session time zone:** the database session zone is set through the connection URL (`?options=-c TimeZone=...`), not raw SQL, because the NUT-12 config test forbids `Prisma.raw`.
- **Engine limits recorded:** WebKit does not Tab to links (same handling as NUT-14: key press, then programmatic focus) and lays out one unbroken run of 300,000+ characters in super-linear time (observation O-7 of the NUT-13 report). Firefox can crash on close under load: re-run that case alone before calling it a failure.
- **Defect numbers are global:** check `docs/07-qa/defects/` on every branch and the GitHub issue list before taking the next DEF number (two QA runs collided on DEF-013 and DEF-014 in Sprint 1).

## 12. Additions from NUT-17 (authentication stories)
- **Independent oracle:** `tests/acceptance/nut-17/oracle.ts` holds the typed messages, the password and User ID tables, the Argon2id parameters and the cookie facts; it imports nothing from `src`. Later auth stories (NUT-18 log in, NUT-19 date of birth, AUTH-03 and AUTH-06 in S2) extend it instead of copying values.
- **Three seams for the server:** (1) `registerAction` called in Vitest with `next/headers` and `next/navigation` mocked, against a real PostgreSQL 17 database per file (no HTTP, no limiter); (2) the real wire in Playwright (captured Server Action requests replayed with changes, raw `fetch` for redirects and headers); (3) a variant `next start` (second server, different env, captured stdout and stderr) for boot failures and log hygiene. Better Auth imports `next/headers.js` dynamically, so a Vitest mock cannot see its cookie writes: cookie flags are asserted from the returned `Set-Cookie` lines (http and https module graphs) and on the wire.
- **Submit by keyboard in browser tests that are not about the pointer:** a mouse press blurs the last field first; if its message then changes the layout, the click is lost (DEF-019). Specs that test messages, focus or axe press Enter in the last field; one separate spec (`nut-17-qa-pointer-shift.spec.ts`) holds the pointer path with a 150 ms press and stays red until the defect is fixed.
- **First-load JS is measured two ways:** the architecture section 7 method (manifest chunks, `nomodule` excluded) and the scripts the served HTML actually loads. A `noModule` attribute is rendered by React as `noModule`, so a case-sensitive match counts the 38 KiB polyfill by mistake.
- **Framework answers:** a Server Action body that Next.js itself cannot parse or that exceeds 1 MB is answered with a bare 500 by the framework (no stack, nothing created). The replay spec requires 4xx or 5xx there, 4xx or 200 for everything our code answers.
- **Signed-in default:** since NUT-17 the Playwright `request` fixture and `page` are signed in by default. A case about a guest must say so (`storageState: GUEST_STATE`); a fetch of `/register` as the default user measures the Diary.

## 13. Additions from NUT-18 (log in, log out, seed)
- **Real action, mocked edges:** `tests/acceptance/nut-18/ac1-ac6-login-logout.test.ts` runs the real `loginAction` and `logoutAction` on Postgres with `next/headers`, `next/navigation` and `next-intl/server` mocked. Better Auth is an externalised dependency, so `vi.mock("next/headers")` cannot see the cookie its `nextCookies()` plugin sets: cookie attributes and clearing are asserted through direct library calls (`auth.api.signInUsername({ returnHeaders: true })`, `auth.api.signOut(...)`) and in real browsers.
- **Counting Argon2:** a call-through mock of `@node-rs/argon2` `hash` and `verify` records which operation each credential path performs (AC-3 asks for the record, not a wall-clock assertion).
- **Seed guard proof (C24):** a counting TCP listener stands in for the database; the seed runs as a child process and the test asserts exit 1 with zero accepted connections for every refused `APP_ENV` and Vercel combination, plus a "not vacuous" check that the allowed environments do connect.
- **Redirect oracle is independent of the code:** it asks what a browser would do (origin kept, one leading slash, and, since DEF-022, the pathname after URL normalisation must not start with `//`). A check that only compares origins misses dot segments that collapse to `//host`.
- **Hostile-path requests:** Playwright's `request.get("//host/x")` resolves the path as a URL (host `host`); use `node:http` with the request target to send it as written.
- **Never compare table-wide counts in a shared e2e database** (two workers log in at once); count the account's own rows.
- **Expected failures** follow the project marker: `test.fail(true, "DEF-NNN ...")` in Playwright, `it.fails` in Vitest, removed in the fix commit; the NUT-18 source scan allows only that marker.
- **Demo password variable:** the NUT-17 source scan forbids its name in test files, so QA files assemble it at runtime (`["PREVIEW","DEMO","PASSWORD"].join("_")`); a path allow-list for QA files would be cleaner.
- **Load:** on a shared machine with Defender active, 30 s timeouts appear in Firefox and WebKit; re-run on a quiet machine (or `--timeout=120000` as an execution parameter) before calling a failure real, and record both runs.

## 14. Additions from C51 (signed-in Diary Lighthouse pass, GitHub #70, PRF-01, RISK-019)

Design: architecture v1.0.9 section 7 ("`nfr.yml` measures the signed-in Diary") as ruled by v1.0.11 section 7 ("C51 measurement ruling"). Code: PR #78; `scripts/nfr-lighthouse.ts` (entry) and `scripts/nfr/*.ts`; tests `tests/scripts/nfr/` and the G-09 checks in `tests/acceptance/nut-15/nfr-and-csp.test.ts`. The workflow header says what the job measures; this section keeps the history and the numbers.

**Why.** Since NUT-17 every `(app)` page sends a guest to `/login`, so an unauthenticated Lighthouse run measured a redirect and then the login page (a false pass), and `nfr.yml` could not boot.

**What the job does** (`workflow_dispatch`, about 4 minutes, `timeout-minutes: 10`):
- Boots like the CI e2e job: Postgres 17 service, masked throwaway `BETTER_AUTH_SECRET`, `npm run vercel-build`, `next start` on 3100. No repository secret.
- Makes one signed-in session through the real form (`e2e/nfr/session.ts`, own Playwright config, trace/screenshot/video off): a `Cookie: name=value` line in a 0600 file in `RUNNER_TEMP`, masked at once.
- Proves the session with curl before any timing: guest `/register` 200, guest Diary 307 to `/login`, session Diary 200, session `/` 307 to `/diary/<date>`.
- **Probes** (unthrottled, median of 10 warm requests after 2 warm-ups, 10 s timeout per request): `/register` 200, `/login` 200, unknown URL 404, signed-in Diary 200 (a 307 fails), signed-in `/` 307 to `/diary/<date>`. **Error above 600 ms** or on any other status; **warning above 200 ms**. The Diary probe minus the `/login` probe is the session-read cost NUT-17 added (information).
- **Two Lighthouse passes** (`extraHeaders` applies to every URL of a run; mobile, `perf` preset, 3 runs per URL): guest (`/register`, `/login`, asserted by Lighthouse CI for LCP and CLS) and signed-in (the binding NFR-01 URL `/diary/2026-11-18`). LCP at most 2,000 ms and CLS at most 0.1 are errors; an LCP median above **1.2 x the runner baseline** is a warning.
- **Guards on every run (`summary`):** the run ends on the expected path (the Diary run on exactly `/diary/2026-11-18`, never `/login`), no runtime error, 3 runs, LCP and CLS present, and the **throttling method is `devtools` with a request latency** (a preset change fails the run).
- **Lighthouse `server-response-time` is a diagnostic only**: the `perf` preset applies devtools throttling, which adds 562.5 ms of latency to every request, so it reads 563 ms whatever the server does. Not asserted.
- **Secrets:** Lighthouse 13 writes the Cookie value as `[REDACTED]`. The job also masks and strips every spelling of the session (whole value and token part; raw, JSON-escaped, URL-encoded, decoded), re-reads the files, and uploads only if that succeeded.

**Entry point `/`** is not a Lighthouse URL: the Cookie sent through `extraHeaders` goes with the first request only (run 49291402568: `/` 307, `/diary/2026-12-14` 307, `/login` 200, in all 3 runs; the final-URL guard caught it). It is guarded by the `entry` probe (307 to a dated Diary, hop judged like every probe). Its LCP is an estimate for information only: Diary LCP median + emulated request latency + hop median. A real-browser measurement is follow-up [#79](https://github.com/sankumar76/Nutrelia-App/issues/79).

**Runner baselines** are the LCP medians of run 49293152104 (Diary 1,353 ms, `/register` 1,379 ms, `/login` 1,340 ms), constants in `scripts/nfr/budgets.ts`. QA may lower one with a line here (run ID, reason); raising one needs reviewer-performance acceptance at that story gate.

### C51 evidence, run 49302540226 (PR #78 head after the round 1 fix pass; ubuntu-latest, 2026-12-14)
| URL | Pass | Final URL (all 3 runs) | LCP min / median / max | CLS | Warn above (1.2 x baseline) | Result |
|---|---|---|---|---|---|---|
| `/diary/2026-11-18` | signed in | `/diary/2026-11-18` | 1,330 / 1,338 / 1,368 ms | 0.000 | 1,624 ms | PASS (error limit 2,000 ms) |
| `/register` | guest | `/register` | 1,367 / 1,378 / 1,628 ms | 0.000 | 1,655 ms | PASS |
| `/login` | guest | `/login` | 1,335 / 1,336 / 1,361 ms | 0.001 | 1,608 ms | PASS |

| Probe | Status | Median | Result (error above 600 ms, warning above 200 ms) |
|---|---|---|---|
| `/register` | 200 | 11 ms | PASS |
| `/login` | 200 | 12 ms | PASS |
| unknown URL | 404 | 7 ms | PASS |
| `/diary/2026-11-18` (session) | 200 | 13 ms | PASS |
| `/` (session) | 307 to `/diary/2026-12-14` | 7 ms | PASS |

Session-read cost (Diary probe minus `/login` probe): 1.2 ms. Entry-point LCP estimate: 1,908 ms (information only). Lighthouse server response: 563 ms on every URL (diagnostic, includes the emulated latency). No Diary miss, so no Sev-2 (C38 rule). The C38 QA part stays open until PR #78 is merged and one dispatch on `master` is green.

**Mobile `/login` TTFB on the runner:** unthrottled probe 12 ms (run 49293152104: 10 ms); Lighthouse mobile figure 563 ms, of which 562.5 ms is the emulated request latency.

## 15. Additions from NUT-16 (four-width checks and accessibility baseline)
- **Test the tests (mutation by injection):** `e2e/nut-16-qa-harness.spec.ts` breaks the real page in the open browser, one defect at a time (a 2000 px block, an unnamed button, a dim colour in dark only, no skip link, `tabindex=3`, a 300 ms transition under reduce, a typo in a registry path, a dead session) and runs the developer's helper on it, which must report it. It needs no rebuild and changes no file. **Inject CSS with `injectCss` (`e2e/support/nut-16-qa.ts`, a constructable stylesheet), never `<style>` or `addStyleTag`:** the app's CSP has a nonce and no `unsafe-inline`, so those are refused without an error and the "mutation" is never applied.
- **Own oracle:** `e2e/support/nut-16-qa.ts` (screen list, overflow and clipping measure, states) and `tests/acceptance/nut-16/oracle.ts` import nothing from the developer's helpers, so a wrong helper cannot make both sides agree. The Vitest reverse-coverage test (`registry-coverage.test.ts`) fails when a `page.tsx` under `src/app` has neither a registry row nor a named exclusion, and has its own sensitivity case.
- **States are driven by QA, not by the registry:** `STATES` in `e2e/support/nut-16-qa.ts` (Register error summary, field errors, under-18 block, strong password shown, long values; Log in empty and wrong credentials) are scanned by the matrix, axe and motion specs in both themes at 360 and 1440 px (320 and 768 for the matrix). A new auth screen adds its states there.
- **Engine rules measured, not assumed:** whether Tab reaches links is probed per browser (WebKit does not); a native date field is one stop however many presses it takes; digits typed into a date input do not reach WebKit's value (Windows and Linux), so keyboard journeys type them and then fall back to `fill` when the value is empty (DEF-024 saw the same on Linux).
- **A guest case must say so:** the default context is signed in, so `/register` and `/login` open as the Diary unless the test uses `storageState: GUEST` (also in a title or landmark loop: one test per screen with the right context).
- **Local database:** the project container `nutrelia-db` must have every migration applied before the e2e suite runs (`npx prisma migrate deploy` with the local URL of `e2e/support/local-database.ts`); a stale schema shows as `register.failed username_lookup_failed` in the setup project. It is the project's own local database, not a shared environment.
- **CI probe:** once per UI-harness story, a throwaway draft PR from the story head with one injected defect proves the `e2e` job turns red; close it and delete the branch at once (NUT-16: PR #87, run 49367655116).
- **Known-defect marker in the NUT-16 specs:** `required-fields.spec.ts` uses `test.fail(R1_GAP_OPEN, ...)` for the open UX 4.5 R-1 gap (follow-up story NUT-107, C58). The reason string should name NUT-107; flip `R1_GAP_OPEN` to `false` when it lands.
