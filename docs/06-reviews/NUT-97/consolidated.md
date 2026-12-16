# NUT-97 (STORY-02.05) — consolidated review, round 1 · PR #100 head bd16fd0

| Reviewer | Verdict | B/C/Ma/Mi/I | Report |
|----------|---------|-------------|--------|
| standards | APPROVE WITH COMMENTS | 0/0/0/12/4 | standards.md (da8954e) |
| quality | **REQUEST CHANGES** | 0/0/1/6/4 | quality.md (7ba0ef9) |
| performance | **REQUEST CHANGES** | 0/0/2/3/3 | performance.md (7a82ae3) |
| security | APPROVE WITH COMMENTS | 0/0/0/2/6 | security.md (016707a) |
| QA | _pending — defects are added below when reported_ | | |

G5 (orchestrator) at bd16fd0: tsc 0, lint 0, unit 150 files / 3,440 passed, 1 todo. CI 49647191153 is green.
Rulings since the PR head: ux-spec 0.9.6 (5534f20: QLT-05/06/08), architecture amendment for STD-01 (pending).

## Fix list (developer, one pass)

| # | IDs | Sev | Where | Fix |
|---|-----|-----|-------|-----|
| 1 | QLT-01 | **Major** | `login-service.ts:96`, `keys.ts:34,61` | Apply `IDENTIFIER_MAX_LENGTH` to the lower-cased form before the throttle. Test: `"\u0130".repeat(128)` → `invalid_credentials`, no row, no `auth.throttle.failed` |
| 2 | PRF-02 | **Major** | `auth-attempt-repository.ts:35-45`, `throttle.ts:144` | Cap the count read at `limit + 1` rows; same decision, no schema change. Test that the decision is unchanged at the boundary |
| 3 | PRF-01 | Major (merge order) | — | **Met:** #98 sharding is on master (1e312b5, slowest job 6m01s). Merge `origin/master` into the branch. No code change |
| 4 | QLT-04 = SEC-01 | Minor | `client-ip.ts:84-86`, `throttle.ts:246` | Name `local` and `ci` as the only relaxed environments, with an exhaustive map that fails to compile when a new `APP_ENV` is added |
| 5 | SEC-02 | Minor | `env-schema.ts:64` (and `:58`) | Reject blank or trivially weak secrets (whitespace-only, single repeated character) for `RATE_LIMIT_HMAC_SECRET` and `BETTER_AUTH_SECRET`. The error names the variable and never the value |
| 6 | QLT-02 = SEC-03 | Minor | `throttle.ts:136,206` | `key_type` on `auth.throttle.failed` names the step that failed (the account read), not the previous `IP` |
| 7 | QLT-03 | Minor | `throttle.ts:247-249` | Release the GLOBAL reservation when its count throws after the insert |
| 8 | QLT-05 | Minor | `password-field.tsx:81-91` | Show password is `disabled` while locked; a shown password is re-hidden (ux-spec 0.9.6 §4.7.2) |
| 9 | QLT-06 | Minor | `use-register-form.ts`, `password-field.tsx:53` | Re-hide a shown password after any register refusal (§4.7.3) |
| 10 | QLT-08 | Info → test | QA AC1-07/14, AC15-03 | Focus rule per 0.9.6: mouse click → User ID; Enter/Space on focused button → button. Align tests, no code change |
| 11 | QLT-07 | Minor | `tests/integration/rate-limit.test.ts:79, 239-253` | Make both assertions able to fail (hash count before/after; IPv6 /64 test uses one key) |
| 12 | PRF-03 | Minor | `throttle.ts:102-108` | Purge on write: run the `DELETE` only when due (e.g. sampled or time-gated), keeping AC-17 |
| 13 | PRF-05 | Minor | `e2e/nut-97-login-lockout.spec.ts:217, 292-325` | Move engine-independent checks out of the Chromium-only block (T2), or justify each skip |
| 14 | STD-04 | Minor | `throttle.ts:66-76` + callers | `failClosed` keeps the error class (DB outage vs code bug) in the log line, with no PII |
| 15 | STD-02, STD-03, STD-11 | Minor | functions over 40 lines / complexity; `throttle.test.ts` 507 lines | Split, or add an inline justification per §1 |
| 16 | STD-05..10, STD-12 | Minor | see standards.md | Duplicate `ClientAddress`; unused exports; naming; magic string `use-login-form.ts:53`; misplaced DEF-019 comment; `e2e/support/db.ts` client boilerplate (also PRF-07); CI step names |
| 17 | SEC-04 | Info → test | `keys.test.ts` | Add one known-answer HMAC vector (synthetic secret) |
| 18 | QLT-09 | Info | test names, PR AC table | Fix wrong AC numbers |

## Not in this PR (routed)

| IDs | To | Item |
|-----|----|------|
| STD-01 | solution-architect (in progress) | §4 C15 and the §10 tree: the throttle lives in `services/throttle.ts` |
| SEC-05 | master at the NUT-97 gate (C70) | RISK-022 residual; add sign-up griefing to the HS-6 scope |
| PRF-04, PRF-06 | backlog / master | Row-growth trigger before any deployment without Vercel Authentication; independent round trips |
| PRF-08 | product-manager | No PRD latency target for log-in or sign-up |
| QLT-10 | accepted (Sev-4 class, QA-OQ-6) | Node vs DB clock skew at the exact-second boundary |
| STD-13, STD-14 | — | WIP commit noted. `.env.example` was not reviewed (permission denial), so it is escalated to Santhosh |
| Info | — | STD-15/16, QLT-11, SEC-06..08 accepted |

