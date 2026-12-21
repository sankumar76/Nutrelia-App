# Review Report — NUT-116 — Security (re-review)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-security |
| Review round | 2 |
| Base…branch | delta `e4a10a6..81d367a` on `feat/NUT-116-observability-core` (PR #125); `.env*` excluded |
| Commit reviewed | 81d367a (CI run 50894794505 green) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four round-1 findings are fixed as architecture v1.0.27 ruled (R1, R3, R4). The `integrations` value matches the
S3 shape exactly. Tripwires T5 and T7 check that shape node by node, and their must-fail fixtures cover the realistic
bypasses. **I accept the C54 (b) fallback for control (b).** I traced it in the SDK source:
`httpIntegration({ sessions: false })` feeds `httpServerIntegration`, and with `sessions` false that integration never
calls `recordRequestSession`. Nothing else in the installed SDK records request sessions on Next.js. A cheap runtime
check would close the remaining gap (SEC-R2-01). The `.gitleaksignore` entry is exact, and the value it covers opens
nothing. The tests of other stories are not weakened compared with `master`. One negative assertion added in this pass
can never fail (SEC-R2-02).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta scope | `git diff --stat e4a10a6..81d367a` | 52 files. `package.json` and `package-lock.json` are unchanged, so the round-1 dependency audit (0 vulnerabilities, signatures verified) still holds |
| Targeted unit tests | `npx vitest run --maxWorkers=1` over `sentry-scrub`, `request-id`, `proxy-request-id`, `log-event`, `tests/config/sentry-contract-integrations`, `tests/config/sentry-contract-options`, `nut-15/source-scans`, `nut-13/static-checks`, `nut-19/c73-options`, `nut-19/c73-scope`, `api/health/route`, `resend-adapter`, `outbox-adapter` | 13 files, 532 passed, 0 failed. Free memory was 8.2 GB before the run (above the 3 GB stop line) |
| SDK source trace | `@sentry/nextjs` `build/cjs/server/index.js:82-91`; `@sentry/node` `build/cjs/index.js:79-82`, `:333-357`, `:3238-3259`; `@sentry/core` `build/cjs/server.js:2698-2717`, `:2799-2808`; repo-wide grep for `recordRequestSession` / `startRequestSession` | The Next.js init replaces the default `Http`, and the user's `integrations` function receives that replacement and filters it out. `sessions: false` reaches `httpServerIntegration` (`sessions: options.sessions ?? true`), and request sessions are recorded only `if (sessions)`. The only other caller is `server-utils` `index.request-handler.js`, which is opt-in (`options?.sessions`) and not imported by `@sentry/nextjs`. `ProcessSession` is the other default source, and it is filtered out |
| Secret scan (delta) | Grepped the added lines for key, secret, token, password, DSN, bearer, private key, AWS, `ghp_`, Resend `re_` and `user:pass@` patterns. gitleaks is not installed locally; CI `security` (gitleaks) passed on 81d367a | Synthetic values only: `qa116-*` placeholders, `Tr0ub4dor&3 horse`, and `https://publickey@o0.ingest.example.test/1` (reserved `.test` TLD, never resolves) |
| gitleaks fingerprint | `git show f728725:e2e/nut-116-qa-server.spec.ts`, `git log --all -S`, `git grep` at head | Line 172 is `const DB_SECRET = "qa116-db-secret-0001"`, used only in `postgresql://qa116user:…@127.0.0.1:55999/qa116none`: a loopback address, a dead port, a made-up user and database. The value appears only in f728725; 84e236c replaced it with `qa116-probe-${randomBytes(6)}`, and it is absent at 81d367a |

## Prior findings
| ID | Prior severity | Status | Evidence |
|----|----------------|--------|----------|
| SEC-01 | Minor | **Fixed** (R3) | `src/server/log/sentry-scrub.ts`: `routeOf` is removed, `transaction` and `fingerprint` are no longer in `ScrubbedEvent` or the builder, and the header comment says why. `sentry-scrub.test.ts` and the envelope test assert that neither key is present anywhere in the serialised envelope |
| SEC-02 | Minor | **Fixed** (R1) | `src/sentry.server.config.ts:44-49` is the exact v1.0.27 shape. Every AC-5 case stubs `VERCEL_GIT_COMMIT_SHA` and asserts `event`/`client_report` items only (`client_report` keys are pinned), with no `session` or `sessions` item. Case (a) has a control that fires. Case (b) uses the fallback, accepted below |
| SEC-03 | Minor | **Fixed** (R4) | `src/lib/request-id.ts:22-23` is `generateRequestId()` = `crypto.randomUUID()`; `src/proxy.ts:38` uses it. `VERCEL_ID_HEADER`, `resolveRequestId` and the `process.env.VERCEL` read are gone. Spoof tests cover `VERCEL` both unset and set |
| SEC-04 | Minor | **Fixed** | `tests/acceptance/nut-15/source-scans.test.ts:55-61`: only the literal `"NEXT_PUBLIC_SENTRY_"` is removed from `sentry-env.ts` before the same `not.toMatch(/NEXT_PUBLIC_/)` |

## Rulings and developer items
| Item | Result |
|------|--------|
| **R1 `integrations` shape** | Matches arch §8 S3 (v1.0.27) verbatim, including the exact `httpIntegration` options |
| **T5 `integrations`** (`tests/support/sentry-contract-integrations.ts`) | Required, exactly once, and a plain `PropertyAssignment`. The value must be an arrow function with one untyped identifier parameter whose body is an array literal of exactly two elements: (1) a spread of `P.filter(Q => Q.name !== "ProcessSession" && Q.name !== "Http")`, either order or side, `&&` only, no `?.`; (2) `httpIntegration({ disableIncomingRequestSpans: true, sessions: false })`, imported by name, with exactly those two keys holding literal `true`/`false`. The spread and cast scan skips only that one property's subtree, and the shape check rejects any cast or spread inside it. **Must-fail fixtures (23)** cover: absent, array form, a variable, a block body, each comparison missing, `\|\|`, `===`, `sessions: true`, `sessions` absent, `disableIncomingRequestSpans` absent or `false`, a third key, a third element (`spotlightIntegration()` or any factory), the elements swapped, a second spread, a typed parameter, a cast, `map`, `.id`, `defaultIntegrations` present, and a duplicate key |
| **T7 `httpIntegration`** | Allowed only in `src/sentry.server.config.ts`, only as the callee of one direct call. Fixtures fail an import or namespace read in another file, a second call, an alias, and the namespace-call form (T5) |
| **Developer item 1: C54 (b) fallback for control (b)** | **ACCEPTED.** The Vitest worker does not hook the HTTP server instrumentation, so a request-aggregate probe there would always pass and prove nothing. The fallback rests on three things: (i) `getIntegrationByName("ProcessSession")` is `undefined` with the real options and defined in the control, so that check can fail; (ii) T5 pins `sessions: false` in source; (iii) the SDK trace above shows `sessions: false` disables the only request-session recorder the Next.js server path uses. Residual: (ii) checks what we pass, not what the SDK ends up installing. SEC-R2-01 closes that with one runtime assertion. It is not a merge condition |
| **Developer item 2: `.gitleaksignore`** | **CONFIRMED.** One line, `f728725fac656fa1de2928876c1d2aa783cc668b:e2e/nut-116-qa-server.spec.ts:generic-api-key:172`: a full commit SHA, one path, one rule and one line, with no glob, regex or path-only entry, plus a comment matching the earlier entries. The value opens nothing (Checks Run). The suppression cannot hide a future secret, because it is tied to that commit and line |
| Other stories' tests | **Not weakened compared with `master`.** NUT-12 AC6-05 e2e: now parses the `health.db.failed` JSON line, pins its exact keys (`event, level, reason, requestId`), the reason list and the ID format, and keeps the no-URL, password and detail checks (stricter). NUT-12 `ac6-health.test.ts` and `tests/integration/health.test.ts`: the old text-line matches become exact `toEqual` on the JSON line; SEC-06 now also forbids any `console.` in the route and pins one `logError` (stricter). NUT-13 `static-checks`: the scan widens from `console.*` to `console.*` + `logError`/`logWarn` (stricter). NUT-19 `c73-fixtures` / `c73-options`: the required `integrations` key is added to the compliant fixtures; all negative fixtures remain. `sentry-contract-options`: "integrations: []" and "integrations: (defaults) => defaults" moved into the stricter integrations suite (array form, block or variable body). NUT-15: SEC-04 fixed. **Exception:** the negative assertions edited in `auth-login` and `auth-session` can never fail (SEC-R2-02). Compared with `master` the tests still pin the new names, but the round-1 "old name absent" check is lost |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| SEC-R2-01 | Minor | `tests/integration/sentry-envelope.test.ts:520-525` | A04; arch §8 C54 (b) fallback; NFR-04 | The fallback proves that `ProcessSession` is gone and that the source passes `sessions: false`. It does not prove that the `Http` integration the SDK actually installed has sessions off. A later SDK change could reorder or re-add integrations (for example a Next.js init that appends its own `Http` after the user function). T5 would still pass, and request `sessions` aggregates would flow on Vercel. | Low today: the version is pinned exactly and the SDK trace is clean. It matters at the next `@sentry/nextjs` bump | Add one assertion to the fallback case: `expect((Sentry.getClient()?.getIntegrationByName("Http") as { serverRequestOptions?: { sessions?: boolean } } \| undefined)?.serverRequestOptions?.sessions).toBe(false)`, and `.not.toBe(false)` in the control. This can go into the next pass or a follow-up |
| SEC-R2-02 | Minor | `tests/integration/auth-login.test.ts:255`; `tests/integration/auth-session.test.ts:161` | A09 (event-name integrity for alerting); cross-ref reviewer-quality QLT-09 | `logged = JSON.stringify(mock.calls)` escapes the inner quotes of each JSON line, so `'"event":"login.failed"'` (and `logout.failed`) can never appear. Verified with node: a line whose event is `login.failed` stringifies to `\"event\":\"login.failed\"`. The negative check is therefore always true. | A regression that logs the retired fault names next to the new ones would pass. No data exposure. Nothing in `src/` guards these two non-`auth.` literals (QLT-07 is still open) | Parse the calls instead: `const events = vi.mocked(console.error).mock.calls.map(([line]) => (JSON.parse(String(line)) as { event?: string }).event); expect(events).toContain("auth.login.error"); expect(events).not.toContain("login.failed");` Use the same pattern for logout |
| SEC-R2-I1 | Info | `src/server/log/log-event.ts:28-45` | AC-2, CWE-117 | **Good.** `line()` copies only `code`, `reason`, `status` and `key_type` by name, so a variable, spread or cast cannot smuggle `email`, `event`, `level` or `requestId` into a line. `requestId` comes only from the carrier and is added last | | |
| SEC-R2-I2 | Info | `src/app/api/health/route.ts:18-24`; `src/server/email/resend-adapter.ts:168-174`; `src/server/email/outbox-adapter.ts:16`, `:35` | NFR-04, NFR-13 | **Good.** Health and email failures now go through `logError`/`logWarn` with fixed `OPS_EVENTS` names. Fields are limited to `reason` (a fixed list) or the provider's numeric `status`; the provider message, thrown error, address, subject and connection string are never logged | | |
| SEC-R2-I3 | Info | `src/sentry.server.config.ts:44-49` | A05 | The replacement `httpIntegration` still creates breadcrumbs for outgoing requests. `beforeSend` drops `breadcrumbs`, and the T5 fixtures forbid `beforeBreadcrumb`, so nothing leaves. No action | | |
| SEC-R2-I4 | Info | `e2e/nut-116-qa-server.spec.ts:18`; `tests/support/nut-116-placeholders.ts:22` | A10 / test hygiene | The servers the QA specs spawn with `SENTRY_DSN` use `o0.ingest.example.test`, a reserved TLD, so no envelope can leave CI even if the stub is bypassed. Good | | |

## Issues for other roles
- **reviewer-quality:** SEC-R2-02 duplicates the intent of QLT-09; please confirm the parse-based assertion in your
  re-review.
- **solution-architect:** none new. Consider adding to §8 S1 a note that every `@sentry/nextjs` bump re-runs the
  SDK-source trace of `sessions`, or relies on SEC-R2-01 once it is in.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS · Blocker 0 · Critical 0 · Major 0 · Minor 2 · Info 4. Round-1 SEC-01 to SEC-04 are all Fixed; the C54 (b) fallback is ACCEPTED; the `.gitleaksignore` entry is CONFIRMED
- Artefacts written/updated: `docs/06-reviews/NUT-116/security-r2.md` (branch `docs/NUT-1-status-sprint-02`)
- Jira / GitHub updates: NUT-116 hand-off comment; PR #125 summary comment
- Open questions: none
- Risks raised: none new (SEC-R2-01 is a hardening item for the next SDK bump)
- Recommended next agent: orchestrator. Security does not block the story gate; SEC-R2-01 and SEC-R2-02 can go into
  a final small pass or a follow-up issue
