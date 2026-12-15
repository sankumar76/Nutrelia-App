# Review Report — NUT-111 (DEF-024) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-111-master-ci-webkit-gitleaks` (PR #85; base `4ea7415`) |
| Commit reviewed | `6dddf53` (the branch has since moved to `832bd32`; see "Note on the newer commit") |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
A test-only fix-forward: no `src/` change, no new dependency, no secret added. The Gitleaks entry is exemplary (one exact fingerprint, no pattern or path, reason and "do not add a pattern" note in the file, and the fixture now reuses the shared `TEST_AUTH_SECRET`). `typeDate` is well commented and does not weaken the assertions. What is left is Minor: the route name type was widened to `string`, an unnamed 750 ms constant, and a `finally` block that can mask an earlier failure. The newer commit `832bd32` already fixes two of the three.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) in the worktree (HEAD `832bd32`, a superset of `6dddf53`) | exit 0; "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit` (same HEAD) | exit 0, no output |
| Secret hygiene | `git show 4ea7415:tests/integration/age-gate-atomic.test.ts` line 28 (value masked), `.gitleaksignore` diff | line 28 is the `secret:` literal, so the fingerprint is exact; the literal is gone at `6dddf53`; no secret in the diff or in DEF-024 |
| Dead code / debug / casts / TODO | read of the added lines | none |
| Not run | Gitleaks, Semgrep, build, e2e | out of scope for this review (read-only; PR CI covers Gitleaks) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `e2e/nut-19-qa-age-gate.spec.ts:375,378` (at `6dddf53`) | Coding Standards §10 TypeScript ("fixed sets as string-literal unions") | The old `typeDate` returned `"segments" \| "text"`; the new one returns `Promise<string>` and types `name: string`, losing the closed set of routes. | A typo in a route name or a caller comparing the result compiles. The set is fixed and small. | `type DateRoute = "segments" \| "separated-segments" \| "text";` and use it for the return type and `name`. **Fixed in `832bd32`.** |
| STD-02 | Minor | `e2e/nut-19-qa-age-gate.spec.ts:393` | §1 ("No magic numbers or strings") | `{ timeout: 750 }` is an unexplained literal; it is the per-route settle time, and it decides how long each failed route costs (up to 3 x 750 ms). | The reason for 750 ms is not visible; changing it later is guesswork. | `/** How long one typing route may take to show its value before the next route is tried. */ const ROUTE_SETTLE_MS = 750;` and `{ timeout: ROUTE_SETTLE_MS }`. **Not fixed in `832bd32`.** |
| STD-03 | Minor | `tests/integration/qa-nut-19-register.test.ts:576-578` | §1 ("never swallow exceptions"), §4 error handling | In the `finally` block `await locked; await adultInFlight; await holder.$disconnect();` run in sequence. If `locked` or `adultInFlight` rejects, the later lines are skipped (the `holder` connection leaks), and the new rejection replaces the assertion error that put the test in `finally`. | A failure in this test would show a misleading error and leave a connection open for the next test. | Settle each step independently: `try { await locked; } finally { await holder.$disconnect(); }` then `await adultInFlight.catch(() => undefined)` so the first failure stays visible. **Fixed in `832bd32`** (inner `finally`, result captured and asserted). |
| STD-04 | Info | `e2e/nut-19-qa-age-gate.spec.ts` (487 lines), `tests/integration/qa-nut-19-register.test.ts` (638 lines) | §1 (files <= 400 lines) | Both files were already over the limit at `4ea7415` (470 and 627 lines); this PR adds 17 and 11 lines. `typeDate` is about 30 lines, under the 40-line limit. | None new; the size is pre-existing and was raised in the NUT-19 review. | No action in this PR. Split by AC group when either file is next touched in a larger change. |
| STD-05 | Info | `.gitleaksignore:8-12` | §5 (secrets never committed), §11 (Gitleaks on every push) | Good practice. One exact fingerprint (`<commit>:<path>:generic-api-key:28`), verified against `4ea7415` line 28; no path or rule wildcard; the comment gives the reason and repeats "do not add a pattern or a path". The fixture was changed to `TEST_AUTH_SECRET` (`tests/support/auth-secret.ts`, documented as not a secret) instead of silencing the file. | Keeps the scan strict for all future commits. | None. |
| STD-06 | Info | commits `a5b6eb4`, `834cabc`; `docs/07-qa/defects/DEF-024-*.md` | §9 (Conventional Commits, one logical change per commit) | (a) The commits use `fix(ci):` although only test and CI-fixture files changed; `test(e2e): ...` or `test(qa): ...` (as the third commit does) matches the content better. (b) In DEF-024 the "3." item sits under **Evidence** but continues the **Actual Result** list. Branch `fix/NUT-111-...` and the `[NUT-111]` key follow §9 and the playbook (§7.3). | Cosmetic; the squash message will be taken from the PR title. | Squash-merge with a `test(...)` or `fix(test): ...` subject; move item 3 into **Actual Result**. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-02
**Current**
```ts
.poll(() => field.inputValue(), { timeout: 750 })
```
**Suggested**
```ts
/** How long one typing route may take to show its value before the next route is tried. */
const ROUTE_SETTLE_MS = 750;
...
.poll(() => field.inputValue(), { timeout: ROUTE_SETTLE_MS })
```

### STD-03
**Current (`6dddf53`)**
```ts
} finally {
  release();
  await locked;
  await adultInFlight;
  await holder.$disconnect();
}
```
**Suggested** (what `832bd32` does, in essence)
```ts
} finally {
  release();
  try { await locked; } finally { await holder.$disconnect(); }
  adultResult = await adultInFlight.catch((error: unknown) => error);
}
expect(adultResult).toBe("redirected");
```
</details>

## Note on the newer commit
The worktree and branch are at `832bd32` ("close the lock connection in an inner finally and assert the sign-up redirected; typed route as a test annotation"), one commit after the head named in the brief. Its diff (`6dddf53..832bd32`, 20 insertions, 7 deletions, two test files) was read: it closes STD-01 and STD-03, adds a typed `recordRoute` helper with a doc comment, and introduces no new standards issue. Lint, Prettier and `tsc` were run on it. Only STD-02 remains open there.

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Counts: Blocker 0, Critical 0, Major 0, Minor 3, Info 3
- Artefacts written/updated: `docs/06-reviews/NUT-111/standards.md` (in the `wt-status` worktree, not staged or committed)
- Jira / GitHub updates: one summary comment on PR #85 (see the hand-off message)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — consolidate with the other three reviews; STD-02 is a one-line fix the developer or QA can take with any other change
