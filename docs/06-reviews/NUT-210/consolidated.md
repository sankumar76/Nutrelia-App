# NUT-210 (DEF-034, C78): consolidated review findings, PR #115 (round 1)

Head reviewed: `dd3e65f`. CI 49688313357 green. Test-only, `tests/integration/age-gate.test.ts`.

| Source | Verdict |
|---|---|
| reviewer-standards (`standards.md`, af1d3e1) | APPROVE WITH COMMENTS: 3 Minor, 2 Info |
| reviewer-quality (`quality.md`, ae4e706) | APPROVE WITH COMMENTS: 2 Minor, 3 Info; the race is removed on the normal path; the original assertions are exactly as strong |
| reviewer-performance (`performance.md`, 9d3580c) | APPROVE WITH COMMENTS: 1 Minor, 2 Info |
| reviewer-security (`security.md`, e32fd6d) | APPROVE WITH COMMENTS: 1 Minor, 2 Info |
| qa-engineer | pending (C78 runs, mutation probe, DEF-034 docs) |

No reviewer requested changes. The orchestrator runs one short fix pass anyway: three reviewers independently found that a failed lock transaction still skips the drain. That is the leak C78 exists to close, and the fix is three lines.

## Fix list for the developer (one pass)

| # | ID(s) | Sev | Where | Fix |
|---|---|---|---|---|
| 1 | QLT-01 = PRF-01 = standards note | Minor | `age-gate.test.ts:272-276` | `const [lock] = await Promise.allSettled([locked, minorRegistration, adultRegistration]); await holder.$disconnect(); if (lock.status === "rejected") throw lock.reason;`. The drain and the disconnect now run on every path, and the original assertion error is not replaced unless the lock itself failed. |
| 2 | QLT-02 = SEC-01 | Minor | `age-gate.test.ts:280-283` | Compare the whole `counts()` result before and after: users, profiles, accounts and sessions each +1, verifications +0 (confirm on one run). Optionally also assert 0 rows for the minor's own email and lower-cased username (security's snippet). |
| 3 | STD-03 | Minor | `age-gate.test.ts:227` | Make the title name both behaviours, or move the post-release checks into a small drain helper. |
| 4 | STD-01, STD-02 | Minor | file 407 lines; test 58 lines | Extract `holdAccessExclusiveLock(...)` (or a drain helper) under `tests/support/` if that brings both under the limits without churn. Otherwise give an inline reason. |

Not in this pass (Info, optional): STD-04 (the `3000` constant), PRF-02 (lock timeout above the test timeout), PRF-03 (poll `pg_locks` instead of the 500 ms sleep).

## Re-review scope after the fix
reviewer-quality (delta) and QA (rerun the age-gate file 10×, plus CI). The others only if the diff goes beyond items 1 to 4.