## Round 2 scope
quality (QLT-01..07), performance (PRF-02/03/05), a delta confirmation by standards and security, plus QA re-verification and regression.

## QA round 1 (added by the orchestrator, 2026-12-15)

QA head `34ea7a6` on the PR branch (`git diff bd16fd0 34ea7a6 -- src prisma` is empty). Recommendation: **REJECT**. Sev-1 0, Sev-2 1, Sev-3 2. Report: `docs/07-qa/NUT-97-test-report.md` on the branch.

| Defect | Sev | Jira / GitHub | Same as fix item | Note |
|---|---|---|---|---|
| DEF-030 | **Sev-2** | NUT-168 / #107 | #1 (QLT-01) | `"İ".repeat(128)` returns INTERNAL, not invalid_credentials; reproduced independently |
| DEF-031 | Sev-3 | NUT-169 / #108 | #8, #9 (QLT-05, QLT-06) | Show password stays enabled while the form is locked; a shown password stays shown after a lock or a sign-up refusal. 3 QA e2e cases red on Chromium and Firefox |
| DEF-032 | Sev-3 | NUT-170 / #109 | #7 (QLT-03) | The hosted daily-cap reservation stays true when the count after its insert fails |

Extra items for the fix pass:
- **19 (integration).** `git merge origin/master`, never rebase. Master now has NUT-149 (6f273c4) and the design docs (b8bc212). Resolve the `tests/acceptance/nut-19/source-scans.test.ts` conflict by keeping master's by-name `_profile` form (PO OQ-4: the second PR to merge keeps the by-name form). This also unblocks CI, which GitHub does not start while the PR conflicts. AC-20 (NUT-149 migration present) is then met.
- **20 (markers).** QA marked the defect-exposing cases `it.fails` / `test.fail`. Remove each marker in the commit that fixes it; the 2 Vitest and 3 Playwright cases must then pass.
- PRF-02 did not reproduce as a measurable cost at 20 000 rows (report §6). Fix item #2 still stands: it caps the work at limit+1 and is cheap.

Re-review scope: quality, performance, a standards and security delta, and QA re-test (all three defects, the markers removed, full regression on all three engines). The gate states that HS-6 continues (C70) and covers SEC-05.

## Round 2 (added by the orchestrator, 2026-12-16)

Head reviewed: `075bebe` (delta from `34ea7a6`). CI 49706162937 green.

| Source | Verdict |
|---|---|
| reviewer-standards (`standards-r2.md`, aea38d6) | APPROVE WITH COMMENTS: 4 Minor, 4 Info; STD-07 (c) deferral accepted |
| reviewer-quality (`quality-r2.md`, 75bdc41) | APPROVE WITH COMMENTS: 2 Minor, 2 Info; DEF-030/031/032 fixed correctly |
| reviewer-performance (`performance-r2.md`, fd77775) | **REQUEST CHANGES**: PRF-02 reopened, Major; PRF-03 rebuttal accepted |
| reviewer-security (`security-r2.md`, 450a261) | APPROVE WITH COMMENTS: 0 Minor, 3 Info; `.gitleaksignore` entry correct; SEC-05 and C70 for master |
| QA round 2 | running on `075bebe` |
| solution-architect | v1.0.22 (a453a55): `auth.throttle.fault` accepted as built and in the §9.3 catalogue; covers QLT-13 (architecture half) and STD-18 |

### Fix list for the developer (round 2, one small pass)

| # | ID | Sev | Where | Fix |
|---|---|---|---|---|
| 21 | PRF-02 (reopened) | **Major** | `src/server/repositories/auth-attempt-repository.ts:43-44` | Add `orderBy: { attemptedAt: "desc" }` to the capped count, so the key index serves it (no `ORDER BY id`). The counted rows and the decision are unchanged. Add one integration assertion on the recorded SQL (`tests/support/sql-recorder.ts`) that the count orders by the attempt time and not by `id`. |
| 22 | QLT-12 | Minor | `src/components/auth/use-login-form.ts:50-55, 74-75` | Treat the Show password toggle as part of the password field when the lock engages, so focus moves to User ID instead of dropping to the page body. Add a focus assertion in your own test, and tell QA so it can extend AC1-14. |
| 23 | SEC-09 | Info (cheap) | `src/server/config/env-schema.ts` `isHostedEnv` | `HOSTED[appEnv] !== false`, so an unknown value fails closed. Add the doc comment (STD-20). |
| 24 | STD-19 | Minor | `tests/integration/rate-limit.test.ts` (423 lines) | Split it under 400 lines, with no test change. |
| 25 | STD-17 | Minor | `loginUser`, `parseEnv`, `useLoginForm`, `password-field.tsx:65/87` | Split where cheap; otherwise add the inline justification §1 asks for. |
| 26 | SEC-11 | Info | PR #100 body | Correct "16 different characters" to 8 for the AC18-05 fixture. Rewrite the body from a file. |

Not in this pass: STD-21..24, QLT-14 (share `normaliseIdentifier()` next time), PRF-04/06/07/08/09 (routed or carried), PRF-03 (rebuttal accepted by performance; master to rule).
For QA: count both `auth.throttle.failed` and `auth.throttle.fault` in AC4-06 and X-04 (QLT-13); add the sustained-flood shape to the §6 note (performance).
For master at the gate: PRF-03 ruling; C70 (HS-6 continues); SEC-05 (extend HS-6 and RISK-022 to sign-up); QLT-15 (check the Preview `BETTER_AUTH_SECRET` against the new strength rule at AC-20).

Re-review scope: performance (PRF-02) and quality (QLT-12) delta, plus QA re-verification.
