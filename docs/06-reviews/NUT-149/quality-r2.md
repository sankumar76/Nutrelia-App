# Review Report — NUT-149 (STORY-01.12) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 |
| Base…branch | `99fd933...e786450` on `feat/NUT-149-db-timezone-utc` (PR #102), developer delta only |
| Commit reviewed | `e786450` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four round-1 findings are fixed, and each fix has a test that would have caught the original problem:
- **QLT-01:** the guard now catches `--timezone=` in any case.
- **QLT-02:** the guard now catches quoted names and comments placed between the words.
- **QLT-03:** the boundary test now writes its rows on the server, so only the cutoff goes through the `Date` binding and a wrong session zone shows.
- **QLT-04:** `getDb()` is reset before each use, and a test asserts `current_database()`.

The developer also widened the guard: `set_config(` is now flagged for every call. The `options=` pattern was narrowed to avoid flagging JSX string props, and that narrowing dropped one form the old pattern caught: a DSN built with a template literal (QLT-09, Minor). The new comment-aware gap pattern grows faster than linearly only on input built to stress it (QLT-10, Info). Neither blocks the story.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Delta | `git diff 99fd933 e786450 -- tests/config/session-zone-guard.test.ts tests/integration/database-timezone.test.ts tests/acceptance/nut-19/source-scans.test.ts prisma/migrations/20261215190000_database_timezone_utc` | Guard patterns and fixtures, integration test (QLT-03, QLT-04), nut-19 by-name match made stricter. Migration unchanged. The other files in the range come from the master merge (PR #98, PR #103) and QA's `tests/acceptance/nut-149/`; they are outside this re-review |
| Round-1 regex probes, re-run on the new pattern list | `node <scratchpad>/nut149/patterns-r2.js`: the pattern list copied verbatim from `e786450` | 23 must-flag strings: 0 missed, including every round-1 miss (`--timezone=`, `--Timezone=`, `SET "TimeZone"`, `ALTER DATABASE x SET "timezone"`, `RESET "timezone"`, `SET TIME/**/ZONE`, `set_config(E'timezone'`). 18 benign strings: 0 flagged. Round-1 prose false positives (`options=` in a comment) are gone |
| Template-literal DSN probe | `node <scratchpad>/nut149/opts.js` | `` `host=${h} options=${pgOptions}` `` not flagged (QLT-09). The suggested pattern flags it and still lets the JSX props through |
| Backtracking probe | `node <scratchpad>/nut149/redos.js` | Realistic source (a line ending "set" followed by 400 JSDoc blocks): ≤ 3 ms. Built-to-stress input, 1,000 / 2,000 / 4,000 × `SET /* a */`: 152 / 373 / 1,245 ms, faster than linear growth. With the unrolled comment form: ≤ 3 ms, and every comment fixture still matches |
| Test suite | not run by me (the orchestrator runs G5) | PR CI run 49663919219 on `e786450` is green (per the orchestrator) |

## Previous Findings
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| QLT-01 | Major | **Fixed** | `session-zone-guard.test.ts:38-41`: `(?:-c\s*\|--)time_?zone\s*=`, case-insensitive. Fixtures for `--timezone=`, `--Timezone=`, `--TIMEZONE=` and `-c   TimeZone = UTC` were added. Probe confirms |
| QLT-02 | Minor | **Fixed** | `:17-29` allows an optional `"` before `TIMEZONE`, and `GAP` (`:13`) lets block comments sit between the words. Fixtures for the quoted `SET`, `ALTER DATABASE … SET` and `RESET` forms, and for `SET/**/TIME/**/ZONE`, were added. `set_config(` is now flagged for every call (see QLT-11) |
| QLT-03 | Minor | **Fixed** | `database-timezone.test.ts:161-180`: rows are inserted as `${iso}::timestamptz` (ISO text ending in `Z`, so the instant is the same in any zone). Only the cutoff goes through the offset-less `Date` binding, so a non-UTC session changes the `lt` count. The query-builder round trip (`insertAt`) is kept |
| QLT-04 | Minor | **Fixed** | `:75` calls `dropRuntimeClient()` before `vi.resetModules()`. `:88-92` asserts that `getDb()`'s `current_database()` equals `database.name` |
| QLT-05 | Info | Open (for STORY-13.03) | Scope note for the architect; nothing changes here |
| QLT-06 | Info | Partly superseded | Comments that quote `options=` no longer fail; comments quoting `SET TIME ZONE` still fail (documented limit) |
| QLT-07 | Info | Open (follow-up) | The `dropRuntimeClient` copy remains; not for this story |
| QLT-08 | Info | — | Praise; still applies |

## New findings (delta only)
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-09 | Minor | `tests/config/session-zone-guard.test.ts:36` | AC-4 (`options=` connection parameter) | A bare `options=` must now be followed by an optional quote and then `-c` or `--`. That keeps JSX `options="a"` and `options="-"` clean, but it no longer flags a key/value DSN built with a template literal: `` `host=${h} options=${pgOptions}` ``. The round-1 pattern flagged this | If the option value comes from a runtime variable (for example env or config) rather than a literal in a scanned file, the guard does not see the zone change. A literal value is still caught by the `-c timezone=` / `--timezone=` pattern | Add the backtick and `${` to the lookahead: ``/[?&;]options=\|\boptions=(?=["'`]?\s*(?:-c\b\|--\|\$\{))/iu`` and one fixture. Probe-verified: the template DSN is flagged, all three JSX props pass, and the old concatenation fixture is still flagged. Can be done in this PR or as a follow-up |
| QLT-10 | Info | `session-zone-guard.test.ts:13` | Maintainability; cross-reference to reviewer-performance | The lazy `/\*[\s\S]*?\*/` inside `(…)+` can, on backtracking, stretch to a later `*/`, so time grows faster than linearly on repeated `SET /* … */` (1,245 ms at 4,000 repeats). Realistic files measure ≤ 3 ms | None on today's tree; only input built to stress it is slow | Optional: use the unrolled form, which cannot stretch past the first `*/`: ``const GAP = String.raw`(?:\s\|/\*[^*]*\*+(?:[^/*][^*]*\*+)*/)+`;`` (probe: ≤ 3 ms, all comment fixtures still match) |
| QLT-11 | Info | `session-zone-guard.test.ts:31` | Design note | `set_config(` is now flagged for every call, whatever setting it names. This goes beyond the §5.3 list (`set_config('timezone'`) and is the safer choice, because the name may be a bind parameter. A later story that uses `set_config` for something else, such as a per-request setting for row-level security, will fail the guard and needs a path-and-content allow-list entry | A later story will need an allow-list entry, not a silent widening | For the solution-architect: record the broader rule in §5.3 v1.0.18 so that story's Dev Context names the allow-list step |

The nut-19 AC9-04 change (`^\d{14}_profile$` plus an explicit error when the folder is missing) is stricter than round 1, and all its assertions are kept.

## AC conformance (round 2)
| AC | Result |
|----|--------|
| AC-1 | Met (migration unchanged) |
| AC-2 | Met. The database target is now asserted (QLT-04). The key negative holds as in round 1 |
| AC-3 | Met, and the boundary test now responds to the session zone (QLT-03) |
| AC-4 | **Met.** Every pattern in AC-4 and in the 8.6 extras is flagged, as is every round-1 miss. QLT-09 is a narrow case outside the literal list (PO ruling 8.6 (2): Sev-4 class) |
| AC-5 | Met (CI 49663919219 green per the orchestrator; no new edit to an existing test beyond the nut-19 tightening) |

## Issues for other roles
- **solution-architect:** QLT-11. The guard's `set_config` rule is broader than §5.3; record it.
- **qa-engineer:** add the template-literal DSN string to the AC4-04 black-box list if QLT-09 is fixed.
