# Review Report — NUT-114 — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-114-e2e-sharding` (PR #98) |
| Commit reviewed | `30c8403` |
| Date | 2026-12-15 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The matrix, the `--shard` wiring and the per-shard artifact name match the Dev Context and §9.2 exactly. PR run 49613298144 shows the Chromium half of AC-2 adds up: 614 + 623 = 1,237 planned, 1,226 passed, 11 skipped, 0 failed. **QA risk R-1 is clear.** None of the five updated CI-shape test files is weaker than before. Three are equal and two are stricter, and one new invariant (shards 1..n per browser, no duplicates) was added. The remaining gaps are pre-existing or are already in QA's planned test file. Duplicate parsing and the unvalidated cast are left to STD-03.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Changed CI-shape tests + `ac1-ci-quality-loop` | `npx vitest run <5 changed files> tests/acceptance/nut-11/ac1-ci-quality-loop.test.ts --maxWorkers=1` | 6 files, 84 tests passed |
| Scope (AC-4) | `git diff --name-only origin/master...HEAD -- playwright.config.ts e2e src package.json` | empty |
| PR CI | `gh pr view 98` (read-only) | `quality`, `security`, `e2e (chromium 1/2)`, `e2e (chromium 2/2)` SUCCESS |
| Mutation reasoning on the updated tests | manual, see the strictness table | see below |

## AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 PR = 2 Chromium jobs; push = 9 (2/3/4) | `ci.yml:84` (name), `:96-99` (`include` + `fromJSON`, push/PR ternary) | `ci-browsers.test.ts:33-62`, `ci-wiring.test.ts:44-58`; PR run 49613298144 (2 jobs) | PR half **met**. Push half is a static check only until the first master run (QA AC1-06). See QLT-01 |
| AC-2 per-engine passed+skipped = unsharded total, 0 failed | `ci.yml:121,165` (`E2E_SHARD` env → `--shard="$E2E_SHARD"`) | CI evidence (PR body): Chromium 1,237 / 1,226 / 11 / 0, equal to the baseline | Chromium **met**. Firefox and WebKit pending on the master run (QA AC2-06) |
| AC-3 every e2e job ≤ 12 min on the first green master run | shard counts 2/3/4 | post-merge reading (PO amendment, does not hold the gate) | Pending. PR jobs 5m59s / 4m16s |
| AC-4 listed items unchanged; PR says so | `timeout-minutes: 20`, `fail-fast: false`, env, cache key `:154`, `vercel-build` `:142`, Postgres `:101-114` are all unchanged in the diff; PR body lists every item | `ci-wiring.test.ts:60-62` (timeout ≤ 20), `:57` (fail-fast), drift/order tests (vercel-build before the test step) | **Met**. The cache key has no working test guard (QLT-02) |
| AC-5 unique artifact per shard, failure only | `ci.yml:168-173` | `ci-browsers.test.ts:68` (name), `ac3-e2e-job.test.ts:45-50` (`if: failure()`), uniqueness follows from the no-duplicate (browser, shard) test | **Met** (static). The failure path is QA's probe PR (AC5-03/04) |

## Strictness of the updated tests (QA R-1)
| Case | Old assertion | New assertion | Verdict |
|------|---------------|---------------|---------|
| C-01 `ci-browsers` "matrix…" | `browser` is a string; text contains the push expression, `'["chromium","firefox","webkit"]'`, `'["chromium"]'` | `browser` key absent; `include` is a string; exactly 2 `fromJSON` literals that parse and are validated per entry (`asEntry`); push engine set == {chromium, firefox, webkit}; PR engine set == {chromium}; push expression present | **Stricter** |
| (new) `ci-browsers` shards 1..n | — | per list and per browser: one common `shards`, and the sorted shard list == `[1..shards]` (catches gaps, duplicates, a wrong `shards`) | **Added** |
| `ci-browsers` report name | `toContain("name: playwright-report-${{ matrix.browser }}")` | full name with `-${{ matrix.shard }}`, plus an exact `E2E_SHARD` env check | **Stricter** (closes the prefix gap QA noted in §4) |
| C-02 `ci-wiring` matrix | contains the push expression, the 3-browser literal, and `/\|\| fromJSON\('\["chromium"\]'\)/` | parsed engine sets, plus the PR literal anchored as the `\|\|` operand at the end of the expression, plus `fail-fast` | **Equal or stricter**. Swapping the push and PR lists, or removing an engine, fails it |
| C-03 `ci-wiring` command | `run === "npm run test:e2e"` | `run === 'npm run test:e2e -- --shard="$E2E_SHARD"'` (exact) plus an exact env value | **Stricter**. An inline `${{ }}` in `run:` fails |
| C-04 `ac3-e2e-job` | `findIndex(=== "npm run test:e2e")` > vercel-build | same, with the exact new string | **Equal** |
| C-05 `ac2-drift` | `indexOf` > chain > -1 | same, with the exact new string | **Equal** |
| C-06 `nut-12-config` | `chain < indexOf("npm run test:e2e")` (a missing command gave -1, which already failed because chain ≥ 0) | adds an explicit `playwright >= 0` | **Equal or stricter** |

