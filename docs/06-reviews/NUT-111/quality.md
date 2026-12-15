# Review Report — NUT-111 (DEF-024) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master (4ea7415)...fix/NUT-111-master-ci-webkit-gitleaks (6dddf53)` — PR #85 |
| Commit reviewed | 6dddf53bd140bfb6aca936a8f899ca1148f9b5be |
| Date | 2026-12-14 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
This is a test-only fix-forward. No file under `src/` changed. It fixes all three causes in DEF-024 at their root.

`typeDate` is still a real test of keyboard entry and cannot pass vacuously:
- All three routes type with `page.keyboard`.
- The only non-keyboard write is the reset to `""`, which can never equal the target date.
- A route counts only when the control reports exactly the ISO value. The test's own `toHaveValue(dob)` and the submit outcome (Diary, or BLOCK) are unchanged.
- If no route works, the helper throws and lists each route's value.

The original QLT-03 intent is kept: the 4-digit year is typed through the engine's own date editor on all three engines, and nothing uses `fill()`.

The AC6-05 fix does not hide a product concurrency problem. The extra row came from a test that left a valid adult sign-up running in the background. That sign-up was queued behind an external ACCESS EXCLUSIVE lock and finished correctly when the lock was released (one user, one profile, no orphans). Awaiting it now also surfaces a rejection, which `Promise.race` used to swallow, so the test is stricter than before.

There are two Minor findings, both cheap to fix: the awaited sign-up's outcome is not asserted, and the route each engine used is not recorded for the post-merge WebKit run.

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
| Integration (both changed files) | `npx vitest run tests/integration/age-gate-atomic.test.ts tests/integration/qa-nut-19-register.test.ts` | 2 files, **60 passed** (38.99 s) |
| Stability of lock test + AC6-05 | `npx vitest run tests/integration/qa-nut-19-register.test.ts` x2 | 53 passed, 53 passed |
| PR CI | run 49356277678 (`gh pr view 85`) | quality, security (Gitleaks), e2e: SUCCESS. The e2e job runs **Chromium only** on PRs. |
| Linux WebKit evidence | QA probe, PR #85 comment / DEF-024 | Image `mcr.microsoft.com/playwright:v1.65.2-noble`, static page. `06051987` gives "" and `06/05/1987` gives `1987-06-05`. The route list gave the intended value for 4 dates in all 3 engines. |
| Gitleaks fingerprint | `git show 4ea7415:tests/integration/age-gate-atomic.test.ts` line 28 | Line 28 is the old literal. The fingerprint is exact, with no pattern or path. |
| e2e / build | n/a | Not run, per the brief's constraints |

