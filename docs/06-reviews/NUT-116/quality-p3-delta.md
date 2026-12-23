# Review Report — NUT-116 — Quality (D-064 P3 merge-resolution delta)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | P3 delta (second merge, C100 / D-065) |
| Base…branch | `66fddf9..efe1a94` and `61a5a30..efe1a94` (`feat/NUT-116-observability-core`, PR #125) |
| Commit reviewed | `efe1a94` (merge; parents `61a5a30`, `66fddf9`) |
| Date | 2026-12-23 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The resolution matches architecture v1.0.29 §8 "Proxy order with the request ID", §9.3 and §16. All of T1 to T12 are present and correct, and C98 part (2) holds. The four disclosed deviations are sound, and each one keeps or strengthens what it touches. `git show --remerge-diff efe1a94` shows the developer hand-resolved four conflicts (`proxy.ts`, `env-schema.ts`, `auth-service.ts`, `nut-12/helpers.ts`), and each one is a correct union. There are no Blocker, Critical or Major findings. Two Minor test-adequacy items, plus Info notes.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Resolution delta | `git diff 66fddf9 efe1a94`, `git diff 61a5a30 efe1a94` (`.env*` excluded, not read) | Read in full for the T1–T12 files and the overlap files |
| Hand-resolved hunks | `git show --remerge-diff efe1a94 -- . ':!.env*'` | 4 content conflicts, each resolved as §16 says |
| Conflict markers | `git grep -nE "^(<<<<<<<\|>>>>>>>\|=======$)" efe1a94` (excluding `*.md`, `.env*`) | none |
| Email-module log calls | `git grep -nE "console\.\|log(Error\|Warn\|Info)\(" efe1a94 -- src/server/email src/server/services/email.ts …` | 6 calls, all `OPS_EVENTS.*`; no `console.*`; no literal `logError` anywhere in `src/` |
| CI | `gh run view 51308203038` | `pull_request`, success 4/4. Checked out `pull/125/merge` = `4e70124` (parents `23556ab`, `efe1a94`), so it ran against current `master`, which includes #94 and architecture v1.0.30 with the ops table. Vitest 228/228 files. `auth-events.test.ts` 8/8, `ac3-events` 11/11, `proxy.test` 40/40, `proxy-request-id` 21/21, `env.test` 112/112, `create-email-sender.test` 31/31 |
| Mergeability | `gh pr view 125`; `git merge-tree efe1a94 origin/master` | MERGEABLE / CLEAN; no conflicts with `23556ab` |
| Local test run | — | Not run (brief: no tests or builds). CI on the merge ref is the evidence |

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix | Verdict |
|----|----------|-----------|-----------|-------|--------|---------------|---------|
| QLT-01 | Minor | `e2e/nut-98-qa-dev-gate.spec.ts:200-202` | T3, NUT-98 AC6-15, C100 | `String(answer.headers["x-request-id"])` turns a missing header into `"undefined"`, which matches `^[A-Za-z0-9:_-]{8,128}$` (9 letters). The per-answer regex check therefore cannot catch a missing ID. Only `new Set(ids).size === 3` catches it, and only when two or more answers lack the header. | If one failure kind (for example garbage credentials) ever returned a 401 without `x-request-id`, T3 would still pass. T1 (unit) and T2 (e2e, `toMatch` on the raw value) would still catch it, so the remaining exposure is small. | Assert on the raw value: `const ids = [none, wrong, garbage].map((a) => a.headers["x-request-id"]); for (const id of ids) expect(typeof id === "string" ? id : "").toMatch(RE);` or `expect(id).toEqual(expect.stringMatching(RE))`. | Non-blocking; route to #148 / the next change to this spec |
| QLT-02 | Minor | `src/proxy.test.ts:98-117` | §8 "Its headers are exactly …", T1 | §8 fixes the exact 401 header set (`WWW-Authenticate`, `Cache-Control`, `Content-Security-Policy`, `x-request-id`). T1 checks that those four are present and that `x-middleware-next`, `x-middleware-rewrite`, `x-middleware-request-x-request-id`, `set-cookie` and `location` are absent. Nothing pins the full set. The code is correct by inspection (`proxy.ts:78-88`), and T1 covers everything §16 asks for. | A later header added to `devPagesChallenge` (for example one derived from the request) would pass every test. That is the oracle class §8 rules out. | One assertion in the AC-6 `it.each`: `expect([...response.headers.keys()].sort()).toEqual(["cache-control","content-security-policy","www-authenticate","x-request-id"])` (unit level; `next.config.ts` headers are not added there). | Non-blocking; route to #148 |
| QLT-03 | Info | `tests/config/auth-events.test.ts:29-30` | T10 | `end` prefers the ops heading whenever it exists anywhere after `start`. It does not take the nearer of the ops heading and `### 9.4`. In v1.0.29/v1.0.30 the heading comes before §9.4, so the result is correct today. CI on the merge ref proves the real-document path: 13 names read. Note that §16 line 3692 also contains the substring `**Email and health log events`. If the §9.3 heading were ever renamed, the reader would slice past §9.4 instead of failing. | Low. It needs a future rename of the heading, and the 13-name assertion would then probably fail loudly anyway. | Optional: `end = Math.min(...[opsStart, nineFour].filter((i) => i >= 0))`. | Info only |
| QLT-04 | Info | `docs/07-qa/defects/DEF-043-…-recurs.md:9` | D-069 (6), cross-role | The file only exists on this branch (not on `66fddf9`, not on `origin/master`), so there is no add/add clash. Deviation 4 is confirmed for both the P3 merge and the eventual squash. But the file still says `Status: New`, while D-069 recorded DEF-043 as Verified and Closed (`23556ab`, run 51166787858). The NUT-116 squash will bring a stale defect record to `master`. | Documentation only: the audit trail disagrees with the gate log. | qa-engineer updates the Status and Verified rows (on the branch before the squash, or on `master` after it). | Issue for qa-engineer; not a code finding |
| QLT-05 | Info | — | praise | The resolution strengthens several NUT-98 assertions with nothing loosened. T6 `:248` moves from `toHaveBeenCalledWith` to `toHaveBeenCalledExactlyOnceWith`. T7 `:143` and `:294` pin the exact JSON line where only a substring was checked before. T1 adds a cross-header no-echo check for `x-vercel-id` (`proxy.test.ts:136-146`), which §16 did not ask for. Every changed `expect(` line in NUT-98's specs is an addition or a strictly stronger form. | — | — | — |

## Confirmations requested by the brief

### 1. `proxy.ts` step order and the 401 header set vs §8
| §8 step | `src/proxy.ts` | Result |
|---------|----------------|--------|
| 1 `createNonce()` + `buildContentSecurityPolicy` | `:34-38` | PASS |
| 2 `generateRequestId()` (never from a header) | `:39` | PASS |
| 3 gate `decideDevPagesAccess({ pathname, authorization, ...devPagesGateConfig(process.env) })`; `refused` → `devPagesChallenge(csp, requestId)` at once | `:41-46` | PASS, first decision and first branch that can end the request |
| 4 forwarded headers: copy, then `x-nonce`, request CSP, `x-pathname`, `x-request-id`, each overwriting | `:49-55` | PASS |
| 5 malformed-path rewrite or `NextResponse.next` | `:57-66` | PASS |
| 6 response CSP + `x-request-id` | `:67-68` | PASS |
| 401 headers exactly `WWW-Authenticate`, `Cache-Control: no-store`, CSP, `x-request-id`; empty body; no `x-middleware-*` | `:78-88` (`new NextResponse(null, …)`, built before any forwarding) | PASS by construction (see QLT-02 for the test gap) |
| Code comments: `devPagesChallenge` wording; merged doc comment names C46, C100, NFR-13; "added by a later story" dropped | `:12-32`, `:72-77` | PASS |
| STD-10 (b): `process.env.VERCEL` never named, `x-vercel-id` never read | source scan `proxy-request-id.test.ts:89-93` | PASS (`devPagesGateConfig(process.env)` passes the whole object; it is a gate input, never an ID input, §9.3) |

### 2. T1–T12
| T | Location | Present | Correct | Note |
|---|----------|---------|---------|------|
| T1 | `src/proxy.test.ts:112-146` | yes | yes | valid ID, no `x-middleware-next` / `-rewrite` (`rewrittenTo`, `:12`) / `-request-x-request-id`; two refused differ (`:127`); client ID not echoed (`:136`). QLT-02 |
| T2 | `e2e/nut-98-dev-gate.spec.ts:37,47` | yes | yes | title gains "a request ID"; `toMatch` on the raw value, so a missing header fails |
| T3 | `e2e/nut-98-qa-dev-gate.spec.ts:196-202` | yes | yes, with QLT-01 | the identity check on status, body, `WWW-Authenticate` and `Cache-Control` is unchanged (`:190-195`) |
| T4 | `src/proxy-request-id.test.ts:26-47` | yes | yes | `it.each` pins `APP_ENV=ci`, `DEV_PAGES_KEY=""`; new hosted case gives 401, valid ID, `forwardedId` null; `afterEach(vi.unstubAllEnvs)` present (`:21-23`) |
| T5 | `src/server/email/create-email-sender.test.ts:177-184` | yes | yes | exact JSON `{"level":"error","event":"email.preview.recipient_refused"}` via `toHaveBeenCalledExactlyOnceWith`; address, domain and subject sentinels kept |
| T6 | `tests/integration/email-outbox.test.ts:249-252`, `:457-459` | yes | yes | both events exact; the `gmail` no-domain check is kept; exactly-once is now stronger |
| T7 | `tests/integration/qa-nut-98-sender.test.ts:135-144`, `:293-294` | yes | yes | Set-size-1 and count bounds kept; exact JSON added; the purge line keeps `not.toMatch(/boom\|postgresql\|qa98/i)` (no-SQL check) |
| T8 | `tests/acceptance/nut-116/ac3-events.test.ts:39-40,178`; `e2e/nut-116-qa-server.spec.ts:44-45,306` | yes | yes | "seven" in both titles; QA-3.3 `OPS_EVENTS` equality and "every member used" cover the new keys |
| T9 | `ac6-environment.test.ts:33`; `vercel-build-sentry-env.test.ts:29` | yes | yes | stops the "bad DSN exits 1" case passing vacuously |
| T10 | `tests/config/auth-events.test.ts:19-30,128-142` | yes | yes | self-test added; real document path proven by CI on the merge ref (v1.0.30 on `master`). QLT-03 |
| T11 | `e2e/nut-116-qa-server.spec.ts:130-133` | yes | yes | `VERCEL=1` kept, `VERCEL_ENV=development`, so `isVercelDeployment` is false and the server stays on `ci`; the intent (VERCEL=1 never makes `x-vercel-id` an input) is unchanged |
| T12 | `src/server/config/env.test.ts:498-531` | yes | yes | three cases as §16; `parseEnv` runs `forbiddenSentryVariables` as its first statement (`env-schema.ts:223-226`), and the second case asserts `variables === ["SENTRY_ENVIRONMENT"]` with no DSN, key or value echoed |

### 3. C98 part (2) (D-065 (2))
- Email-module log calls at `efe1a94`: `create-email-sender.ts:26`, `outbox-adapter.ts:16,35`, `resend-adapter.ts:168,174`, `services/email.ts:30`. All six take `OPS_EVENTS.*`. **PASS.**
- No `console.*` in `src/` outside `log-event.ts` and `instrumentation.ts`. Both were on the QA-3.3 allow-list before the merge (`ac3-events.test.ts:196`). **PASS.**
- No free-text `logError`/`logWarn`/`logInfo` anywhere in `src/` (a literal-first-argument grep finds only a doc comment in `log-event.ts:8`). **PASS.**
- **No allow-list entry added.** `git diff 61a5a30 efe1a94 -- tests/acceptance/nut-116/ac3-events.test.ts` changes only `OPS_CATALOGUE` and one title. The QA-3.3 `allowed` set, the QA-3.2 `OWN_FILES` filter and the nut-13 AC1-06 file list and regex are unchanged by the resolution. **PASS.**
- New constants `EMAIL_PREVIEW_RECIPIENT_REFUSED` and `EMAIL_OUTBOX_PURGE_FAILED` (`ops-events.ts:20,22`) match the §9.3 rows, keys and level `error`.

### 4. Disclosed deviations
| Deviation | Sound? | Weakens anything? | Reasoning |
|-----------|--------|-------------------|-----------|
| QA-1.2 pins `APP_ENV=ci`, `DEV_PAGES_KEY=""` (`ac1-request-id.test.ts:73-78`) | yes | no | It is the same cause as T4: with no `APP_ENV` the merged gate fails closed, so `/dev/outbox` and `/dev/components` would answer 401 and forward nothing, and the test would depend on the shell. The pin copies the CI workflow, so CI results are identical. The gated-401 ID is covered by T1, T2, T3 and the new T4 case. `afterEach(vi.unstubAllEnvs)` (`:17-19`) stops leakage into QA-1.3, whose only path is `/login`. |
| T10 heading fallback to `### 9.4` | yes | no | The branch still carries architecture v1.0.24, which has no ops table. Without the fallback the reader would throw on the branch's own docs. CI on the merge ref read v1.0.30 and found 13 names, so both paths are exercised. Only the robustness note in QLT-03. |
| T7 extra `purge_failed` assertion in AC5-09 (`qa-nut-98-sender.test.ts:293-294`) | yes | no, it strengthens | It pins the exact JSON after the existing count and no-SQL checks. |
| No DEF-043 clash | yes | no | DEF-043 is absent from `66fddf9` and from `origin/master` (`23556ab`), and `git merge-tree efe1a94 origin/master` is clean. Stale status: QLT-04. |

### 5. `auth-service.ts` and `tests/acceptance/nut-12/helpers.ts`
- `auth-service.ts` (remerge-diff: an import-block conflict only). The imports are `config/env`, `email/email-policy`, `log/auth-events`, `log/log-event`, as §16 requires. All five log calls (`:126,130,161,170,192`) use `AUTH_EVENTS`. NUT-98's literals (`"register.failed"`, `"auth.signup.throttled"`) are gone. `isRefusedOnPreview` (`:150-152`) adds no log line and runs first in `createAccount`, inside the throttle's `try/finally`, as NUT-98 had it. The `email_not_allowed` refusal flows to `src/actions/auth.ts:55-60` as `VALIDATION`, so `attachRequestId` leaves it alone. The module-level `next/headers` mock (`auth.test.ts:20`) covers NUT-98's new `describe` (`:57`). **Correct.**
- `helpers.ts` `SEED_DEPENDENCIES` (`:73-82`) keeps both `dev-pages-config.ts` and `sentry-env.ts`. That closure is complete: `env-schema.ts` imports both, `dev-pages-config.ts` imports only a type from `env-schema.ts`, and `sentry-env.ts` has no imports. **Correct.**
- `env-schema.ts` (also hand-resolved). The imports run `zod-config`, `dev-pages-config` with its re-export block, then `sentry-env`. The base key order is `DEV_PAGES_KEY` `:99`, `VERCEL`/`VERCEL_ENV`/`VERCEL_*URL` `:106-110`, `SENTRY_DSN` `:116`. The `vercel-hosted` rule is first in `superRefine`, and the S6 check is the first statement of `parseEnv`. **Correct.**

## Reviewer-specific table: AC conformance (delta only)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| NUT-116 AC-1, "every response carries `x-request-id`" incl. the `/dev/*` 401 (§9.3 v1.0.29) | `proxy.ts:39,46,85` | T1, T2, T3, T4; QA-E1 unchanged | PASS |
| NUT-116 AC-1 (b), email lines through the structured logger with fixed names | `create-email-sender.ts:26`, `services/email.ts:30`, `ops-events.ts:20,22` | T5, T6, T7, T8, QA-3.2, QA-3.3, nut-13 AC1-06 scan | PASS |
| NUT-116 AC-3, auth catalogue = set (13), unaffected by the ops table | `auth-events.ts` (unchanged) | T10 + CI on merge ref | PASS |
| NUT-116 AC-6, S6 refusal first, alongside NUT-98's schema rules | `env-schema.ts:223-226` | T9, T12 | PASS |
| NUT-98 AC-6, the 401 is the same for every failure kind (no oracle) | `proxy.ts:78-88` | AC6-15 identity unchanged + T3 | PASS (QLT-01) |
| NUT-98 AC-2 / AC-5, no address, domain, subject or SQL in the lines | as above | T5–T7 privacy checks kept | PASS |
| NUT-98 AC-4, preview address refusal | `auth-service.ts:150-155`, `actions/auth.ts:55-60` | `auth.test.ts:57-` (merged unchanged) | PASS |

## Issues for other roles
- **qa-engineer:** QLT-04 (DEF-043 Status row is stale against D-069 (6)).
- **orchestrator:** QLT-01 and QLT-02 fit #148 (NUT-116 Minors). Neither changes behaviour, and neither needs a new head before the squash.
