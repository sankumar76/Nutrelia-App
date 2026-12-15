# Review Report — C51 / PR #78 (NUT-17) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master (6d18ad7)...test/NUT-17-c51-signed-in-lighthouse` |
| Commit reviewed | `b73c4fa` |
| Date | 2026-12-14 |
| **Verdict** | **REQUEST CHANGES** (1 Major, cheap to fix; may be accepted explicitly by master, see STD-01) |

## Summary
Test and CI tooling for gate condition C51: a two-pass `nfr.yml`, a CLI helper (`scripts/nfr-lighthouse.ts`) with unit tests, a Playwright session maker, and QA doc §14. Tooling gates are clean, secrets handling is careful (masking, 0600 files, redaction with re-check, SHA-pinned actions and image), commits follow Conventional Commits with `[NUT-17]`, and test data is synthetic. The one Major is size and complexity: `main()` in the script is 85 lines with roughly 20 branches against the 40-line / complexity 10 limit (§1), with no inline justification. Everything else is Minor or Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 9 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint (changed files) | `npx eslint scripts/nfr-lighthouse.ts tests/scripts/nfr-lighthouse.test.ts e2e/nfr tests/acceptance/nut-15/nfr-and-csp.test.ts` | 0 errors, 0 warnings |
| Format check (changed paths) | `npx prettier --check scripts tests/scripts e2e/nfr tests/acceptance/nut-15 .github docs/07-qa/test-plan.md` | All files use Prettier code style |
| Type-check | `npx tsc --noEmit` | exit 0, no errors |
| Secret/new-dependency scan | diff read: no secrets, no `package.json` or lockfile change; `@lhci/cli@0.17.0` stays pinned via `npx` (SEC-09), Playwright is already a dependency | Clean |
| Tests, build | not run (brief: no builds; QA owns execution) | n/a |

