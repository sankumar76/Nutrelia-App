# Consolidated review — NUT-19 (STORY-03.01, 18+ gate on DOB) · PR #80 · round 1

Code head fcf7545 (reviewed) · story head 13f852e (QA tests + docs only, fast-forward) · base master 6d18ad7

| Reviewer | Verdict | B / C / M / m / i |
|----------|---------|-------------------|
| standards | APPROVE WITH COMMENTS | 0 / 0 / 0 / 5 / 4 |
| quality | APPROVE WITH COMMENTS | 0 / 0 / 0 / 3 / 5 |
| performance | APPROVE WITH COMMENTS | 0 / 0 / 0 / 0 / 3 |
| security | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 6 |
| QA | ACCEPT — AC-1..AC-9 pass (AC-7 Sentry half `it.todo` → STORY-01.08), 0 defects; DEF-021 verified fixed (C50), NUT-94 Done, #72 closed | report `docs/07-qa/NUT-19-test-report.md` on the story branch |

## Open Minor findings (fix-or-defer ruling needed)

| # | Source | File | Item | Orchestrator proposal |
|---|--------|------|------|-----------------------|
| 1 | SEC-01 | `tests/config/age-gate-redaction.test.ts:79` | Sentry `beforeSend` DOB scrubbing is an `it.todo` with no durable tracker (STORY-01.08 not in Jira; #77 silent) | Defer with a tracker: AC on STORY-01.08 + GitHub issue; test that fails when Sentry is added without scrubbing |
| 2 | QLT-01 | `src/server/auth/registration.ts:64-69` | Profile hook throws when a credential account is created outside sign-up (`setPassword`) | Defer: no caller today; rule for any set-password story (links SEC-02 Info) |
| 3 | QLT-02 | `src/components/auth/auth-outcome.ts:86` | Block detected by message-text match; drift loses AC-8 alert focus | Defer to architect: machine-readable reason in the error result, before i18n/second language |
| 4 | QLT-03 | `e2e/nut-19-age-gate.spec.ts:100` | Typed-year test uses `fill()` | **Fixed by QA** (keyboard-typed tests, 3 engines, 13f852e) |
| 5 | STD-01 | new integration tests | Raw SQL on data tables (§10), same as NUT-17 STD-09 | Defer to #58 tech debt (existing pattern) |
| 6 | STD-02 | `registerUser`, `useRegisterForm`, `loadLabels`, `RegisterForm` | Over 40 lines without justification | Defer to #58 |
| 7 | STD-03 | `src/actions/auth.test.ts` (402), `tests/integration/seed-demo.test.ts` (509) | Test files over 400 lines | Defer to #58 |
| 8 | STD-04 | naming | `allowUserCreate` predicate name; `ADULT_DATE_OF_BIRTH` two shapes; `underage` vs `underAge` | Defer to #58 |
| 9 | STD-05 | README; architecture §10 tree | Seed section omits demo `profile` rows; tree omits `lib/age.ts`, `server/auth/registration.ts` | README → #58; tree → architect (next version) |

## Info (recorded, no action for the gate)
PRF-01 `/register` 202,626 B, 2.12 KiB to the 200 KiB Major line (S2 consent story starts from this; #47/C31 in its DoR). PRF-02 profile insert +10–40 ms (est.). PRF-03 WebKit 30 s timeouts: QA found no product cause (DEF-023 margin). SEC-02/03 rules for future credential-account and DOB-edit flows (architect). SEC-04..07, QLT-04..08, STD Info items: see reports. QA OQ-1 (AC-3 leap-day clause) → product-owner.

## Evidence
Developer G5 at fcf7545 (tsc 0, lint clean, build ok, unit 2,827, e2e 3 browsers). QA at 13f852e: unit 2,946 pass + 2 todo, coverage gate met; e2e 2,454 ran, 5 own-spec failures fixed and re-run 134/1 skip; lint + tsc 0. PR CI on 13f852e: security green, quality/e2e running at time of writing.
