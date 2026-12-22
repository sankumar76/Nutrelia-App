# Review Report — NUT-149 (STORY-01.12) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-149-db-timezone-utc` (PR #102) |
| Commit reviewed | 99fd933 (read by SHA; the dev4 worktree was not touched) |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test and migration only (4 files, +425/-5, no `src/` change). The migration is exactly the statement in AC-1 and architecture §5.3 rule 1, with `%I`/`%L` quoting and no string building. The new tests follow the repo's conventions (location, `AC-n` naming, synthetic data, `Prisma.sql` only, a doc comment that explains why). The guard is path-and-content exact, as the architect ruled (v1.0.17). Nothing blocks merge. Three Minor findings are cheap to fix: a sixth copy of the runtime-client teardown helper, one startup-option form named in architecture §5.3 that the guard does not match, and an unanchored name match in the edited nut-19 test.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format-check, lint, type-check, build, tests | CI run 49633356675 on head 99fd933 (`gh run view`): steps `prettier --check .`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, build trace, e2e | All success (quality, security, e2e chromium). Not re-run locally: the orchestrator owns G5, and probes in the dev4 worktree were not allowed |
| Diff read | `git diff origin/master...99fd933`, `git show 99fd933:<path>` | 4 files read in full |
| Guard regex spot check (read-only, scratchpad, outside the repo) | `node rx.mjs` with the guard's patterns on 6 sample strings | `options: "--timezone=UTC"` and `host=h timezone=UTC` are not matched (STD-02) |
| Migration bytes | `git show 99fd933:prisma/migrations/20261215190000_database_timezone_utc/migration.sql \| od -c` | One line, one LF, no BOM or CR. `.gitattributes` forces `eol=lf` |
| Raw-SQL rule | read `tests/config/nut-12-config.test.ts` allow-list | New tests use only `Prisma.sql` with constant text (no `Prisma.raw`, no `*Unsafe`), so no allow-list entry is needed (§10 SQL (c)) |
| Secret / dependency scan | none configured for this diff; `package.json` and lockfile not in the diff | No new dependency; no secret, URL or real data in the 4 files |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `tests/integration/database-timezone.test.ts:49-55` (also 72-80) | Coding Standards §1 (DRY, rule of three), §10 TypeScript (`as` casts need a reason) | `GlobalWithDb` plus `dropRuntimeClient()` is a sixth copy of the same teardown (also in `tests/acceptance/nut-12/ac6-health.test.ts:25-40`, `nut-13/db-outbox.test.ts:45-48`, `nut-17/ac1-ac9-integration.test.ts:93-96`, `nut-18/ac1-ac6-login-logout.test.ts:162-165`, `tests/integration/age-gate.test.ts:14,89-90`, `tests/integration/auth-harness.ts:14,58`). The `globalThis as GlobalWithDb` cast on line 52 has no `// cast:` reason; line 48 explains the type, not the cast. The env-stub block in `runtimeClient()` repeats `auth-harness.ts:41` too. | Past three copies, a change to the singleton key in `src/server/db.ts` has to be found in 7 places. This PR adds one more. | Export one `dropRuntimeClient()` from `tests/support` (or reuse `tests/integration/auth-harness.ts`), have the new test import it, and move the other copies over in a follow-up. If not done here, add the `// cast:` reason on line 52 and open a `tech-debt` issue. |
| STD-02 | Minor | `tests/config/session-zone-guard.test.ts:23` | Architecture §5.3 rule 2 (v1.0.17 "Connection parameters"); AC-4 | Architecture names `--timezone=` as a startup-option form, but the pattern `-c\s*time_?zone\s*=` needs the `-c`. `options: "--timezone=UTC"` and a lower-case DSN key (`host=h timezone=UTC`) pass the guard. Spot-checked with the guard's own regexes. Neither is in the 21 must-fail fixtures. | A session-zone change written in this form would not fail the guard. Today no such code exists, so this is a completeness gap, not a live violation. PO ruled misses beyond the named patterns are Sev-4, but this form is named in §5.3. | Widen to `(?:-c\s*\|--)time_?zone\s*=` and add the fixtures `options: "--timezone=UTC"` and `--TimeZone=UTC` to the must-fail table. Cross-reference: reviewer-quality (guard adequacy). |
| STD-03 | Minor | `tests/acceptance/nut-19/source-scans.test.ts:174-176` | Coding Standards §1 (fail fast), §6 | `/_profile$/u` is not anchored to the 14-digit timestamp form, and when nothing matches, `profileIndex` is `-1`, so `last` and `previous` become `""`. The first `it` fails clearly, but the second reads `prisma/migrations//migration.sql` and fails with an unrelated file error. The first migration whose name ends in `_profile` still wins; a later `user_profile` migration would be safe only because of sort order. | Misleading second failure if the migration is ever renamed. Low risk. | Use `/^\d{14}_profile$/u`, and fail fast: `if (profileIndex < 0) throw new Error("no _profile migration")` or keep `expect(profileIndex).toBeGreaterThan(0)` and build `last` and `previous` inside the `it` bodies. All assertions are otherwise kept, as AC-5 and PO ruling OQ-4 require. |
| STD-04 | Info | `tests/integration/database-timezone.test.ts:19-21, 31-33, 42` | Coding Standards §10 TypeScript (no unvalidated `as`), §10 SQL (c), §2 naming | `$queryRaw<ShownZone[]>` and `<{ settings: string[] }[]>` assert the row shape without validation, and `ShownZone.TimeZone` is PascalCase. Both mirror PostgreSQL's catalogue output and the existing harness style. `row?.TimeZone` and `.flatMap` fail visibly on a wrong shape. Accepted under §10 SQL (c) (test-harness catalogue queries). | None. | Optionally add one comment line: "PostgreSQL names the column `TimeZone`." |
| STD-05 | Info | `tests/integration/database-timezone.test.ts:57-163`, `tests/config/session-zone-guard.test.ts:83-215` | Coding Standards §1 (functions ≤ 40 lines) | The two outer `describe` callbacks are 106 and 133 lines. They are containers: every `it` body is ≤ 25 lines and each file is under 400 lines. The repo's other test files group the same way and lint passes. | None. | None needed. If the guard file grows (STORY-13.03 adds `ops/backup/`), split the fixture tables into `tests/config/session-zone-guard.fixtures.ts`. |
| STD-06 | Info | PR #102 body, "A-ARCH-14 fallback" | Coding Standards §8 (docs updated when configuration changes) | AC-1 asks for the fallback in the Dev Record, and it is there. After a squash merge the PR body is not a durable place, and it holds detail that architecture §5.3 point 1 lacks: the failed row stops later deploys with P3009, and `migrate resolve --rolled-back` may be needed before `--applied`. | An operator who hits A-ARCH-14 on Neon would look in the repo first. | Ask the architect (or STORY-13.03's ops notes) to carry steps 1 to 3 and the P3009 note into §5.3 or the backup/restore runbook. No change needed in this PR. |
| STD-07 | Info (good practice) | whole diff | Coding Standards §5, §6, §9, §10 SQL | The migration quotes with `format('%I', '%L')` (no string building). Test data is synthetic (`ana@example.test`, `TEST_AUTH_SECRET`). Raw SQL is `Prisma.sql` with constant text only. The guard exemption is path and content exact, with must-fail fixtures (block comment, second statement, other zone, sibling file, missing migration) and a file-count floor so an empty scan cannot pass. Header comments explain why. Branch name `feat/NUT-149-db-timezone-utc`, PR title `NUT-149: ...`, and commits with `[NUT-149]` follow §9; no generated or secret files committed. | n/a | Keep. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-02
**Current** (`tests/config/session-zone-guard.test.ts:23`)
```ts
pattern: /-c\s*time_?zone\s*=|[?&;]time_?zone=/iu,
```
**Suggested**
```ts
pattern: /(?:-c\s*|--)time_?zone\s*=|[?&;]time_?zone=/iu,
```
and add to the must-fail table:
```ts
["--timezone startup option", 'options: "--timezone=UTC"', "TimeZone connection parameter"],
```
Check that `time_zone=` as a prose or identifier form (`@map("time_zone")` has no `=` directly after) still passes the benign fixtures.

### STD-03
**Current**
```ts
const profileIndex = migrations.findIndex((n) => /_profile$/u.test(n));
```
**Suggested**
```ts
const profileIndex = migrations.findIndex((n) => /^\d{14}_profile$/u.test(n));
```
</details>

## Previous Findings (re-review only)
n/a (round 1).

## Cross-references
- reviewer-quality: guard completeness (STD-02) and whether a non-owner role test is needed (Dev Record says QA AC1-07 to AC1-09 cover it).
- reviewer-security: no secret or URL added; owner-rights risk A-ARCH-14 is theirs and the architect's.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Counts: Blocker 0, Critical 0, Major 0, Minor 3, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-149/standards.md`
- Open questions: none