No assertion was deleted or loosened. The ordered push-literal match in C-02 is now an engine-set match. Order has no meaning in a matrix, so this loses no strictness.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/e2e-harness/ci-browsers.test.ts:49-62`; `.github/workflows/ci.yml:84` | AC-1; §9.2 T1 | No unit test pins the parts of AC-1 that make sharding happen. Changing the PR list to a single `{chromium,1,1}` entry, or every engine to `shards: 1`, passes all updated tests (1..n holds for n = 1). The job name `e2e (<browser> <shard>/<shards>)` is not asserted anywhere. Not a regression: the old tests had no shard concept | A slip back to unsharded jobs would only show up as a time-budget breach on master (Firefox goes back to Act), not as a red unit test | QA's planned `tests/acceptance/nut-114/ci-e2e-sharding.test.ts` already covers this (AC1-02 "PR list has at least 2 entries", AC1-03 exact job name). Make sure that file lands before the story gate. If it slips, add `expect(pullRequest.length).toBeGreaterThanOrEqual(2)` and `expect(e2e["name"]).toBe("e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})")` here. Keep the map as invariants, not 2/3/4, because of the standing authority |
| QLT-02 | Minor (pre-existing) | `tests/e2e-harness/ci-browsers.test.ts:69` | AC-4 (per-browser cache key unchanged) | `expect(text).toContain("-${{ matrix.browser }}")` is meant to guard the per-browser cache key, but the artifact name at `ci.yml:171` already satisfies it (it did before too, at `playwright-report-${{ matrix.browser }}`). So the AC-4 cache-key item has no working guard. Someone could add `-${{ matrix.shard }}` to the key, or drop the browser from it, and the test would still pass | A shard-keyed cache would fragment the Playwright cache into 9 entries and add download time to AC-3. A key without the browser would restore the wrong engine | Parse the step and assert it exactly: `expect(asRecord(steps.find(s => s["id"] === "playwright-cache")?.["with"])["key"]).toBe("playwright-${{ runner.os }}-${{ steps.playwright.outputs.version }}-${{ matrix.browser }}")`. QA AC4-04 plans the same. Either place is fine; one is enough |
| QLT-03 | Info | `tests/e2e-harness/ci-browsers.test.ts:68` | AC-5 | The artifact name is checked with `toContain` on the raw workflow text, not on the upload step's `with.name`. A matching string in a comment or another step would satisfy it | Low. Today the only match is the upload step | When the helper from STD-03 is extracted, assert `asRecord(upload["with"])["name"]` exactly |
| QLT-04 | Info | `.github/workflows/ci.yml:168-173` | AC-5; QA OQ-4 / AC5-07 | "Re-run failed jobs" on one shard re-uploads the same artifact name in the same run. This is unchanged from the per-browser name, and per-shard names make a clash less likely, not more | None new | No change. QA records the behaviour on the probe PR |
| QLT-05 | Info (praise) | `ci.yml:99,121,165`; `ci-browsers.test.ts:14-30` | — | `include` + `fromJSON` follows the Dev Context exactly. The shard reaches the shell only through env. The artifact name uses `matrix.shard` (no `/`). Parsed entries are validated at runtime (`asEntry`), and the 1..n invariant guards the standing-authority bumps without pinning 2/3/4 | — | Keep. The cross-file duplication and the `as` cast in `ci-wiring.test.ts:51` are already STD-03 (not repeated here) |

## Cross-references
- Stale comments: README, the test header and `playwright.config.ts:7` are STD-01, STD-02 and STD-06 (reviewer-standards).
- Shard balance: PR run test steps 4.6 vs 3.0 min (ratio 1.5), runtime skips count as slots. This belongs to reviewer-performance (QA R-3 / EC-01).
- Expression injection and the SEC-09 artifact are SEC-01 and SEC-02 (reviewer-security), with no issue found.

## Hand-off
- Status: COMPLETE
- Verdict: **APPROVE WITH COMMENTS**. Blocker 0 · Critical 0 · Major 0 · Minor 2 (QLT-01, QLT-02) · Info 3 (QLT-03..05)
- Artefacts written/updated: `docs/06-reviews/NUT-114/quality.md`
- Jira / GitHub updates: Jira NUT-114 hand-off comment. No GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (R-1 is cleared by this review)
- Recommended next agent: orchestrator. Consolidate with standards (REQUEST CHANGES, STD-01), security and performance. QLT-01 and QLT-02 are closed by QA's planned `nut-114` test file or by a one-line assertion each in the developer's fix pass
