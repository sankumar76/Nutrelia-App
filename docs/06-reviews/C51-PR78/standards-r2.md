# Review Report — C51 / PR #78 (NUT-17) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (fix-pass delta only) |
| Delta reviewed | `b73c4fa..0d7eb58` (3 commits: `d391c83`, `9c84a0e`, `0d7eb58`), branch `test/NUT-17-c51-signed-in-lighthouse` |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major; 5 Minor, 4 Info) |

## Summary
STD-01 (the Major) is fixed: `main()` is 11 lines over a `COMMANDS` table, each command is its own exported function (`runSummary` 28 lines, `runProbe` 21), and `scripts/nfr-lighthouse.ts` is a 29-line entry over seven modules in `scripts/nfr/` (largest 178 lines, `judgePage` 25 lines). STD-02, 03, 05, 07, 08 are fixed, and STD-04, 06, 09 are fixed except for small residues, which are re-raised below as STD-16, STD-17, STD-18 (all Minor). Consolidated items F4, F7 (standards part), F8 are fixed; F9 is fixed except two undocumented exported functions. New code introduces two small duplications (STD-14, STD-15). No new dependency, no secret, Conventional Commits with `[NUT-17]` kept.

| Severity | Open count |
|----------|-----------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 4 (STD-11 carried, STD-19, 20, 21 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint scripts tests/scripts tests/acceptance/nut-15 e2e/nfr` | exit 0, no output |
| Format check | `npx prettier --check scripts tests/scripts e2e/nfr tests/acceptance/nut-15 .github docs/07-qa/test-plan.md` | All matched files use Prettier code style |
| Type-check | `npx tsc --noEmit` | exit 0 |
| Secret / dependency | delta read: no `package.json` or lockfile change; no secret value; the one new scanner-config file is `.gitleaksignore` (STD-19) | Clean |
| Tests, build | not run (brief) | n/a |

Note: `prettier --check .gitleaksignore` cannot infer a parser; the file is not a Prettier target (a tooling limit, not a finding).

## Verification of round 1 findings
| Round 1 | Round 1 sev | Result | Evidence |
|---------|-------------|--------|----------|
| STD-01 `main()` 85 lines, ~20 branches | Major | **Fixed** | `scripts/nfr-lighthouse.ts:10-18` is a table lookup plus the unknown-command error; `scripts/nfr/commands.ts` has one function per command (`runConfig`, `runMask`, `runRedact`, `runProbe`, `runSummary`) and the `COMMANDS` table (`:113`). The `entry` command is folded into `probe entry`. `runSummary` and `runProbe` are now unit tested (`tests/scripts/nfr/commands.test.ts`, 20 tests). Longest function 28 lines; the largest cyclomatic counts (`runProbe`, `judgeProbe`) are about 10 by hand count, within §1. |
| STD-02 file 542 lines, `judgePage` 47 | Minor | **Fixed** | Entry 29 lines; modules 24 to 178 lines; `judgePage` 25 lines with `runFailures`, `lcpFindings`, `clsFailures` extracted. |
| STD-03 `as PagePlan` casts, double read | Minor | **Fixed** | Named `DIARY_PLAN`, `REGISTER_PLAN`, `LOGIN_PLAN` (`budgets.ts:48-62`); `runSummary` reads the signed-in runs once (`commands.ts`, `signedInRuns`). The only remaining `as` is `as unknown` on `JSON.parse` (`runs.ts:83`), which narrows rather than asserts. |
| STD-04 magic numbers, budget duplication | Minor | **Fixed, one residue** | One source `budgets.ts` (`PROBE_SAMPLES`, `PROBE_WARMUPS`, `PROBE_TIMEOUT_MS`, `SERVER_RESPONSE_*`, `LCP_*`); G-09 tests pin `lighthouserc.json` LCP and CLS and the signed-in rc URL to it. Residue: STD-18. |
| STD-05 fetch without timeout | Minor | **Fixed** | `probes.ts` `timeToHeaders` uses `AbortSignal.timeout(timeoutMs)`, default `PROBE_TIMEOUT_MS`; a timeout test runs against a local server. |
| STD-06 undocumented exports | Minor | **Partly fixed** | Most exports now documented (`redactText`, `containsSecret`, `median`, `judgePass`). Two exported functions still lack a doc comment: STD-16. |
| STD-07 narrative in three places | Minor | **Fixed** | `nfr.yml` header is 14 lines of what and why with a pointer to architecture and test-plan §14; run IDs live in test-plan §14 and `entry.ts` only says why `/` is not a Lighthouse URL. |
| STD-08 terse / mixed names | Minor | **Fixed** | `requiredArg`, `formatCell`, `readField`, `definedNumbers`; field `serverResponse`; no "TTFB" left in scripts, tests or workflow. |
| STD-09 several behaviours per test | Minor | **Mostly fixed** | Redaction, readers and G-09 are split into single-purpose tests. Four residues: STD-17. |
| STD-10 branch prefix `test/` | Minor | **Rebutted-accepted** | Accepted for this PR in the consolidated list; use `fix/` or `feat/` next time. |
| STD-11 hand-parsed JSON | Info | **Not fixed (optional)** | Unchanged and still correct; carried as Info. |
| STD-12 good practice | Info | **Kept** | New code keeps the same discipline (STD-20 notes more). |
| STD-13 cross-references | Info | n/a | Routed in round 1. |

Consolidated: **F4 Fixed. F7 (standards part: test names, one behaviour, location) Fixed with residue STD-17. F8 Fixed (residue STD-18). F9 Fixed except STD-16.**

## New and open findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-14 | Minor | `scripts/nfr/session.ts:27` vs `scripts/nfr/runs.ts:30` | §1 (no duplication), §3 | `readField` is defined twice with the same body: exported in `runs.ts` and a private copy in `session.ts`. The split into modules created it. | Two copies of a small security-adjacent helper (`withSession` uses it) to keep in step. | In `session.ts` delete the private copy and `import { readField } from "./runs.ts";` (`session.ts` does not import `runs.ts` today, so there is no cycle). |
| STD-15 | Minor | `scripts/nfr/commands.ts:71-72` vs `scripts/nfr/report.ts:19-22` | §1 (no duplication), §10 (readability) | `runProbe` computes `PASS` / `WARN` / `FAIL` with a nested ternary; `report.ts` has the same rule in `state(failures, warnings)`. | The rule "any failure is FAIL, else any warning is WARN" lives in two places, one of them a nested ternary. | Export the helper from `report.ts` as `resultLabel(failures, warnings)` (or move it to `probes.ts` next to `ProbeVerdict`) and use it in `runProbe`: `const result = resultLabel(verdict.failures, verdict.warnings);`. |
| STD-16 | Minor | `scripts/nfr/probes.ts:94` (`writeProbeRecord`); `scripts/nfr/budgets.ts:96` (`isProbeName`) | §8 (public functions have doc comments) | Two exported functions have no doc comment; the other exported functions in the PR do. Carry-over of STD-06. | Inconsistent; `isProbeName` is the type guard for a CLI argument. | One line each, for example `/** Writes the record as \`<name>.json\` in \`dir\`, creating the directory. */` and `/** True when \`value\` names a probe of \`PROBES\` (the CLI argument is a string). */`. |
| STD-17 | Minor | `tests/scripts/nfr/judge.test.ts:54-61`; `tests/scripts/nfr/budgets.test.ts:58, 81`; `tests/scripts/nfr/probes.test.ts:170` | §6 (one behaviour per test) | Residual multi-behaviour tests: "reports a runtime error and ignores NO_ERROR" (two outcomes); "measures the binding NFR-01 URL ... must end on exactly that Diary" (plan list, requested path and three regex cases); "expects a 404 ... and sends no session to guest pages" (two facts); "fails a request that does not answer within the timeout" (record error and probe verdict). Carry-over of STD-09, much reduced. | A failure names the group rather than the behaviour. | Split each in two (`it("reports a runtime error")` / `it("ignores NO_ERROR")`; ends-on-Diary vs rejects another date vs rejects /login; 404 vs guest-only; record error vs verdict). Cheap; optional before merge. |
| STD-18 | Minor | `scripts/nfr/report.ts:35` (column header "1.2 x baseline"); `.github/workflows/nfr.yml:34` (`DIARY_PATH`) | §1 (no magic numbers or strings) | The report header repeats the factor as text while `LCP_BASELINE_FACTOR` exists, and the workflow `env.DIARY_PATH: /diary/2026-11-18` is the one copy of the Diary URL that no test pins (the signed-in rc is pinned). Carry-over of STD-04. | A change to the factor or the date leaves a stale header or a curl proof against a different URL than the one measured. | Build the header with `${String(LCP_BASELINE_FACTOR)} x baseline`. Add to G-09: `expect(workflow["env"]["DIARY_PATH"]).toBe(DIARY_PATH)` (the workflow is already parsed in that file). |
| STD-11 | Info | `scripts/nfr/runs.ts`, `probes.ts` | §10 (Zod at the boundary) | Carried: Lighthouse JSON and probe records are still narrowed by hand (`readField`). Correct and defensive; Zod optional. | None. | Optional. |
| STD-19 | Info | `.gitleaksignore:5-6` | §5, §9 | New scanner-config file listing two exact fingerprints (`commit:file:rule:line`) of the earlier synthetic fixture in `d391c83`; no pattern, no path, with an explanatory header. This is the narrowest way to clear the PR-history scan and is acceptable. Two points: (a) it is a security-control file, so `reviewer-security` should confirm (cross-reference, not duplicated here); (b) after the squash merge the commit leaves `master`, so the two lines become dead. | None now; stale entries later. | Create a small `tech-debt` follow-up to delete the two lines once the PR is squashed (or note it in the PR body). The fixture in HEAD (`abcabc...`) is low-entropy and clearly synthetic. |
| STD-20 | Info | `scripts/nfr/budgets.ts:69-94`; `scripts/nfr/probes.ts` `readProbeRecords` | §10 (model fixed sets as unions or `as const`) | The five probe names are listed in the `ProbeName` union, in `PROBE_NAMES`, in `PROBES` keys and in `readProbeRecords`. Types keep them consistent and a test pins the set, so this is only a convenience point. | Adding a probe means four edits. | Optional: `export const PROBE_NAMES = ["register", ...] as const; export type ProbeName = (typeof PROBE_NAMES)[number];`. |
| STD-21 | Info | `tests/scripts/nfr/judge.test.ts`; `tests/scripts/nfr/probes.test.ts:135-182` | §6 (location, no network calls in unit tests) | (a) `judge.test.ts` also holds the tests of `runs.ts` (statistics, `readRun`) and `entry.ts` (`estimateEntryLcp`); no `runs.test.ts` or `entry.test.ts`, and `report.ts` is covered only through `runSummary`. (b) `measure (a local server)` uses a loopback HTTP server on an ephemeral port: no external network, deterministic, closed in `afterAll`, so I read it as within the intent of §6; noted for reviewer-quality. | Discoverability only. | Optional: split `judge.test.ts` by module. |

## Good practice noted (Info, no action)
- Message hygiene kept through the refactor: `runProbe` and `runSummary` print status, URL and timings only; a test ("never prints the session value") guards it; `readSessionCookie` errors name the file only.
- The probe refuses a header file for a guest probe and requires one for a signed-in probe (`commands.ts` `runProbe`), so a session cannot be sent to a guest URL by a typo in the workflow.
- The upload step is gated on `steps.redact.outcome == 'success'` and the redaction outcome is part of the final gate; both are asserted in G-09.
- Budgets are pinned in `budgets.test.ts` with boundary tests (2,000, 600, 200, 0.1), so a loosened limit shows in review.
- Commits: `test(nfr): ... [NUT-17]`, `docs(qa): ... [NUT-17]`, `test(nfr): ... [NUT-17]`; no unrelated files, no generated files.

## Issues for other roles
- reviewer-security: confirm `.gitleaksignore` (STD-19) and the token-part masking (F6, `session.ts` `secretForms`).
- reviewer-quality: the loopback server in `measure` tests (STD-21).
- qa-engineer: test-plan §14 run 49302540226 evidence was not re-verified by me (outside the standards lane).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-status/docs/06-reviews/C51-PR78/standards-r2.md` (not committed)
- Jira / GitHub updates: one summary comment on PR #78; no inline review (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Verdict: **APPROVE WITH COMMENTS** — Blocker 0, Critical 0, Major 0, Minor 5 (STD-14 to STD-18), Info 4 (STD-11, STD-19, STD-20, STD-21)
- Recommended next agent: orchestrator — standards gate is clear; the Minors are cheap (STD-14, 15, 16, 18 are one-line edits) and may be taken in the same commit as any remaining reviewer fixes or deferred
