# Review Report — NUT-224 (DEF-043, C101) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master (66fddf9)...origin/fix/NUT-224-webkit-race-specs` (PR #150) |
| Commit reviewed | `b0cfd97d794521fe9ce5bb28215f4c55c170f44f` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix targets the cause the defect names (GitHub #147). The fix is test-only: 2 specs changed (+30/−9) and no `src/` change.
Every new wait is deterministic: it waits on a state (a Playwright retrying assertion, `expect.poll`, or the
project helper `waitForAppReady`). There is no sleep, no `waitForTimeout`, and no `skip`, `fixme`, `fail`, `slow` or `.only`.
No assertion is weaker. AC2-07 is now **stricter**: the old version could pass even when no error message ever appeared
(baseline 1, after 1), and the new one requires the settled hint plus error (2). A real defect still fails both tests.
Two Minor findings (a redundant variable, and a "nothing changed" check that was already timing-blind before this PR)
and two Info notes. None blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat origin/master...origin/fix/NUT-224-webkit-race-specs` | 1 commit `b0cfd97`; `e2e/nut-14-qa-components.spec.ts` (+17/−7), `e2e/nut-17-qa-journey.spec.ts` (+13/−2) |
| Sleeps / markers | grep of the diff for `waitForTimeout`, `setTimeout`, `test.skip/fixme/fail/slow`, `.only` | none (grep exit 1) |
| Helper use | `git show <branch>:e2e/support/app-ready.ts`, `git grep waitForAppReady` | `waitForAppReady` (C35 helper) is used as in about 10 other specs; `openRegister` (`e2e/support/auth.ts:128-131`) already calls it for AC2-07 |
| Product path for the toggle | `git show <branch>:src/components/auth/password-field.tsx` | Show/hide is local `useState`, and the input `type` and `FieldError` render from one Controller render. The resolver is async (lazy, `preload()` in `use-register-form.ts:24-35`) and `mode: onBlur`. This confirms the blur message arrives after `blur()` resolves, which is the race the fix waits out |
| Expect timeout | `playwright.config.ts` | No `expect.timeout` override, so the default 5 s applies to `toHaveCount` and `expect.poll` |
| CI on head `b0cfd97` | `gh pr checks 150` | `security` pass; `quality` **pending** at review time |
| E2E evidence | PR #150 Dev Record (developer, locked run, `--retries=0`) | WebKit `--repeat-each=10` 520/520; Chromium 52/52; Firefox 52/52 |
| Unit tests / e2e / build | — | **Not run by me.** The brief forbids e2e and builds (one locked run team-wide) and asks for no worktree. No unit test or source file changed. I rely on the Dev Record above and CI |

## AC Conformance (DEF-043 expected fix)
| AC / expectation | Implemented in | Tested / evidenced by | Result |
|------------------|----------------|-----------------------|--------|
| NUT-17 AC2-07: show/hide changes no message, value stays as typed (`NUT-17-test-cases.md:74`) | `e2e/nut-17-qa-journey.spec.ts:121-142` | Baseline waits for `aria-invalid="true"` (l.131) and `toHaveCount(2)` (l.133). The toggle is synced on `type="text"` (l.139). Then `toHaveCount(before)` (l.140) and `toHaveValue("abc")` (l.141) | PASS, stricter than before |
| NUT-14 AC3-12: autocomplete attributes, no input without a label | `e2e/nut-14-qa-components.spec.ts:263-287` | `waitForAppReady` (l.271) + `waitForHydration` (l.272). The same predicate and the same `toEqual([])` are now polled (l.278-286). A permanently unlabelled input still fails after 5 s | PASS, not weakened |
| DEF-043: both pass every time, test-only fix | both specs | WebKit x10 520/520, Chromium/Firefox 52/52 at `--retries=0` (Dev Record) | PASS (evidence from the developer's run) |
| No sleep, no skip/fixme/fail, no assertion weakened | both specs | Diff grep and line-by-line reading | PASS |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `e2e/nut-17-qa-journey.spec.ts:133-135,140` | Maintainability | `before` is always 2. `toHaveCount(2)` already waited for it, then `count()` re-reads it and `expect(before).toBe(2)` checks it a second time. The variable implies a measured, variable baseline that no longer exists | Readers may think the baseline can vary. 2 lines of noise | Drop `before` and assert `await expect(rules).toHaveCount(2)` after the toggle. The comment can say "hint + error, unchanged" |
| QLT-02 | Minor | `e2e/nut-17-qa-journey.spec.ts:138-140` | AC2-07 test adequacy (pre-existing gap, **not** introduced here) | The "no message changed" check after the toggle is a retrying positive assertion whose expected value is already true, so it passes on its first poll. The current product renders `type` and the error in one commit (`password-field.tsx`), so a synchronous regression (the toggle remounts the field or clears the error) is caught. An **asynchronous** one is not caught, for example a future `trigger()` in `onToggle` with the async resolver. The test also toggles only one way, while the test case says "toggling" | A future async regression in show/hide validity could pass. The old one-shot `count()` had the same blind spot, so this is no regression | Toggle back as well, then re-assert at the second sync point (snippet below). Optional, can be a follow-up |
| QLT-03 | Info | `e2e/nut-14-qa-components.spec.ts:271-272` | Design | After `waitForAppReady` (committed root), `waitForHydration` can only pass at once, unless the buttons sit in a Suspense boundary that is still dehydrated. Keeping it is harmless. The real determinism comes from the `expect.poll`, which also covers boundaries that hydrate late. The comment explains both | None | None needed. A future clean-up of `waitForHydration` across NUT-14 specs could swap it for `waitForAppReady` |
| QLT-04 | Info | both specs | Praise | The comments name the defect IDs, the mechanism and why the polled predicate still fails on a real defect. `expect.poll(...).toEqual([])` matches the existing pattern in the same file (`nut-14-qa-components.spec.ts:218`) | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01 / QLT-02
**Current** (`e2e/nut-17-qa-journey.spec.ts:131-141`)
```ts
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
const rules = page.getByText(MESSAGES.passwordRules);
await expect(rules).toHaveCount(2);
const before = await rules.count();
expect(before).toBe(2);
await page.getByRole("button", { name: t.fields.password.show }).click();
await expect(password(page)).toHaveAttribute("type", "text");
await expect(rules).toHaveCount(before);
await expect(password(page)).toHaveValue("abc");
```
**Suggested**
```ts
const toggle = page.getByRole("button", { name: t.fields.password.show });
const rules = page.getByText(MESSAGES.passwordRules);
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
await expect(rules).toHaveCount(2); // hint + error, settled
await toggle.click();
await expect(password(page)).toHaveAttribute("type", "text");
await expect(rules).toHaveCount(2);
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
// Back to hidden: a second sync point, after any work the first toggle started.
await toggle.click();
await expect(password(page)).toHaveAttribute("type", "password");
await expect(rules).toHaveCount(2);
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
await expect(password(page)).toHaveValue("abc");
```
**Test that would catch the QLT-02 gap:** run the suggested version against a mutation in `password-field.tsx`
where `onToggle` changes the field's error state asynchronously, for example by clearing or re-validating it after a
promise. The current single-toggle version passes on its first poll. With the round trip, the second
`toHaveCount(2)` and `aria-invalid` reads most likely come after the first toggle's async work has finished.
</details>

## Issues for other roles
- **Orchestrator:** CI `quality` on `b0cfd97` was still pending when I reviewed. Confirm it is green before the story gate.
