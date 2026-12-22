# Test Report — NUT-116: Observability core (Sentry, request ID, redacting logger)

| Field | Value |
|-------|-------|
| Tester | qa-engineer |
| Build / commit | PR #125, branch `feat/NUT-116-observability-core`, **head `81d367ae33f0e9322c2e19f974e21af2d4ceca49`** (the developer's fix pass on e4a10a6: R1 to R5, QLT-01, QLT-04, QLT-05, README). QA commits `f728725` and `84e236c` (specs only; `f728725` also carries one 4-line change to `src/app/api/health/route.test.ts` that the developer had in the shared worktree). The head did not move during the runs below (checked at the start of each chain) |
| Environment | Windows 11, worktree `wt-s2-dev7`, Node 24, Docker PostgreSQL 17 (`nutrelia-db`, port 55432), private database `nutrelia_e2e_qa116` (migrated and seeded, `APP_ENV=ci`), `next build` + `next start` on port 3516, spawned servers on 3616+, Playwright Chromium (local and CI), Firefox and WebKit (local). Every heavy run held build-lock-3 through `locked3.sh`, one waiter, `--workers=1`, `--retries=0` |
| Date | 2026-12-21 |
| **Recommendation** | **ACCEPT, with one condition for master.** All six ACs (AC-1 to AC-6, plus AC-1 (a), SEC-02 and the no-eval rule) are verified at head 81d367a: 200 of 200 unit acceptance tests, 28 of 28 QA e2e tests on Chromium (local, and in CI), nothing open at Sev-1 to Sev-3. The full default e2e suite is clean on Chromium (CI) and Firefox (0 failed). On WebKit 2 of 1,466 tests failed, both intermittent timing races in older specs of other stories (DEF-043, **Sev-4**, test type); one of them failed again in 1 of 5 isolated repeats. **Condition:** the lean auto-pass rule asks for a green full regression, so master decides whether DEF-043 may be deferred. QA recommends deferral (same family as DEF-008, DEF-020 and DEF-023; 0 product failures). Not done: mutation testing, preview and Vercel checks (section 8) |
| Design | no separate test-cases file: the case IDs QA-1.x to QA-6.x (unit) and QA-E1 to QA-E6 (e2e) below are the design, grouped by the story's ACs |

## 1. Per-engine result of the full default e2e suite (D-022 (1))

All runs are on head 81d367a, `--retries=0` for the local ones, and include the two QA e2e specs (28 tests).

| Engine | Evidence | Tests | Passed | Skipped | Failed | Flaky | Time |
|--------|----------|-------|--------|---------|--------|-------|------|
| Chromium | **CI** run 50894794505 on 81d367a (`e2e (chromium 1/2)` and `2/2`, all 4 jobs green; GitHub CI is Chromium evidence only, D-055; CI uses 1 retry and reports no flaky test) | 1,466 (728 + 738) | 1,455 (727 + 728) | 11 (1 + 10) | 0 | 0 | 4.2 and 5.4 min |
| Chromium, QA specs | local, `--project=chromium --workers=1 --retries=0` on the two QA e2e files | 28 | 28 | 0 | 0 | 0 | 36.7 s |
| Firefox | local, `E2E_ALL_BROWSERS=true E2E_BROWSER=firefox npx playwright test --workers=1 --retries=0 --reporter=list,json`, one waiter through `locked3.sh`, alone on the machine, 19:20 to 20:10 | 1,466 | **1,238** | 228 | **0** | 0 | 50.3 min, wrapper exit 0 |
| WebKit | local, same command with `E2E_BROWSER=webkit`, 20:10 to 21:06 | 1,466 | **1,205** | 259 | **2** (DEF-043) | 0 | 55.3 min, wrapper exit 1 |
| WebKit, repeat of the two failures | the two spec files only, `--repeat-each=5`, `--workers=1 --retries=0` | 260 | 259 | 0 | 1 (AC2-07) | 0 | 13.0 min |

