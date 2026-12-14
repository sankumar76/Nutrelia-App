# NUT-18 (STORY-02.02) — Consolidated review findings, round 1

Reviewed head: `5dccd71` (diff `ac9c5b4..5dccd71`). Reports: [standards](standards.md) · [quality](quality.md) ·
[performance](performance.md) · [security](security.md). QA (docs/07-qa/NUT-18-test-report.md) is still running;
its defects will be appended here as a QA section and fixed in the same loop.

| Reviewer | Verdict | B | C | M | Minor | Info |
|----------|---------|---|---|---|-------|------|
| standards | REQUEST CHANGES | 0 | 0 | 1 | 5 | 5 |
| quality | REQUEST CHANGES | 0 | 0 | 1 | 5 | 4 |
| performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 5 |
| security | REQUEST CHANGES | 0 | 0 | 2 | 3 | 5 |

## Fix list (developer, one pass), by severity

| # | ID | Sev | Where | Issue | Fix |
|---|----|-----|-------|-------|-----|
| 1 | SEC-02 | Major | `src/lib/safe-next.ts:31-41` | Open redirect: `next` values like `/.//evil.example` and `/%2e//evil.example` pass the check on the raw text and normalise to `//evil.example`; breaks AC-5 | Normalise (decode + resolve dot segments), re-check, return the normalised value; add these inputs to unit tests (snippet in security.md) |
| 2 | QLT-01 | Major | `tests/acceptance/nut-17/source-scans.test.ts:243-248` | Narrowed demo-password rule can never match in the 3 exempted seed tests (alias via `PASSWORD_VARIABLE`); `seed-demo.test.ts:54` passes a literal | Import `DEMO_PASSWORD_VARIABLE` from `prisma/seed/demo-accounts.ts`, restore the original rule for every file, add a rule that catches a literal passed through the alias; replace the literal with a generated value |
| 3 | STD-01 | Major | `src/components/auth/login-form.tsx:44-188` | Component 145 lines, `onValid` complexity ~15 (Standards §1, §3); repeats NUT-17 STD-01 | Reuse the register form's hook, outcome module and error summary (also closes QLT-03) |
| 4 | SEC-01 | Major → **accepted by master** | `src/server/services/login-service.ts` | No login throttle | No code change. Accepted under D-013 with condition C48 / HS-5 (gate-log e8d854e, D-032; NUT-18 14942) |
| 5 | STD-02 | Minor | login form imports | `Register*` helpers used by `LoginForm` | Rename shared helpers to `Auth*` (NUT-17 is now merged, 8ff71a3) — do with #3 |
| 6 | STD-03 | Minor | 4 functions | Over size/complexity limits without justification | Split or justify inline |
| 7 | STD-04 | Minor | `e2e/nut-18-login-logout.spec.ts` (637), `tests/integration/auth-login.test.ts` (448) | Over 400 lines | Split |
| 8 | STD-05 | Minor | new integration tests | Raw SQL / `SELECT *` (§10) | Use Prisma as NUT-17 did |
| 9 | STD-06 | Minor | routes | `/diary`, `/login`, `/register` literals; `DIARY_PATH` duplicates `DIARY_ROOT` | Use shared route constants |
| 10 | QLT-02 | Minor | seed | Two concurrent seeds can both create a demo account → P2002, build exits 1 | Upsert / handle P2002; test with the demo password set |
| 11 | QLT-03 | Minor | login form | Outcome logic re-implemented without unit tests; server-error state untested | Closed by #3; add the server-error test |
| 12 | QLT-04 / SEC-05 | Minor | logout | Failed session delete is hidden; session may stay valid 24 h, no log | Detect and log the failure; test with a realistic failure |
| 13 | QLT-05 / SEC-03 | Minor | login/logout | No audit log lines for login success/failure and logout (architecture §8) | Add the log lines (no personal data) |
| 14 | QLT-06 | Minor | seed | Password length limits copied | Import from the sign-up contract |
| 15 | SEC-04 | Minor | seed | Demo password only length-checked | Validate against the sign-up password rules |
| 16 | PRF-01 | Minor | `nfr.yml` | NFR-01 Lighthouse job now ends on `/login` (false pass) | Coordinate with C51 (#70: signed-in Diary pass, QA + architect); developer only if the fix is in this story's files |
| 17 | PRF-02 | Minor | `/login` bundle | Unused strength meter shipped (550 B gzip, 21 % of headroom) | Optional: lazy-load or exclude |
| 18 | PRF-03 | Minor | login | Unthrottled Argon2 | Covered by C48 (no change) |

Info items (STD, QLT-07..10, PRF, SEC-06..10) are in the individual reports; action optional.

## QA (round 1, at 5dccd71): REJECT — qa/NUT-18-test-design ae4cfbf, docs/07-qa/NUT-18-test-report.md

9 of 10 ACs pass; AC-5 fails.

| # | ID | Sev | Where | Issue | Fix |
|---|----|-----|-------|-------|-----|
| Q1 | DEF-022 (NUT-95, #73) = SEC-02 | Sev-2 | `src/lib/safe-next.ts` | Open redirect: `/.//evil.example`, `/%2e//evil.example`, `/..//evil.example`, `/a/..//evil.example` collapse to `//evil.example`; reproduced in all 3 browsers | Same fix as item 1. QA's `it.fails` (Vitest) and `test.fail` (e2e) markers for DEF-022 must be removed in the fix commit so the tests assert the fix |
| Q2 | DEF-023 (NUT-96, #75) | Sev-4 | NUT-15 `no-sideways-scroll`, `banner-cookie` specs | Test-infra: 30 s timeouts in Firefox/WebKit with 2 workers, pass with 1; not caused by NUT-18 | No action in this story (QA follow-up) |

## UX ruling (Jira NUT-18 14921, review-notes 7834a15)
Two Log out buttons on `/more` at ≥1024 px are correct (one in `main`, one in `nav`). No code change; QA rewords AC7-05.