Not run: full `npm run lint` (repo-wide) and the gitleaks/Semgrep CI scanners; the changed-file runs above cover the diff.

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Major | `scripts/nfr-lighthouse.ts:446-530` | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, exceptions justified inline) | `main()` is 85 lines and dispatches six commands (`config`, `mask`, `redact`, `probe`, `entry`, `summary`) with inline logic; the `summary` branch alone is about 30 lines. Cyclomatic complexity is well above 10. No inline justification. | Hard to read and test; the `entry` and `summary` command bodies (file IO, exit codes) have no unit tests because they are trapped in `main`. The `summary` branch is the C51 final-URL guard's last mile. | One function per command (`runConfig`, `runMask`, `runRedact`, `runProbe`, `runEntry`, `runSummary`, each `(args) => Promise<number> \| number`), and `main` becomes a lookup table `Record<string, Command>` plus the unknown-command error. Export the handlers so `runSummary` can be unit tested against a temp dir. Alternative if master prefers: accept this Major with a justifying inline comment (CLI dispatcher in a CI-only tool). |
| STD-02 | Minor | `scripts/nfr-lighthouse.ts` (542 lines); `judgePage` at `:226-272` (47 lines) | §1 (files ≤ 400, functions ≤ 40) | File is 35 % over the limit and mixes four concerns: session/redaction, run judging, entry-point judging, probe/CLI. `judgePage` is 7 lines over. | Maintainability; the file already holds 4 of the 6 reasons to change. | Split into `scripts/nfr-lighthouse/{session.ts,judge.ts,entry.ts,probe.ts,cli.ts}` (keep `scripts/nfr-lighthouse.ts` as the CLI entry the workflow calls), or add an inline justification. In `judgePage`, extract `checkRun(plan, run)` for the per-run guards and `checkMedians(plan, medians)` for the loop. |
| STD-03 | Minor | `scripts/nfr-lighthouse.ts:513`; `tests/scripts/nfr-lighthouse.test.ts:37,145` | §10 TypeScript (no `as` except on validated data) | `SIGNED_IN_PLANS[0] as PagePlan` and `GUEST_PLANS as [PagePlan, PagePlan]` are casts to get past `noUncheckedIndexedAccess`. Line 513 also re-reads the signed-in directory (`readRuns(arg(args, 1, ...))` is called at 506 and again at 513). | A reordered or empty plan list would fail at run time with a cast hiding it. | Export named constants: `export const DIARY_PLAN: PagePlan = {...}`, `REGISTER_PLAN`, `LOGIN_PLAN`; `SIGNED_IN_PLANS = [DIARY_PLAN]`, `GUEST_PLANS = [REGISTER_PLAN, LOGIN_PLAN]`. In `summary`, read the signed-in runs once into a local and reuse it for both calls. |
| STD-04 | Minor | `scripts/nfr-lighthouse.ts:124-126,444,471,482,493`; `.github/lighthouserc.json`; `.github/lighthouserc.signed-in.json`; `nfr.yml:44` | §1 (no magic numbers or strings) | `probe(url, 10, 2)` repeats the sample and warm-up counts as literals, and the log text hard-codes "of 10 warm requests". `PROBE_BUDGET_MS = 600` duplicates `ERROR_SET.ttfb.max`. The budgets 2000 / 0.1 / 600 live in both `ERROR_SET` and `lighthouserc.json`, and `/diary/2026-11-18` in four places (workflow env, signed-in rc, script, tests). | Budget drift: a change in one place silently leaves the guest pass (asserted by Lighthouse CI) and the signed-in pass (asserted by the script) on different limits. | Add `PROBE_SAMPLES = 10`, `PROBE_WARMUPS = 2`; derive `PROBE_BUDGET_MS = ERROR_SET.ttfb.max`; print `result.samples.length`. Add one test that reads `.github/lighthouserc.json` assertions and expects them to equal `ERROR_SET` (cheap guard against drift). The Diary path may stay repeated if the same test reads `lighthouserc.signed-in.json` and `nfr.yml` `DIARY_PATH` and compares them to `DIARY_PLAN.requested`. |
| STD-05 | Minor | `scripts/nfr-lighthouse.ts:410` | §1 (fail fast and loudly), §4 | `fetch(url, { redirect: "manual", headers })` has no timeout. If the server stalls, the `probe` and `entry` steps hang until the 25-minute job timeout, with no message. | Slow, silent CI failure instead of an actionable one. | `signal: AbortSignal.timeout(PROBE_TIMEOUT_MS)` (for example 10 s, named constant); `main`'s catch already turns the rejection into a one-line message and exit 1. |
| STD-06 | Minor | `scripts/nfr-lighthouse.ts:75,79,200,311,338` | §8 (public functions have doc comments: purpose, params, returns, errors) | Exported `redactText`, `containsSecret`, `median`, `judgePass` and `readEntryRecord` have no doc comment. Others (`readSessionCookie`, `withSession`, `judgePage`) are documented, so the file is inconsistent. | Public surface of a security-relevant helper (`redactText`) is undocumented, including that it replaces with `[redacted]` and that matching is by exact string. | One-line TSDoc on each, for example: `/** Replaces every spelling of the session value in `text` with "[redacted]". */`. |
| STD-07 | Minor | `.github/workflows/nfr.yml:3-28`; `scripts/nfr-lighthouse.ts:137-139,389` | §8 (comments explain why) | The workflow header is a 26-line narrative that includes the first-dispatch run ID (49291402568), what the second hop answered, and results. The same story is repeated in `docs/07-qa/test-plan.md` §14 and the script comments. | Three copies to keep in step; the incident history ages while the workflow stays. | Keep in the workflow header: what the job measures, the two-pass reason (`extraHeaders` applies to every URL), why `/` and the 404 are not Lighthouse URLs, and the secret handling in 6 to 8 lines, then link to architecture §7 and test-plan §14 for history and run IDs. |
| STD-08 | Minor | `scripts/nfr-lighthouse.ts:158,221,274,438`; `:114,119,146-150` | §2 (intent-revealing names, functions are verbs) | `arg`, `cell`, `field`, `present` are terse and read as nouns. `PagePlan.ttfb` and the report column "Server response / TTFB" use two names for one audit (`server-response-time`). | Small readability cost; "TTFB" and "server response" are used interchangeably in the table, the budget text and the architecture. | Rename: `requiredArg`, `formatCell`, `readField`, `definedNumbers`; use `serverResponse` as the field name to match PRF-04 and the audit id (`lcp` / `cls` are fine as widely known web-vitals names). |
| STD-09 | Minor | `tests/scripts/nfr-lighthouse.test.ts:127-135,181-189,213-222,242-264,266-279`; `tests/acceptance/nut-15/nfr-and-csp.test.ts` ("builds locally ... pinned" and "uses 3 runs ..." tests) | §6 (one behaviour per test, AAA) | Several tests assert two or three behaviours: "fails on a missing run, a runtime error and a missing metric"; "reads the header file and refuses a malformed one"; "redacts every spelling ... in text and in files, and checks again"; "reads runs ... and returns none for a missing one". The G-09 tests now combine the build chain and the action-pinning check, and three config facts in one `it`. | A failure names the group, not the behaviour; the redaction test is the C51 security guard and deserves single-purpose cases. | Split into one `it` each (missing run / runtime error / missing metric; read vs reject; redactText vs redactDirectory vs re-check). Use `it.each` for the three bad entry records at 181-189. Prose test names match the rest of the project, so no rename is asked for. |
| STD-10 | Minor | branch `test/NUT-17-c51-signed-in-lighthouse` | §9 (`feat/<story-id>-...` or `fix/<defect-id>-...`); CLAUDE.md §1 | `test/` is not an allowed branch prefix. | Branch-name conventions drive Jira/GitHub linking and housekeeping patterns. | Not worth renaming an open PR: record it as accepted for this PR and use `fix/<key>-...` or `feat/<key>-...` for the next test-only change (or add `test/` to §9). |
| STD-11 | Info | `scripts/nfr-lighthouse.ts:154-198,338-345` | §10 (validate external input with Zod at the boundary) | The Lighthouse report JSON and the entry record are narrowed by hand (`Reflect.get` helpers). It is correct and defensive, and tolerates unknown fields, but it is the one place in the repo that does not use Zod for parsed JSON. | None now; consistency only. | Optional: a small Zod schema (`z.object({ requestedUrl: z.string(), audits: ... }).partial()`) would replace `field`, `numericAudit` and `readEntryRecord`. Not needed for approval. |
| STD-12 | Info | whole PR | §5, §9 | Good practice worth keeping: session value never printed (messages name files, not content); header file written 0600; `::add-mask::` for every spelling; redact then re-read and fail if any copy is left; `.lighthouseci/` deleted; Playwright trace, screenshot and video off; all actions and the Postgres image pinned by SHA / digest; no repository secret; throwaway values marked as placeholders; four Conventional Commits, each with `[NUT-17]`; synthetic test data only; no new dependency. | n/a | n/a |
| STD-13 | Info | `docs/07-qa/test-plan.md` §14; `tests/acceptance/nut-15/nfr-and-csp.test.ts` | Rule 5 (stay in your lane) | Cross-references, not standards findings. (a) For solution-architect: the three deviations and the "simulated vs applied throttling" finding in §14 need architecture v1.0.10; the 563 ms floor against the 600 ms budget leaves 37 ms of headroom (reviewer-performance / quality may want to weigh in). (b) For reviewer-quality: the G-09 check was loosened from `npm run build` to `/npm run (vercel-)?build/`, which would also pass a workflow that regressed to plain `build`; and `entry`/`summary` command bodies are untested (see STD-01). | n/a | Route to the named roles. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`scripts/nfr-lighthouse.ts:446-530`)
```ts
async function main(argv: readonly string[]): Promise<number> {
  const [command, ...args] = argv;
  if (command === "config") { ... }
  if (command === "mask") { ... }
  if (command === "redact") { ... }
  if (command === "probe") { ... }
  if (command === "entry") { ... }
  if (command === "summary") { ... }
  throw new Error(`Unknown command: ...`);
}
```
**Suggested**
```ts
type Command = (args: readonly string[]) => number | Promise<number>;
const COMMANDS: Readonly<Record<string, Command>> = {
  config: runConfig, mask: runMask, redact: runRedact,
  probe: runProbe, entry: runEntry, summary: runSummary,
};
async function main(argv: readonly string[]): Promise<number> {
  const [name, ...args] = argv;
  const command = name === undefined ? undefined : COMMANDS[name];
  if (command === undefined) throw new Error(`Unknown command: ${String(name)} (${Object.keys(COMMANDS).join(", ")})`);
  return command(args);
}
```