- JSON reporter files kept: `.claude/tmp/qa116-firefox3.json` (stats: expected 1,238, skipped 228, unexpected 0, flaky 0), `qa116-webkit3.json` (expected 1,205, skipped 259, unexpected 2, flaky 0) and `qa116-webkit4.json`. Neither local run hung at shutdown, so the D-058 (1) count rule was not needed.
- **Expected failures (known waivers, counted inside "passed", two per engine):** `nut-14-qa-toast.spec.ts` AC3-14 (DEF-005) and `nut-15-qa-no-sideways-scroll.spec.ts` AC10-04 (DEF-012), as in the NUT-107 report.
- **Skips:** the usual engine and request-only skips. Of the files of this story: `nut-116-qa-request-id.spec.ts` runs 3 browser tests (QA-E2) on every engine and skips 11 request-level tests off Chromium; `nut-116-qa-server.spec.ts` skips all 14 off Chromium (spawned servers need one engine only, architecture 9.2); `nut-116-request-id.spec.ts` (developer) skips 7 off Chromium; `nut-12-ac6-health.spec.ts` skips 14 off Chromium.
- **The two WebKit failures (DEF-043, Jira NUT-224, GitHub #147):** `nut-14-qa-components.spec.ts` AC3-12 (`unlabelled` was three empty ids: the hydration race of DEF-008) and `nut-17-qa-journey.spec.ts` AC2-07 (`count()` of the password-rules message got 2, expected 1). AC3-12 passed 5 of 5 alone; AC2-07 failed 1 of 5 alone. Both are specs of other stories and run client-side form code only; the NUT-116 branch changes no component or page (`git diff origin/master...HEAD`).
- **Discarded earlier runs (my own error, recorded for the audit trail):** a first Firefox run was cut at 1,274 of 1,466 tests by a 45 minute `timeout` I had set (0 unexpected failures in the part that ran). When I stopped the WebKit run that followed, I killed only its `timeout` wrapper, so that WebKit run went on for 1.7 h, concurrently with my second Firefox run and the start of my second WebKit run (same port 3516, same database, same `test-results` folder). Those runs (Firefox: 2 timeouts in nut-115-field-text; WebKit: 5 timeouts and 2 ENOENT on `test-results`) are contaminated and are **not** counted anywhere above. All numbers in this report come from the clean runs that followed, with nothing else of mine alive on port 3516.

## 2. AC verification matrix

`U` = `tests/acceptance/nut-116/*.test.ts` (Vitest, real modules, oracles typed in the specs, not read from `src`), `E` = `e2e/nut-116-qa-request-id.spec.ts` and `e2e/nut-116-qa-server.spec.ts` (Playwright, the second one spawns its own servers). Unit total at 81d367a: **11 files, 200 tests, 200 passed**.

| AC | Cases | Result | Evidence |
|----|-------|--------|----------|
| **AC-1** every request has a request ID, always generated, never an input, never shown to a user (R4) | QA-1.1 (`U`, 7/8/128/129 characters, CRLF, full-width and look-alike characters for the format check that the carrier and the scrubber still use); QA-1.2 (`U`: `proxy()` over 13 paths x 7 methods gives a UUID on the response equal to the forwarded header; 2,000 requests give 2,000 different IDs); QA-1.3 (`U`: 8 hostile `x-request-id` / `x-vercel-id` variants, with `VERCEL` unset, empty, 0, 1 and true: never used, never echoed); QA-1.4 (`U`: no `src/app`, `src/components`, `src/messages`, `src/hooks` or `.tsx` file refers to a request ID); QA-E1 (`E`: every `ROUTES` path plus `/api/live`, `/api/health`, `/dev/*`, malformed encodings and a deep path, as guest and signed-in; HEAD, OPTIONS, POST, PUT, PATCH, DELETE; RSC and prefetch requests; hostile client headers; the ID is in no other header); QA-E2 (`E`: failed log-in and refused register Server Actions in a real browser carry `x-request-id`; page, title and alert never show it; two actions give two IDs); QA-E5 (`E`, spawned, `VERCEL=1`: a well-formed, a malformed and a hostile `x-vercel-id` are not used and not in the HTML) | **PASS** | `U` 4 files; `E` 14 + 4 tests pass on Chromium; QA-E2 (3 browser tests) passes on Chromium, Firefox and WebKit; the request-level cases are Chromium-only by design |
| **AC-1 (a)** `/api/health` logs one JSON line with the request's ID (QLT-01) | QA-E6 (`E`, spawned, database port closed): `/api/health` answers 503 with the fixed body and an ID, exactly one `health.db.failed` line `{level, event, reason, requestId}` with the ID equal to the response header, and no legacy plain-text line | **PASS** | `E` QA-E6 on Chromium, local and CI |
| **AC-2** redacting logger: allow-list `requestId, status, code, reason, event, level, key_type`, run-time filter (QLT-04) | QA-2.1 (`U`, TypeScript compiler API over one virtual program: all allowed fields compile on error, info and warn; **22 refused fields** do not compile, including `route`, `durationMs`, `userId`, `requestId`, `level`, `event`, e-mail, name, DOB, password, body, query, message, stack, cookie, authorization, IP; wrong types do not compile); QA-2.2 (`U`: one single-line JSON string per call, on `console.error` / `console.info` / `console.warn` and never `console.log`; control characters in the event name are escaped); QA-2.3 (`U`: an unknown key, a spread (the Prisma meta idiom), a forged `event` / `level` and a forged `requestId` are dropped on every level, the carrier ID wins, falsy values survive, prototype-only keys are not read); QA-E6 (`E`: every JSON line from a server with the database down has keys inside the allow-list; no typed value, no DB probe string, no `127.0.0.1:55999` in any output line) | **PASS** | `U` `ac2-logger` (compile-level proof ran 3 s); `E` QA-E6 |
| **AC-3** 13-event auth catalogue, plus the five `OPS_EVENTS` (R5) | QA-3.1 (`U`: an independent typed oracle of the 13 names, none missing, none extra; the two renames; `register.failed` kept); QA-3.2 (`U`, TypeScript AST scan of `src/`: no catalogue or old name as a literal outside the set files; no `auth\|email\|health.<word>` literal outside the two sets; every `logError` / `logInfo` / `logWarn` first argument comes from `AUTH_EVENTS` or `OPS_EVENTS`, conditionals and parentheses included; every member is used except `THROTTLE_IP_FALLBACK`); QA-3.3 (`U`: `OPS_EVENTS` holds exactly `email.outbox.write_failed`, `email.outbox.copy_failed`, `email.provider.rejected`, `email.provider.failed`, `health.db.failed`; no name is in both sets; every member has a call site; no `console.*` left in `src/` outside the logger and the boot refusal); QA-E6 (`E`: every event on the wire is one of the 18) | **PASS** | `U` `ac3-events`; `E` QA-E6 |
| **AC-4** Sentry contract and scrubber (R3: `transaction` and `fingerprint` dropped) | QA-4.1 (`U`: a hostile event with e-mail, DOB, password, cookie, authorization, IP and handle in every place goes through `scrubSentryEvent`: no placeholder anywhere in the result, result keys inside an independent top-level allow-list, none of the dropped keys at any depth, message and exception values redacted, `transaction` and `fingerprint` gone); QA-4.2 (fixed-code boundaries: 64 and 65 characters, trailing newline, wrong types); QA-4.3 (`U`: null, undefined, string, number, array and boolean inputs; a frozen event; idempotence; `__proto__` and `constructor` keys; frames and tags of the wrong type; `request_id` tag kept only when well formed); QA-5.4 (`U`: the real init options are exactly `beforeSend, dataCollection, debug, dsn, environment, integrations, spotlight`) | **PASS** | `U` `ac4-scrubber` and `ac5-release-envelope` |
| **AC-5** no personal data in a Sentry envelope, with a release set; release-health sessions are off (R1) | QA-5.1 (`U`, the real `src/sentry.server.config.ts` with a stub transport, every envelope read whole: a matrix of 6 release states (none, `VERCEL_GIT_COMMIT_SHA`, `GITHUB_SHA`, `GIT_COMMIT`, `SOURCE_VERSION`, a non-hex `v1.2.3`) after clearing all 39 SDK release variables: no placeholder, no dropped key, event items only, no session item); QA-5.2 vercel and git-commit (`U`, one isolated file each because the SDK runs `setupOnce` once per process: hostile failures through `onRequestError` plus two served requests give only `event` items, no `session`, no `sessions`); **QA-5.2c control** (`U`: the same probe with the SDK's default integrations and a release does produce a `session` and a `sessions` aggregate, so the "none" results above are not a blind probe); QA-5.3 (no DSN, unset or empty: no client, no envelope) | **PASS** | `U` 4 files. Against e4a10a6 the VERCEL case saw a `session` item and failed; it passes only with the `integrations` filter of 81d367a |
| **AC-6** the environment cannot widen the contract (S6) | QA-6.1 (`U`: refusal matrix of 20 names x 4 values, `SENTRY_DSN` alone accepted, an absent variable is not refused, a DSN next to a refused name does not rescue it); QA-6.2 (`U`: `runVercelBuild` refuses before any step, names the variable and never the value; `SENTRY_DSN` alone or none runs the 3 steps; an invalid DSN stops the build without printing it); QA-6.3 (`U`: `parseEnv` message names the variable, not the value); QA-6.4 (`U`: no S6 variable means `startSpan` sends nothing); QA-6.5 (`U`, characterisation per R2: a bypassed `init` with `SENTRY_TRACES_SAMPLE_RATE=1` does send a `span`, with `spotlight` and `debug` still false: the boot refusal is the only control); QA-E3 (`E`, spawned: 5 refused names plus an empty value stop the server, exit 1, the name on screen, no sentinel value, no `[Sentry]` line); QA-E4 (`E`, spawned: no DSN, and a DSN alone to an address that does not exist, both serve pages, a handler and a 404, each with an ID) | **PASS** | `U` 4 files (34 tests in `ac6-environment`); `E` QA-E3, QA-E4 on Chromium |
| **SEC-02** the `process.exit` stub proof; **`no-eval`** lint rule | covered by the developer's tripwires T5 and T7 and the CI `quality` job (lint, tsc, build); QA did not duplicate them | **PASS (relied on)** | CI run 50894794505 `quality` green |

### Rulings re-verified (these were "pending ruling" in the earlier QA run; all landed in architecture v1.0.27)
R1 sessions off: QA-5.1, 5.2 and the control. R2 AC-6 wording: QA-6.4 and QA-6.5. R3 scrubber drops `transaction` and `fingerprint`: QA-4.1. R4 request ID always generated: QA-1.2, QA-1.3, QA-E1, QA-E5. R5 `OPS_EVENTS`: QA-3.3, QA-E6. PO text for AC-2 (route, duration and the user ID moved to NUT-220): QA-2.1 refuses them at compile time.

## 3. Reviewer-suggested items

| Item | Result |
|------|--------|
| QLT-04 runtime test that the logger drops unknown keys | done, QA-2.3: **pass** at 81d367a (it failed against e4a10a6) |
| QLT-05 envelope check with a release set | done, QA-5.1 (matrix of 6 states, all 39 SDK release variables cleared first): **pass** |
| SEC-03 does Vercel overwrite a client `x-vercel-id` | **moot under R4**: nothing reads the header. Verified locally with `VERCEL=1` emulated (QA-1.3, QA-E5). Behaviour of the real Vercel edge is not testable here |
| PRF-01 cold start on the preview | **not testable now** (no DSN on the preview until H6b, 13 Jan). Local boot time of a spawned `next start`, one sample each: **2,150 ms without a DSN, 2,113 ms with a DSN alone** (QA-E4 annotations). No measurable difference at this sample size; a preview measurement stays open for H6b |

## 4. Regression and checks

| Check | Command / source | Result |
|-------|------------------|--------|
| QA unit acceptance | `npx vitest run tests/acceptance/nut-116 --maxWorkers=1 --coverage.enabled=false` | **11 files, 200 of 200 pass at 81d367a** (21:25; the same count passed at ae4bb79 before the 3 type fixes) |
| Lint, format, type-check of QA files | `npx eslint`, `npx prettier --check` on the 16 files, `npx tsc --noEmit` | clean at 81d367a: eslint exit 0, `npx tsc --noEmit` exit 0 |
| Full unit regression, lint, tsc, build, secret scan | **not re-run by QA** (memory hold). CI run 50894794505 on 81d367a: `quality` green (lint, tsc, `npm test` 218 files, **5,828 passed, 1 skipped, 0 failed**, build) and `security` green (Gitleaks "No leaks detected") | relied on, not re-executed |
| Build | `npm run build`, locked, exit 0 (16:29, `Compiled successfully in 6.2s`) | PASS |
| QA e2e specs, Chromium, local | `npx playwright test e2e/nut-116-qa-request-id.spec.ts e2e/nut-116-qa-server.spec.ts --project=chromium --workers=1 --retries=0` | **28 of 28 pass**, 0 flaky, 36.7 s |
| Full default e2e | section 1 | Chromium (CI) 0 failed; Firefox 0 failed; WebKit 2 failed, both DEF-043 (Sev-4 test defects) |
| Security smoke | proxy ignores client `x-request-id` and `x-vercel-id` (never echoed, never used); no personal data, secret, DSN or DB connection string in any output line of a server with the database down; S6 refusals print the variable name only; no value leaks into Sentry (the scrubber and envelope specs); secret scan of the QA files clean (the probe and sentinel values are built at run time, `84e236c`) | PASS |
| Performance | local boot with and without DSN (section 3); the proxy adds one `crypto.randomUUID()` per request, no I/O | no regression seen; preview cold start open (H6b) |
| Accessibility | no UI change; QA-E2 asserts the ID is not rendered in the page, title or alert | n/a, PASS |

## 5. Exploratory session

Charter: hostile client and hostile environment against the request ID, the logger and the Sentry path, 40 minutes. Method: read `src/proxy.ts`, `src/lib/request-id.ts`, `src/instrumentation.ts`, the logger, the scrubber and the Sentry config at 81d367a, then probe through the specs above (no manual browser session; the app has no UI change). Findings are the observations in section 7.

## 6. Defects

| ID | Title | Severity | Status | Linked AC |
|----|-------|----------|--------|-----------|
| DEF-043 (Jira NUT-224, GitHub #147) | WebKit: NUT-17 AC2-07 counts messages without waiting, NUT-14 AC3-12 hydration race recurs (test, intermittent; not caused by NUT-116) | **Sev-4** | New | none of NUT-116 |

Sev-1: 0, Sev-2: 0, Sev-3: 0, Sev-4: 1 (not a NUT-116 defect). The gaps QA reproduced against e4a10a6 (QLT-04 unknown keys and forged fields; SEC-01 `fingerprint` and raw `transaction`; release-health sessions) are the reviewers' findings and rulings R1, R3 and QLT-04, already fixed in 81d367a; they are not new defects.

QA's own test defects, found and fixed before any final run (never in a pushed version except as listed): TD-1 a `Windows` backslash path broke the virtual TypeScript program of the AC-2 spec (fixed with forward slashes); TD-2 the AC-3 scan counted a conditional of two `AUTH_EVENTS` names as a literal (fixed with `isFromSet`); TD-3 the AC-4 oracle was too strict for the shape-based SDK-set fields (see O-1); TD-4 placeholders in the QA specs appeared in envelopes through the SDK's source-context lines (moved to `tests/support/nut-116-placeholders.ts`); TD-5 three type errors that `tsc` reported on the pushed head (fixed in `f728725`); TD-6 a credential-looking literal in an e2e spec was flagged by Gitleaks in CI (run-time values in `84e236c`; the Gitleaks job of CI run 50894794505 on 81d367a reports "No leaks detected").

## 7. Observations (none is a defect against an AC)

| ID | Observation | For |
|----|-------------|-----|
| O-1 | The scrubber's shape rules let a word-shaped value through the SDK-set fields `platform`, `mechanism.type` and integration names. Those fields are set by the SDK, not by app data, so this is not exploitable today. | reviewer-security (info) |
| O-2 | The SDK sends 5 source lines around each frame (`frameContextLines: 5`). My test placeholders appeared in envelopes through the throw sites in my own spec files until I moved them. A person who writes personal data into source near a `throw` would send it. | developer, standards (info) |
| O-3 | Static assets (`/_next/static`, `/_next/image`, `favicon.ico`) are excluded by the proxy matcher and carry no `x-request-id`. Intended. | none |
| O-4 | Framework stderr text (QLT-11) is outside the logger. The DB-down e2e scans all server output for the typed values and the DB probe string: clean. | none |
| O-5 | R2 characterisation: a bypassed `init` with `SENTRY_TRACES_SAMPLE_RATE=1` does trace. The boot refusal of S6 is the only control; there is no second line. Pinned by QA-6.5 so a change is noticed. | architect (accepted per R2) |
| O-6 | The SDK runs each integration's `setupOnce` once per process, so session behaviour can only be proven one scenario per test file. The multi-state matrix (QA-5.1) checks sessions after the first `init` only weakly; the isolated files are the evidence. | none |
| O-7 | Vitest prints `MaxListenersExceededWarning` (uncaughtException and unhandledRejection listeners) when several files init Sentry in one worker. A warning, not a failure. | none |
| O-8 | The doc comment on `REQUEST_ID_PATTERN` in `src/lib/request-id.ts` still cites "NUT-116 A-01", which R4 made obsolete. | developer (nit) |

## 8. Not done, and why

- **Mutation testing** on the production code: not run (no scratch clone; an earlier command that removed a probe file was denied by the permission system, and I did not retry it by another route). Sensitivity is shown instead by the failing-then-passing runs against e4a10a6 (QLT-04, SEC-01, the VERCEL session case) and the QA-5.2c control.
- **Vercel and preview checks** (real edge header behaviour, preview cold start, a real DSN): not possible before H6b.
- **Full `npm test`, lint and build trace checks (T5, T7)** were not re-run by QA; CI on the same head is the evidence.
- **Manual browser exploratory session**: none (no UI change).
- The private database `nutrelia_e2e_qa116` is left for the housekeeper to drop.

## 9. Commands (head 81d367a, from `wt-s2-dev7`, build-lock-3 through `locked3.sh`, database `nutrelia_e2e_qa116`, ports 3516 and 3616)

1. `npm run build`
2. `npx playwright test e2e/nut-116-qa-request-id.spec.ts e2e/nut-116-qa-server.spec.ts --project=chromium --workers=1 --retries=0 --reporter=list,json`
3. `E2E_ALL_BROWSERS=true E2E_BROWSER=firefox npx playwright test --workers=1 --retries=0 --reporter=list,json` (and the same with `webkit`)
4. `npx vitest run tests/acceptance/nut-116 --maxWorkers=1 --coverage.enabled=false`

Environment for the e2e runs: `E2E_PORT=3516`, `E2E_QA116_PORT=3616`, `APP_ENV=ci`, `EMAIL_TRANSPORT=outbox`, `DATABASE_URL` pointing at the private database (the local docker credentials from `docker-compose.yml`).

## Hand-off notes
- Servers and browsers started by QA are stopped; the lock is released by the wrapper.
- Story status is not changed by QA (verdict only; master's G7 decision moves it).
