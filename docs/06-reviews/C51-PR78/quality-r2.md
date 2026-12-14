# Review Report — C51 (GitHub #70, PR #78, Jira NUT-17) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (fix-pass delta only) |
| Delta | `b73c4fa..0d7eb58` (d391c83 fix pass, 9c84a0e test-plan §14, 0d7eb58 low-entropy fixture + `.gitleaksignore`) |
| Commit reviewed | 0d7eb58 |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All three round-1 quality findings are fixed (F5, F7, F8). The new guards and probes behave as the architecture v1.0.11 ruling says, and every R5 case has a test with an exact assertion. G-09 is not weakened. Each changed check is now at least as strict as before, except that the `server-response-time` assertion is gone. Its removal is the R1 ruling, and the unthrottled probes at 600 ms replace it, pinned in `budgets.test.ts`. One new Minor: a probe judges only the status and `Location` of its last request (QLT-09).

| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff b73c4fa..0d7eb58` | 21 files, +1972 / −905. Monolith split into `scripts/nfr/{budgets,commands,entry,judge,probes,report,runs,session}.ts`. No `src/` |
| Changed tests | `npx vitest run tests/scripts/nfr tests/acceptance/nut-15/nfr-and-csp.test.ts --coverage.enabled=false` | 6 files, **149 / 149 pass** (9.7 s) |
| Coverage of changed scripts | same files plus `--coverage.include=scripts/nfr/**` | scripts/nfr: 98.8 % lines, 91.4 % branches, 100 % functions. Uncovered: the CLI bootstrap of `nfr-lighthouse.ts` (lines 20-26), the step-summary write (`commands.ts:100`) and a few fallback branches in `probes.ts` |
| Full suite / build / e2e | not run | Not run, per the brief (low memory on the machine). PR CI covers them |
| PR CI | `gh run view 49305159441` | **success** on head 0d7eb58 (quality, security, e2e) |
| NFR dispatch | `gh run view 49302540226 --log` | **success** on d391c83. Only docs, two test fixtures and `.gitleaksignore` changed after it (`git diff --stat d391c83..0d7eb58`), so the run is valid evidence for the head. Probes: register 200/11 ms, login 200/12, not-found 404/7, diary 200/13, entry 307 → `/diary/2026-12-14` 7 ms, all PASS. LCP median: `/register` 1378, `/login` 1336, Diary 1338 ms, every run ended on its own path. Estimate 1908 ms = 1338 + 562.5 + 7 (formula confirmed). Final gate: all five outcomes `success` |

## Prior findings
| ID | Fix item | Status | Evidence |
|----|----------|--------|----------|
| QLT-01 | F5 | **Fixed** | `nfr.yml`: the redact step has `id: redact`, and the upload has `if: ${{ !cancelled() && steps.redact.outcome == 'success' }}`. The final gate also requires `REDACT = success`. G-09 pins both: "uploads the reports only when the redaction succeeded", plus the order of redact before upload |
| QLT-02 | F7 | **Fixed** | Limits are now named constants, pinned exactly in `budgets.test.ts` (2000, 0.1, 600 / 200, 1.2, 3 runs, baselines 1353/1379/1340, run ID). `judge.test.ts` tests both sides of each boundary (LCP 2000 passes / 2001 fails, CLS 0.1 / 0.101). G-09 now checks the summary wiring, the curl proof step and every final-gate outcome. The "asserts exactly …" test is split and renamed to say "guest pass" |
| QLT-03 | F8 | **Fixed** | One source: `scripts/nfr/budgets.ts`. `lighthouserc.json` repeats LCP and CLS (JSON cannot import), and the header of `budgets.ts` says so. G-09 "pins the guest LCP/CLS assertion to the script's limit" imports `LCP_MAX_MS` and `CLS_MAX`, so the two copies cannot drift without a red test |
| QLT-04 | — (Info) | Done | `DIARY_PLAN.finalPath = /^\/diary\/2026-11-18$/`. Tested: another date fails |
| QLT-05 | — (Info) | Open, optional | `readRun` still trusts `finalDisplayedUrl`. No impact for server redirects |
| QLT-06 | F9 | Partly | The double directory read is gone and the `as PagePlan` casts are removed. The Diary is still judged twice → QLT-11 (Info) |
| QLT-07 | — (Info) | Mostly done | `AbortSignal.timeout(10_000)` added and tested. A JSON-escape case was added. The exit-1 path of `runRedact` is still not tested → QLT-12 |
| QLT-08 | — | Settled | Arch v1.0.11 (R1: Lighthouse SRT is a diagnostic; R4: the estimate is information only) |

## Architect R5 cases: implementation and tests
| Case | Implemented in | Test (exact assertion) | Result |
|------|----------------|------------------------|--------|
| Wrong status, incl. 307 on the Diary | `probes.ts:judgeProbe` (exact `expectedStatus`) | `probes.test` "fails a 307 from the Diary", 200 on not-found, 500 on register. `commands.test` `runProbe` exits 1 on a real 307 server. `runSummary` exits 1 on a 307 record | Met |
| > 600 ms fails | `judgeProbe` (`> SERVER_RESPONSE_MAX_MS`) | 600 passes with a warning, 601 fails | Met |
| > 200 ms warns, never fails | `judgeProbe` (warns only for 200 < m ≤ 600) | 200 → no warning, 201 → warning and no failure. `runSummary` exits 0 with `WARN probe login` | Met |
| Timeout fails | `measure` + `AbortSignal.timeout`, `error: request TimeoutError` | Real server that never answers, 100 ms timeout → error and 1 failure. A refused connection also fails | Met |
| Entry hop > 600 ms fails | same `judgeProbe` path, plus a `DATED_DIARY` check on `Location` | "fails a hop over 600 ms". `/login` and a bare `/diary` fail | Met |
| Throttling-method guard | `judge.ts:runFailures` (method ≠ `devtools` or no `requestLatencyMs` → error on every run) | simulate, missing method, missing latency | Met. The missing-method test asserts only `length > 0` (QLT-12) |
| 1.2 × baseline LCP warning | `judge.ts:lcpFindings` (warns only at ≤ 2000) | Diary 1623 → no warning, 1625 → warning and no failure. Login and register use their own baselines | Met |
| Estimate formula | `entry.ts:estimateEntryLcp` = LCP median + `requestLatencyMs` + hop median | 1353 + 562.5 + 12. It does not use Lighthouse SRT, and is undefined when the hop or the Diary is missing. Runner: 1908 | Met |

## G-09 / NFR tests: weakened or not
| Test | Before (b73c4fa) | After (0d7eb58) | Verdict |
|------|------------------|-----------------|---------|
| Local build | `/npm run (vercel-)?build/` | `/npm run vercel-build/` | Stronger |
| SHA pinning | in the build test | its own test, same assertion | Same |
| Guest assertions | keys {LCP, CLS, SRT}, each error / exact / median | keys exactly {LCP, CLS}, each error / imported constant / median. A new test checks that `server-response-time` appears nowhere | SRT removal is the R1 ruling. PRF-04 moves to the probes (600 error, 200 warn), which are pinned and tested. Not weakened |
| Runs / mobile | 3 and mobile, both configs | same | Same |
| URL coverage | `some(endsWith(...))` | `toEqual(["/register","/login"])` and `toEqual([DIARY_PATH])` | Stronger (exact lists) |
| Entry step | regex `nfr-lighthouse.ts entry` | every `PROBE_NAMES` entry is in a `for name in` loop, and signed-in probes take `$COOKIE_HEADER_FILE` | Stronger. A guest probe given a header file also throws in `runProbe` (tested) |
| New | — | timeout 10 min, curl proof, summary wiring, final gate (5 outcomes), upload gated on redaction, step order | Added |
| Deleted `tests/scripts/nfr-lighthouse.test.ts` (280 lines) | — | Its cases are covered again in `tests/scripts/nfr/*.test.ts`: final-URL guard, missing run, runtime error, missing metrics, redaction, `withSession` | No loss found |

## Findings (new in round 2)
| ID | Severity | File:line | Rule / NFR | Issue | Impact | Suggested fix |
|----|----------|-----------|------------|-------|--------|---------------|
| QLT-09 | Minor | `scripts/nfr/probes.ts:68-75` | PRF-04 probe guard (R3) | `measure` keeps only the **last** request's `status` and `Location` (`last = {...}` is overwritten in each loop iteration). If earlier samples answered differently (for example an intermittent 500, or a 307 to `/login` before the session settles) and the last one answered as expected, the probe passes. The median then also includes timings of responses that were not the page | Low. The curl proof step and the Lighthouse final-URL guard catch a steady redirect, so this hides only intermittent wrong answers. Still, the probe's own status guard is weaker than its doc comment ("the exact status") claims | Keep every status seen and fail when any differs: e.g. `const statuses = new Set<number>()` and `const locations = new Set<string>()` in the loop. Return `error: "status changed: 500, 200"` when `statuses.size > 1`, or likewise for `locations`. **Test:** a local server that answers 500 on its first timed request and then 200 → `judgeProbe` has 1 failure |
| QLT-10 | Info | `scripts/nfr/probes.ts:99-103` | Doc accuracy | The doc says "undefined when it is missing or malformed", but non-JSON content makes `JSON.parse` throw | Fails closed: `main` catches it and `summary` exits 1, but no `summary.md` is written for that run | Wrap the parse and return `undefined` (the record then shows "no result"), or reword the doc |
| QLT-11 | Info | `scripts/nfr/commands.ts:90` | Maintainability (was QLT-06) | `judgePage(DIARY_PLAN, signedInRuns)` repeats work that `signedIn.results[0]` already holds | None | `signedIn.results.find((r) => r.requested === DIARY_PLAN.requested)` |
| QLT-12 | Info | `tests/scripts/nfr/commands.test.ts:133-140`; `tests/scripts/nfr/judge.test.ts:111-114` | Test adequacy | (a) The exit-1 path of `runRedact` is untested. The upload gate depends on it; the YAML side is pinned by G-09. (b) "fails when the method is missing" asserts only `length > 0` | None today: the logic is a one-line ternary, and the other guard tests use message assertions | (a) Mock `redactDirectory` (or make a file unwritable) and expect exit 1 plus a message that names the file but not the value. (b) Assert `toContain("throttling is undefined")` |

## Issues for other roles
- **reviewer-security:** F6 (token-part masking) is in `session.ts:secretForms` and tested (`includes the token part`, `masks the token part as well as the whole value`). Your re-check confirms it. The `.gitleaksignore` entries pin exact fingerprints of commit d391c83 (no patterns or paths), as the file header says.
- **reviewer-standards / reviewer-performance:** F4, F9, F10 and F1-F3 are yours to verify. From a correctness view, F1-F3 behave as the ruling says (table above).
