# Review Report — NUT-246 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-246-bound-playwright-install` (PR [#158](https://github.com/sankumar76/Nutrelia-App/pull/158)) |
| Commit reviewed | `a86d596ea73d3926d3785c00c13a8f58b6916df8` |
| Date | 2026-12-23 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
CI-only change: two bounded Playwright setup steps and a `.deb` package cache in `.github/workflows/ci.yml`, plus one test file. It follows the design in architecture 9.2 "Setup-step bound" (v1.0.33) rule by rule, and keeps the Conventional Commit, branch and PR naming. Good practice: the new `actions/cache` reuses the SHA already pinned, `CACHE_HIT` reaches the script through `env:` and not through inline `${{ }}`, all variables are quoted, the log line is structured, and the tests carry AC IDs. No Blocker, Critical or Major finding. The Minor findings are about the size and readability of the inline shell, a test file over the 400-line threshold, and one documentation pointer that does not yet resolve on `master`.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (both changed files) | `npx --no-install prettier --check .github/workflows/ci.yml tests/e2e-harness/ci-setup-bound.test.ts` | pass |
| Shell syntax of both step scripts | step `run` text extracted from the YAML, then `bash -n` | pass (packages 56 lines, browser 23 lines) |
| Lint, type-check, tests, secret and dependency scans on the head | read from PR #158 check runs on `a86d596` (run 51256051118): `quality` (prettier, `npm run lint`, `npx tsc --noEmit`, `npm test`, build), `security` (Gitleaks, `npm audit`, Semgrep), `e2e (chromium 1/2)`, `e2e (chromium 2/2)` | all success |
| `npm run lint`, `npx tsc --noEmit` locally | not run: the brief forbids locked runs; the CI `quality` job above covers them on this exact head | n/a |
| `shellcheck`, `actionlint` | not installed on this machine | not run |
| Final tree equals the tested tree | `git diff e783c89 HEAD --stat` | empty (the temporary AC-5 commit is fully reverted); `needs: quality` present at `ci.yml:85` |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `.github/workflows/ci.yml:183-239`, `:246-269` | Coding Standards §1 (units ≤ 40 lines, complexity ≤ 10, justify exceptions inline; DRY, rule of three) | The packages step script is 56 lines with about 12 decision points (`if` at 196, 198, 209, 212, 214, 216, 219, 228, 235 and the `&&` at 196). The browser step repeats the same attempt, budget and `limit` block (254-269 against 209-232). There is no inline note that the size is accepted. `nfr.yml` has the same install and issue #160 will add a third copy, which reaches the rule of three. | The retry and budget logic can drift between the copies, and it can only be tested by extracting text from YAML. | Accept for this PR (the architecture acceptance check 2 asserts these literals in the step text). When #160 is done, move the shared bounded-retry logic into one script under `scripts/ci/` called by `ci.yml` and `nfr.yml`, and shellcheck it. Add one comment above each script saying the size is deliberate until then. |
| STD-02 | Minor | `ci.yml:186-188`, `:201`, `:220`, `:247-249`, `:257` | Coding Standards §2 (names reveal intent), §8 (comments explain why) | The `log` helper reads positional `$1`..`$5` with a nested `$(if …)`. The calls `log network 2 "$limit" 0 1` and `log 2 "$limit" 0 1` pass `0 1` for "seconds" and "exit code" with no hint. The array `first` is "the first attempt's command". At line 201 `first=(echo …)` runs `echo` under `timeout` only to keep one code path, and nothing says so. | A maintainer must read the helper to know what `0 1` means, and may "simplify" line 201 and break the log line on the marker-only hit. | Name the arguments (`local path=$1 attempt=$2 limit=$3 seconds=$4 exit_code=$5`), call it as `log network 2 "$limit" 0 1  # attempt 2 not started: 0 s, failed`, rename `first` to `first_attempt`, and add `# keeps one timeout and log path for the marker-only hit` above line 201. The tests assert the log text, not the helper, so they are unaffected. |
| STD-03 | Minor | `tests/e2e-harness/ci-setup-bound.test.ts:1-478` | Coding Standards §1 (files ≤ 400 lines) | The file is 478 lines, with no inline justification. It holds two kinds of test: shape tests (lines 54-228) and stub-run tests (lines 230-478). `tests/` already has about 15 files over 400 lines (largest 887), so this is not new practice. | Over the threshold; the two halves share only `packagesScript` and `browserScript`. | Fix if cheap: split into `ci-setup-bound.test.ts` (shape) and `ci-setup-bound-stubs.test.ts` (bash stubs), each reading the two scripts through a small helper in `tests/support/`. Otherwise record the exception in the file header. |
| STD-04 | Minor | `tests/e2e-harness/ci-setup-bound.test.ts:10-11` | Coding Standards §8 (comments are accurate) | The header says the scripts run "with stub `sudo`, `npx`, `find` and `pkill`". `STUBS` (241-270) has no `pkill` stub: the call is `sudo pkill`, answered inside the `sudo` stub (line 249). The Dev Record lists three stubs, which is correct. | A reader looks for a missing stub. | Change the header to "stub `sudo` (which also answers `pkill` and `dpkg`), `npx` and `find`". |
| STD-05 | Minor | `ci.yml:148`, `:166`, `:174`, `:241`; `tests/e2e-harness/ci-setup-bound.test.ts:31` | Coding Standards §8 (docs match behaviour); Architecture §9.2 | Four comments and the test constant `SECTION_POINTER` cite `architecture 9.2 "Setup-step bound"`. That section exists only on the docs branch of draft PR [#153](https://github.com/sankumar76/Nutrelia-App/pull/153) (architecture v1.0.31 to v1.0.33). `architecture.md` on this branch is v1.0.30 and has 0 occurrences of the heading, and `master` is the same. The test enforces the pointer, so it also cannot be dropped quietly. | Until #153 merges, `master` holds a workflow whose rules point to a section a reader cannot find. | Orchestrator: merge #153 first, or in the same sequence as #158 (the PR already says not to merge before the S2 package is sent). No code change needed. |
| STD-06 | Info | `ci.yml:218-219`, `:221`, `:255-256`, `:258` | Coding Standards §1 (no magic numbers) | `260` and `30` appear as literals in both scripts and again in the two error messages. The comments at 174-178 and 240-242 explain 130 and 260; nothing says why 30 is the floor. The literals `130s`, `10s` and `$((260 - SECONDS))` are required by architecture acceptance check 2 and the shape tests, so naming them would need an architect ruling. | Low. A future edit of the budget needs four edits per step plus the tests. | Keep as is. Add to the comments one clause on the floor (for example "below 30 s a second attempt cannot finish one package download"). Revisit when the shared script of STD-01 exists. |
| STD-07 | Info | `tests/e2e-harness/ci-setup-bound.test.ts:288-315` | Coding Standards §6 (deterministic, isolated) | The stub tests need `bash` and GNU `timeout` first on `PATH` (Dev Record decision 6). On this Windows machine a shell that finds the WSL `bash.exe` or `timeout.exe` of System32 first would fail with an unclear message. They run on the Ubuntu runner and in Git Bash, and are rightly not skipped. | A new contributor sees a confusing failure. | Optional: a `beforeAll` that runs `bash -c 'timeout --version'` and throws "these tests need Git Bash or Linux: bash and GNU timeout first on PATH". |
| STD-08 | Info | commits `0e7809d`, `a86d596` | Coding Standards §9 (branch, Conventional Commits with key, no unrelated change) | The branch carries a deliberately red commit (forced attempt 1 failure, `needs: quality` dropped) and its revert. Both follow `ci(e2e): … [NUT-246]`. The final tree equals `e783c89` and `needs: quality` is back at line 85 (checked). | None after a squash merge. | Squash-merge (`MERGE_POLICY` already does), and keep the temporary commit out of the squash message. |
| STD-09 | Info | `ci.yml:192-193`, `:199`, `:212-216` | Coding Standards §5 (security hygiene) | No hygiene violation: no secret, no string-built command from untrusted input (`E2E_BROWSER` comes from the matrix and is quoted), action pinned by SHA with the version comment, `permissions` and triggers unchanged (test at 107-111). The privileged parts (`sudo dpkg -i` of cached packages without apt's signature check, `sudo tee` into `apt.conf.d`, `pkill`) are the design accepted in architecture 9.2 "Security". | None from this review. | Cross-reference: reviewer-security confirms the cache-scope and root-install points, as 9.2 asks. |
| STD-10 | Info | `tests/e2e-harness/ci-setup-bound.test.ts` (whole) | Coding Standards §6 (AAA, descriptive names, no real data, location) | Good practice: `describe` blocks carry AC IDs, so tests trace to criteria; the file sits in `tests/e2e-harness/` as architecture check 2 allows; scratch directories are removed in `afterAll`; no network, no real apt state, no real data; no `any`, no `as` casts, no non-null assertions, and the result of `spawnSync` is typed. The follow-up issue [#160](https://github.com/sankumar76/Nutrelia-App/issues/160) was filed for `nfr.yml`. | — | None. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-02
**Current** (`ci.yml:186-188`, `:220`)
```bash
log() {
  echo "playwright-setup step=packages path=$1 attempt=$2 limit=$3 seconds=$4 result=$(if [ "$5" -eq 0 ]; then echo ok; else echo fail; fi)"
}
...
log network 2 "$limit" 0 1
```
**Suggested**
```bash
log() {
  local path=$1 attempt=$2 limit=$3 seconds=$4 exit_code=$5 result=fail
  if [ "$exit_code" -eq 0 ]; then result=ok; fi
  echo "playwright-setup step=packages path=$path attempt=$attempt limit=$limit seconds=$seconds result=$result"
}
...
log network 2 "$limit" 0 1   # not started: 0 s used, counts as failed
```
The printed text is unchanged, so the AC-2 log-line test (`ci-setup-bound.test.ts:202-207`) must still match the `echo` literal: keep the `playwright-setup step=packages path=` prefix and field order, and adjust the asserted substring to the new variable names.

### STD-01 (later)
One shared script, for example `scripts/ci/bounded-install.sh <step> <budget-seconds> -- <command>`, would hold the 130 s first attempt, the `260 - SECONDS` rest, the floor and the log line once. `ci.yml` (two steps) and `nfr.yml` (#160) would call it. This needs an architect ruling because acceptance check 2 names the literals in the step text.
</details>

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-246/standards.md` (in worktree `wt-s3-dev246`, not committed)
- Jira / GitHub updates: Jira NUT-246 hand-off comment (see Jira); no GitHub posting (`PR_REVIEW_STYLE = summary`)
- Verdict: **APPROVE WITH COMMENTS** — Blocker 0, Critical 0, Major 0, Minor 5, Info 5
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate with the other reviews; sequence PR #153 (architecture v1.0.33) before or with #158 (STD-05)
