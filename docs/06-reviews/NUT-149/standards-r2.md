# Review Report — NUT-149 (STORY-01.12) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta since round 1) |
| Base…branch | `99fd933...e786450` on `feat/NUT-149-db-timezone-utc` (PR #102) |
| Commit reviewed | e786450 (read by SHA; the dev4 worktree was not touched) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All three round 1 Minor findings are fixed or accepted with a tracked follow-up. The developer fix commit e786450 touches three files (`session-zone-guard.test.ts`, `database-timezone.test.ts`, `nut-19/source-scans.test.ts`). The rest of the `99fd933...e786450` range is the `origin/master` merge (PR #98, #103), QA's `tests/acceptance/nut-149/**` and docs; those were scanned for dead code and debug statements only. One new Minor (a raw `INSERT` in a test, outside the letter of §10 SQL (c)) and one new Info.

| Severity (open) | Count |
|-----------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format-check, lint, type-check, tests, build, e2e | CI run 49663919219 on head e786450 (`gh run list`) | success. Not re-run locally (G5 is the orchestrator's) |
| Fix-commit diff | `git show e786450 -- tests/` | 3 files, +99/-16, read in full |
| Debug / dead-code scan of the range | grep for `console.`, TODO, `any`, `eslint-disable`, `.only`/`.skip`, `Prisma.raw`, `Unsafe` on the added lines | Only `console.info` evidence lines in QA's `nut-149` tests, the same convention as `nut-12/ac8-config`, `nut-13/db-outbox`. One hit for "Prisma.raw" is a comment. None else |
| Follow-up issue | `gh issue view 105` | Open, labels `ai-delivery`, `tech-debt`, "one shared helper for the runtime-client teardown in tests (copied in 8 files)" |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Minor | Fixed (cast) / Rebuttal accepted (shared helper) | `// cast:` reason added at `database-timezone.test.ts:52`. The shared teardown helper is tracked as tech-debt #105 (8 copies), which is a proportionate way to avoid touching 7 other test files in a 1-point enabler |
| STD-02 | Minor | Fixed | Guard now matches `(?:-c\s*\|--)time_?zone\s*=` and `[?&;]options=` or `options=` followed by `-c`/`--`, plus quoted names, block comments between words (`GAP`) and every `set_config(`. 9 new must-fail fixtures including `--timezone`, `--Timezone`, `--TIMEZONE`, `-c   TimeZone = UTC`, and 2 new must-pass JSX fixtures (`options="a"`, `options="-"`). Dev raised DEF-029 / NUT-152 for the same gap |
| STD-03 | Minor | Fixed | Anchored `/^\d{14}_profile$/u` and `throw new Error("AC9-04: ...")` when not found (`source-scans.test.ts:174-175`). All assertions kept |
| STD-04 | Info | n/a | Accepted in round 1 |
| STD-05 | Info | n/a | Accepted in round 1 |
| STD-06 | Info | Open (not for this PR) | P3009 / `--rolled-back` detail still only in the PR body; for the architect or STORY-13.03 |
| STD-07 | Info | n/a | Praise stands. New: `runtimeClient()` drops the stale singleton first and a new test proves `getDb()` is on this file's own database |

## New Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-08 | Minor | `tests/integration/database-timezone.test.ts` `insertServerSide()` (about line 156-163) | Coding Standards §10 SQL (raw SQL allowed only for (a) trigram search, (b) `SELECT 1`, (c) test-harness catalogue queries and DDL) | A raw `INSERT INTO email_outbox ...` (DML on an application table) in a test. It is `Prisma.sql`, parameterised, constant text, explicit column list, and it is needed on purpose: the row must bypass the offset-less `Date` binding so the `lt` comparison is zone-sensitive (the doc comment says so). So the intent of §10 is met, but the letter of (c) is not. | Precedent: the next test that needs a raw insert will cite this one. Low risk. | Either record a one-line ruling that (c) also covers test fixtures that must bypass the query builder's `Date` binding (architect or master; decision-log) and amend §10 SQL (c), or leave as is and have orchestrator accept. No code change needed. |
| STD-09 | Info | `tests/config/session-zone-guard.test.ts` pattern `set_config(` | Architecture §5.3 rule 2 | The guard now flags every `set_config(` call, not only `'timezone'`, because a bind parameter or variable name cannot be read by a text scan. That is stricter than the architecture text and is the right call here. Any future legitimate `set_config` use in `src/` (for example `app.*` settings) will fail the guard and need an allow-list entry or a rename. | None today (the scan passes). | Ask the architect to add "every `set_config(`" to §5.3 rule 2 so the text matches the guard. |

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Counts (open): Blocker 0, Critical 0, Major 0, Minor 1 (STD-08), Info 2 (STD-06, STD-09). Round 1 findings: STD-01, STD-02, STD-03 resolved
- Artefacts written/updated: `docs/06-reviews/NUT-149/standards-r2.md`
- Open questions: STD-08 ruling (master/architect); none blocking
- Risks raised: none