## AC Conformance (DEF-024 expected results)
| Expected result | Implemented in | Tested by | Result |
|-----------------|----------------|-----------|--------|
| A keyboard-typed date gives the same YYYY-MM-DD value on every engine (no engine skipped, no `fill()`) | `e2e/nut-19-qa-age-gate.spec.ts:375-403` (`typeDate`) | QLT-03 tests at `:408-428` (assertions unchanged). Evidence: Linux probe in 3 engines; PR CI (Chromium); QA local run (Windows, 3 engines). | Met. **Linux WebKit on the real spec is only proven by the post-merge master run** (QLT-04). |
| `security` job green: no high-entropy fixture secret | `tests/integration/age-gate-atomic.test.ts:11,29` (`TEST_AUTH_SECRET`); `.gitleaksignore:12` (exact fingerprint of history commit 4ea7415) | Gitleaks in PR CI (SUCCESS) | Met |
| AC6-05 row count is deterministic | `tests/integration/qa-nut-19-register.test.ts:546,572-577` | My 3 runs and QA's runs green. Root cause (the in-flight adult sign-up) removed. | Met (QLT-01 suggests making it explicit) |
| No product change | — | `git diff --stat`: no `src/` file changed | Met |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `tests/integration/qa-nut-19-register.test.ts:575-578` | Test adequacy (§7: meaningful assertions); resource cleanup | 1. `await adultInFlight` waits for the queued adult sign-up but does not assert its outcome. 2. If `locked` or `adultInFlight` rejects, the `finally` throws: it replaces any earlier assertion error from the `try` and skips `holder.$disconnect()`. | 1. The "no product concurrency issue" claim (the sign-up queued behind the lock completes correctly after release) is only implied. A future change that makes it fail or hang would show up as a confusing finally-block error or a test timeout, not as a clear assertion. 2. A leaked holder connection could hold the lock until the pool is dropped. | Capture the outcome, always disconnect, then assert: see the snippet below. |
| QLT-02 | Minor | `e2e/nut-19-qa-age-gate.spec.ts:375, 413, 423` | Test adequacy / diagnosability | The helper returns the route it used, but both callers ignore it. The return type was also widened from a literal union to `string`. | The post-merge master run is the only Linux WebKit proof (QLT-04), and its report will not show which route each engine took. Route drift will also go unseen: for example, Chromium silently moving to "separated-segments", or WebKit Windows moving to "text" after a Playwright bump. The test stays green, but the evidence for QLT-03 ("typed the way a person does on each engine") gets weaker. | Record the route as a test annotation and keep the literal type: see the snippet below. |
| QLT-03 | Info | `e2e/nut-19-qa-age-gate.spec.ts:375-403` | QLT-03 (NUT-19) intent | **Verified not vacuous.** (a) Every route enters the date with `keyboard.type`. (b) The reset at `:386` writes `""`, which can never match the target. Any matching value therefore comes from keystrokes, even if an earlier failed route left segment state behind. (c) The match is exact (`toBe(iso)`), and the test then re-asserts `toHaveValue(dob)` and the submit outcome. (d) If all routes fail, the helper throws with the value each route left. Detection does not use the browser name. WebKit Linux needing "/" is native control behaviour, not an app defect. | None | None. Good fix: it confirms the result instead of trusting a single capability probe. |
| QLT-04 | Info | `.github/workflows/ci.yml:107` | Verification gap | PR e2e is Chromium only, and the workflow has no `workflow_dispatch` input to force all 3 browsers. The real spec on Linux WebKit is first exercised by the master push after merge. The probe covers the control itself on the same image, but not the app's control or its layout. | If the probe and the app's control differ, master stays red one more round. | Orchestrator: watch the master run after merge and re-open DEF-024 if either QLT-03 WebKit test fails. The per-browser CI split (NUT-16, already planned) could add an opt-in all-browser PR run. |
| QLT-05 | Info | `tests/integration/qa-nut-19-register.test.ts:589-601` (AC6-05) | Test design (pre-existing) | AC6-05 compares a **global** `profile.count()` before and after, in a database shared by every test in the file. Any future fire-and-forget write in an earlier test will make it flaky again. | Low; the current cause is fixed | Optional: count only the profiles of this test's users, for example `profile.count({ where: { user: { email: { in: [...] } } } })`, or keep the global count plus the orphan check as now. |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`qa-nut-19-register.test.ts:574-579`)
```ts
} finally {
  release();
  await locked;
  await adultInFlight;
  await holder.$disconnect();
}
```
**Suggested**
```ts
let adultOutcome: unknown;
try {
  // ... unchanged ...
} finally {
  release();
  try {
    await locked;
    adultOutcome = await adultInFlight;
  } finally {
    await holder.$disconnect();
  }
}
// The adult queued behind the lock is not lost: it completes once the lock is released.
expect(adultOutcome).toBe("redirected");
```
Test that catches it: this assertion itself. It fails clearly if a change makes the queued sign-up fail after release.

### QLT-02
**Suggested**
```ts
const ROUTES = ["segments", "separated-segments", "text"] as const;
type DateRoute = (typeof ROUTES)[number];
async function typeDate(page: Page, iso: string): Promise<DateRoute> { /* unchanged body */ }

// in each QLT-03 test
const route = await typeDate(page, dob);
test.info().annotations.push({ type: "date-route", description: route });
```
The master-run report then shows the route each engine took. This is the evidence that DEF-024 is fixed on Linux WebKit ("separated-segments" expected).
</details>

## Cross-references
- Performance of the 750 ms per-route poll window: see `docs/06-reviews/NUT-111/performance.md` PRF-01. A slow settle can only cause a false **fail**, never a false pass. I agree with Info.
- The `.gitleaksignore` entry and the fixture-secret handling belong to reviewer-security. From a quality view: the entry is one exact fingerprint with a reason, and it adds no pattern or path.