### STD-03
**Current**
```ts
judgePage(SIGNED_IN_PLANS[0] as PagePlan, readRuns(arg(args, 1, "signed-in dir")))
```
**Suggested**
```ts
const signedInRuns = readRuns(arg(args, 1, "signed-in dir"));
const signedIn = judgePass("Signed-in pass (Diary, error-level)", SIGNED_IN_PLANS, signedInRuns);
const entry = judgeEntryPoint(entryRecord, judgePage(DIARY_PLAN, signedInRuns));
```

### STD-05
**Suggested**
```ts
const PROBE_TIMEOUT_MS = 10_000;
const response = await fetch(url, { redirect: "manual", headers, signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
```
</details>

## Issues for other roles
- solution-architect: architecture §7 update (v1.0.10) for the 404 probe, `/` as an entry-point estimate, script-judged signed-in budgets, and the applied-vs-simulated throttling wording (test-plan §14).
- reviewer-quality: loosened G-09 regex and untested `entry` / `summary` command bodies (STD-13).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-status/docs/06-reviews/C51-PR78/standards.md` (not committed; orchestrator commits)
- Jira / GitHub updates: one summary comment on PR #78 (see below); no inline review (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none
- Verdict: **REQUEST CHANGES** — Blocker 0, Critical 0, Major 1 (STD-01), Minor 9, Info 3
- Recommended next agent: developer — fix STD-01 (and the cheap Minors STD-03/04/05 in the same pass), or master to accept STD-01 explicitly as a CI-only tool with an inline justification
