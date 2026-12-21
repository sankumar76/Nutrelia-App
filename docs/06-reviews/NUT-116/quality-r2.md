# Review Report — NUT-116 — Quality (round 2)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 |
| Base…branch | `e4a10a6..81d367a` on `feat/NUT-116-observability-core` (PR #125), `.env*` excluded |
| Commit reviewed | 81d367a (CI 50894794505 green per the brief) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Every round-1 Critical and Major is closed. QLT-01, QLT-04 and QLT-05 are fixed in code, with tests that would have caught them. QLT-02 and QLT-03 are closed by the product-owner and architect rulings (Jira 15605, 15606, 15607; architecture v1.0.27 R1 to R5), and the AC-6 characterisation test exists twice and passes. The envelope proof no longer depends on the machine: it passes 20/20 with `GIT_COMMIT` or `GITHUB_SHA` set (5 failed in round 1). Release-health sessions are off, and QA's control in a fresh file proves the probe sees both `session` and `sessions` when they are on. The other stories' tests are equal or stronger. Two new Minor findings and two Info notes are left; none blocks the story gate.

| Severity | Count (new in round 2) |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 (plus QLT-10 and QLT-11 from round 1, still open as Info) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Targeted unit and acceptance tests (36 files: `tests/acceptance/nut-116/*`, `src/server/log`, request-id, proxy, health route, email adapters, contract-integrations/options, auth-events, nut-13 static, nut-15 scans, `tests/acceptance/nut-19/*`, age-gate redaction) | `npx vitest run --maxWorkers=1 <files>` at 81d367a | 36 files, 1307 passed, 1 todo, 0 failed |
| Integration tests: envelope, health, nut-12 AC-6 health, auth-login, auth-session | same | 5 files, 108 passed |
| Envelope test with `GIT_COMMIT` set (failed 5/16 in round 1) | `GIT_COMMIT=<sha> npx vitest run --maxWorkers=1 tests/integration/sentry-envelope.test.ts` | 20 passed |
| Envelope test with `GITHUB_SHA` set | same, with `GITHUB_SHA` | 20 passed |
| SDK source check of the `Http` replacement | `@sentry/nextjs/build/cjs/server/index.js:82` | The SDK's own default is `httpIntegration({ disableIncomingRequestSpans: true })`. The project's replacement differs only by `sessions: false`, as R1 requires |
| Build, lint, tsc, full suite, e2e | not run (brief: memory WARN, no lock) | CI 50894794505 on 81d367a is reported green; not re-verified. The QA e2e specs were read, not run |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Critical | **Fixed** | `src/app/api/health/route.ts:16-26` runs in `withRequestContext` and logs `logError(OPS_EVENTS.HEALTH_DB_FAILED, { reason })`. The four email lines use `logError`/`logWarn` with `OPS_EVENTS` (`outbox-adapter.ts:16,35`, `resend-adapter.ts:168-174`). Tests: `route.test.ts`, the adapter tests, `tests/integration/health.test.ts` (exact JSON line with `requestId`), nut-12 AC6-05. `OPS_EVENTS` equals the R5 catalogue (`ac3-events.test.ts:176`) |
| QLT-02 | Critical | **Closed by ruling** | PO 15605 option (a): the fields are deferred to NUT-220; architecture v1.0.27 R5. No code change, as expected |
| QLT-03 | Critical | **Closed by ruling** | AC-6 reworded (15605, confirmed R2). The characterisation test exists: `tests/integration/sentry-envelope.test.ts:699` ("a bypassed init with SENTRY_TRACES_SAMPLE_RATE=1 does send a transaction", accepting `span` or `transaction` items) and QA's `tests/acceptance/nut-116/ac6-tracing-bypass.test.ts`. Both pass |
| QLT-04 | Major | **Fixed** | `log-event.ts:28-52` copies only the `LOG_FIELD_NAMES` keys, then `requestId` from the carrier. `log-event.test.ts` covers a variable, a `{ code, ...meta }` spread, a cast with a forged `event`/`level`/`requestId`, and a forged `requestId` inside a request, all asserted at run time. See QLT-R2-02 for one residual |
| QLT-05 | Major | **Fixed** | A release is always known (`sentry-envelope.test.ts`, `beforeEach` stubs `VERCEL_GIT_COMMIT_SHA`), with the precondition asserted (`getOptions().release` truthy). `expectCleanEnvelopes` rejects `session`/`sessions` and lets `client_report` through only with drop counts. Sessions are off in `src/sentry.server.config.ts:44-49` (R1 exact shape, pinned by T5/T7 in `sentry-contract-integrations.test.ts`). The control (a) shows the same options without `integrations` do send a `session`. QA files `ac5-sessions-off-{gitcommit,vercel}.test.ts` and `ac5-sessions-control.test.ts` add hostile errors, served requests and a control that sees a `sessions` aggregate. Verified machine-independent (runs above) |
| QLT-06 | Minor | **Fixed** | `nut-15/source-scans.test.ts:55-61`: only the literal `"NEXT_PUBLIC_SENTRY_"` is removed, from that one file; the scan runs on every file |
| QLT-07 | Minor | **Fixed (by QA)** | The developer listed it as a follow-up, but QA's `ac3-events.test.ts:126-133` catches any `auth\|email\|health.<word>` literal outside the two sets, and `:135-165` requires every `logError/logInfo/logWarn` call in `src/` to take its event from `AUTH_EVENTS` or `OPS_EVENTS`. The test title says "in src/server", but the loop covers all of `src/` |
| QLT-08 | Minor | **Fixed (by QA), not run** | `e2e/nut-116-qa-request-id.spec.ts` covers Server Action POSTs on `/login` and `/register`, `/dev/components`, `/dev/outbox`, every method, RSC and prefetch requests. I read it but did not run it (no e2e in this brief) |
| QLT-09 | Info | **Fixed** | `auth-login.test.ts:255`, `auth-session.test.ts:161` match `'"event":"…"'` |
| QLT-10 | Info | Not fixed (follow-up) | The `MaxListenersExceededWarning` in the envelope test remains; test noise only |
| QLT-11 | Info | Open, routed | Next.js's own uncaught-error output is outside this story (NUT-153 / reviewer-security) |

## AC conformance (after the rulings)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 (ID always generated; actions, health route, email lines) | `src/lib/request-id.ts:21-23`, `src/proxy.ts:36-38`, `route.ts`, email adapters, `actions/auth.ts` | `request-id.test.ts`, `proxy-request-id.test.ts`, `route.test.ts`, adapter tests, `ac1-request-id.test.ts`, health integration, e2e (not run) | Met |
| AC-2 (v1.0 allow-list, run-time filter) | `log-event.ts` | `log-event.test.ts`, `ac2-logger.test.ts`, age-gate pin | Met (QLT-R2-02 Minor) |
| AC-3 (13 auth events; R5 ops events) | `auth-events.ts`, `ops-events.ts` | `auth-events.test.ts`, `ac3-events.test.ts` | Met |
| AC-4 (contract; R3 drops `transaction`, `fingerprint`) | `sentry.server.config.ts`, `sentry-scrub.ts` | tripwires, `sentry-scrub.test.ts`, `ac4-scrubber.test.ts`, envelope `DROPPED_KEYS` | Met |
| AC-5 (no PII; no session items; release known; control) | `sentry.server.config.ts:44-49`, scrubber | envelope test, `ac5-release-envelope`, `ac5-sessions-*` | Met |
| AC-6 (reworded; characterisation) | `sentry-env.ts`, `env-schema.ts`, `instrumentation.ts` | `sentry-env.test.ts`, `instrumentation-sentry-env.test.ts`, `ac6-environment`, `ac6-tracing-off`, `ac6-tracing-bypass`, envelope `:699` | Met |

## Findings (new in round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-R2-01 | Minor | `tests/integration/sentry-envelope.test.ts:499-511` (case "(b)"), `:513-525` (fallback comment and case) | Test adequacy (a probe must be able to fire); AC-5 / C54 (b) | The developer's case "(b)" serves a request and asserts no `sessions` item. As the fallback comment admits, it cannot fire in this file: the HTTP server instrumentation is not hooked here, so it would pass even with sessions on. The fallback's premise, "the control for (b) cannot produce a `sessions` item inside the Vitest worker", is contradicted by QA's `tests/acceptance/nut-116/ac5-sessions-control.test.ts`. In a file of its own, with the first `init` in the worker, it does see a `sessions` aggregate. It passed in my run. | A vacuous assertion reads as evidence. The PR asks reviewer-security to accept a fallback that is no longer needed. | Delete case "(b)", or rename it and point its comment at `ac5-sessions-off-*.test.ts` plus `ac5-sessions-control.test.ts` as the real (b) proof and control. Keep the `ProcessSession` check. Tell reviewer-security that (b) is proven directly, so the fallback ruling is moot. |
| QLT-R2-02 | Minor | `src/server/log/log-event.ts:28-33` | AC-2; maintainability | `as const satisfies readonly (keyof LogFields)[]` proves the tuple is a **subset** of `LogFields`, not that it is **complete**. A field later added to `LogFields` (NUT-220 adds three) but not to the tuple compiles, and is dropped at run time without a sound. `log-event.test.ts` "keeps every listed field" uses `ALLOWED`, and nothing forces a new optional field into it. The NUT-19 pin forces a test edit, but not this one. | NUT-220's `route`/`durationMs` could ship never logged, with green tests. | Add a compile-time completeness check beside the tuple, e.g. `type Unlisted = Exclude<keyof LogFields, (typeof LOG_FIELD_NAMES)[number]>; const allListed: [Unlisted] extends [never] ? true : never = true; void allListed;`, or derive `LogFields` from the tuple. **Test:** `tsc` fails when a field is added to one but not the other. Can go to NUT-220. |
| QLT-R2-03 | Info | `tests/integration/sentry-envelope.test.ts:37-42` (745 lines) | STD-02, Coding Standards §1 | **My view on STD-02:** keeping one file is acceptable for this story, and the inline justification is accurate: T8 pins this path and its strings, and the hoisted `vi.mock` must record every init. Part of the reasoning ("a split would copy that harness") is weaker now. QA's `tests/support/nut-116-sentry-harness.ts` shows the harness can live in a module that a hoisted mock imports (`initWithStubTransport`), and QA's per-file layout was needed anyway because the SDK sets integrations up once per process. | Size only; every case is readable and named. | No change for the gate. When the file next grows, move the S6/SEC-02 block onto the QA harness and leave the T8 strings here. |
| QLT-R2-04 | Info | `node_modules/@sentry/nextjs/build/cjs/server/index.js:84,90` (SDK, not our code) | Architecture §8 S6 | `@sentry/nextjs` `init` also reads `process.env._sentryRelease` and `_sentryRewriteFramesDistDir`. Neither starts with `SENTRY_`, so S6 does not refuse them. They only set the release string and the frame filename rewrite. With sessions off and the scrubber's `RELEASE` shape check, they do not widen data collection. | None found today; an S6 blind spot to know about. | For solution-architect / reviewer-security: record them in S6 as known non-widening names, or add an `_sentry` prefix to the refusal list. No change needed for this story. |

## Edits to other stories' tests (round 2)
| File | Change | Weakened? |
|------|--------|-----------|
| `tests/acceptance/nut-12/ac6-health.test.ts`, `tests/integration/health.test.ts` | Plain-text line replaced by an exact JSON line `{level, event, reason, requestId}`; the leak checks are unchanged; SEC-06 now requires no `console.` and exactly one `logError` | No: stronger (exact equality, key set closed) |
| `e2e/nut-12-ac6-health.spec.ts` AC6-05 | Parses each `health.db.failed` line, requires the key set to equal `event, level, reason, requestId`, the reason to come from the fixed list and the ID to be well formed, and the old text to be gone; the leak list is kept | No: stronger. Not run (e2e) |
| `tests/acceptance/nut-13/static-checks.test.ts` | Scan widened from `console.*(` to `console.*\|logError\|logWarn(`, with the same forbidden-argument pattern and the non-vacuous count | No: wider. It does not cover `logInfo`, but the email code has none |
| `tests/acceptance/nut-15/source-scans.test.ts` | Whole-file exemption replaced by removing one literal | No: closes QLT-06 |
| `tests/acceptance/nut-19/c73-fixtures.ts`, `c73-options.test.ts` | The compliant fixture gains the R1 `integrations` key and the header import; the must-fail fixtures are unchanged | No: tracks the amended T5 |
| `tests/integration/auth-login.test.ts`, `auth-session.test.ts` | Retired-name assertion now matches the JSON key | No: more precise |

## Issues for other roles
- **reviewer-security:** the PR asks you to accept the (b) fallback. QA's `ac5-sessions-control.test.ts` produces a real `sessions` aggregate in its own file, so (b) is proven directly and the fallback is moot (QLT-R2-01). QLT-R2-04 is for your S6 view.
- **solution-architect:** QLT-R2-04 (underscore names outside S6).
- **scrum-master / NUT-220:** carry QLT-R2-02 into NUT-220's DoR (tuple completeness before adding fields).
