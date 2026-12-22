# Review Report — NUT-224 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-224-webkit-race-specs` (PR #150, one commit, base `66fddf9`) |
| Commit reviewed | b0cfd97d794521fe9ce5bb28215f4c55c170f44f |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only fix for DEF-043 (C101, D-064): two files under `e2e/`, +30/-9 lines, no `src/` change. Both fixes wait on state instead of time (no sleeps, no `waitForTimeout`), reuse the existing `waitForAppReady` helper (C35) and Playwright retrying assertions, and keep the same predicate and the same expected value, so no assertion is weakened (AC2-07 is stricter: it now pins the baseline at 2). Branch, commit subject, Jira key and attribution all follow §9. There are no Blocker, Critical or Major findings. Three Minor points are cheap to fix: a redundant re-read and magic number in AC2-07, a commit message that says the helper changed when it did not, and a comment line one character over the print width.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 4 |

## Checks Run
Read-only review, as instructed. No e2e, build or ESLint run.

| Check | Command / source | Result |
|-------|------------------|--------|
| Diff scope | `git diff --stat origin/master...origin/fix/NUT-224-webkit-race-specs` | Only `e2e/nut-14-qa-components.spec.ts` (+17/-7) and `e2e/nut-17-qa-journey.spec.ts` (+13/-2). No generated files, secrets or lockfile change |
| Whitespace | `git diff --check` | Clean |
| Debug / dead code | grep of the diff for `console.`, `TODO`, `FIXME`, `waitForTimeout`, `.only`, `skip` | None |
| Line width (Prettier `printWidth` 100, `.prettierrc`) | awk over added lines | One comment line is 101 characters (STD-03) |
| Prettier / ESLint / `tsc` | Not run by me. An `npx prettier` stdin check was denied by the permission system and I did not work around it. | Relying on the PR's Dev Record: ESLint and Prettier pass on both specs, `tsc --noEmit` and `npm run build` pass. G5 (orchestrator) should confirm on CI |
| File size (§1, 400 lines) | `git show <head>:<file> \| wc -l` | nut-14 spec 375 (was 365). nut-17 spec 618 (was 607), already over (STD-05) |
| Import convention | `git grep 'support/app-ready'` | The new import `./support/app-ready` follows the pattern in 9 other specs, and the same parent-then-sibling order as `nut-17-qa-journey.spec.ts:5-7` |
| Commit | `git log origin/master..origin/fix/NUT-224-webkit-race-specs` | One commit, Conventional Commits, key `[NUT-224]`, subject 79 chars, `Claude-Session` trailer |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `e2e/nut-17-qa-journey.spec.ts:132-135` (and `:140`) | Coding Standards §1 (no magic numbers), §6 (one behaviour per test) | `await expect(rules).toHaveCount(2)` already proves the count is 2, so `const before = await rules.count(); expect(before).toBe(2);` is a redundant second read plus a second assertion of the same fact. The literal `2` is repeated (`toHaveCount(2)`, `toBe(2)`) and `before` is now always 2, so the name suggests a measured baseline that no longer exists. The sibling assertion at `:76` also uses a bare `2` with a trailing comment. | Reads as more logic than there is, and the intent ("hint + one error") is carried only by a comment. No behavioural risk. | Name the value once and drop the re-read: `const HINT_PLUS_ERROR = 2; ... await expect(rules).toHaveCount(HINT_PLUS_ERROR); ... await expect(rules).toHaveCount(HINT_PLUS_ERROR);`. Keeping a measured `before` is also fine, but then drop the extra `expect(before).toBe(2)`. |
| STD-02 | Minor | commit `b0cfd97` message body, line "nut-14 AC3-12: add waitForAppReady (committed root) to waitForHydration" | Coding Standards §9 (one logical change, accurate history) | The message says `waitForAppReady` was added **to** `waitForHydration`. The diff leaves `waitForHydration` (`tests/acceptance/nut-14/browser.ts:188`) untouched: `waitForAppReady(page)` is called at the call site (`nut-14-qa-components.spec.ts:271`) in front of it. The PR body wording ("It now also calls") is accurate; only the commit text is off. | A later reader of `git log` will look for a helper change that is not there. The call-site choice is right under D-025 (5), which sends helper changes across older specs to a separate PR. | Reword on squash-merge, for example: "nut-14 AC3-12: call waitForAppReady before waitForHydration and poll the same unlabelled-inputs predicate against the same expected []". No new commit is needed if the squash message is edited. |
| STD-03 | Minor | `e2e/nut-14-qa-components.spec.ts:276` | Coding Standards §11 (Prettier, `printWidth` 100) | The comment line `// unlabelled for good and the test still fails; only the moment before React replaced the server` is 101 characters. Prettier does not reflow comments, so `prettier --check` still passes; it is a style drift only. | Cosmetic. | Rewrap the comment so that line breaks one word earlier ("... before React replaced / the server markup is no longer read as a failure."). |
| STD-04 | Info | `e2e/nut-17-qa-journey.spec.ts:127-129` | Coding Standards §8 (comments explain why) | The comment says the race occurred "about 1 run in 5". That rate rests on one failure in 5 repeats (Dev Record 259/260) and is not a stable fact. The WebKit-under-load cause and the DEF-043 reference are the useful parts. | Numbers in comments go stale and invite doubt about the fix. | Drop the rate; keep "raced the validation message in WebKit (DEF-043)". |
| STD-05 | Info | `e2e/nut-17-qa-journey.spec.ts` (618 lines) | Coding Standards §1 (files ≤ 400 lines) | The file was already 607 lines on `master`; this PR adds 11. Pre-existing and not introduced here, and a split would break the D-017 scope rule if done in this PR. | None for this PR. | Not for this PR. Consider a `tech-debt` follow-up issue to split QA journey specs by AC group, or a recorded exception for QA specs. |
| STD-06 | Info | PR #150 metadata | `jira-github-playbook` §2.2, §5.2 | The PR has no labels (`gh pr view` returns `labels: []`). The playbook asks for `ai-delivery` plus a type label on PRs. | Housekeeping and filtering only. | Orchestrator to add `ai-delivery` (and the test/defect type label used elsewhere), then `review:standards-approved`-style labels per §5.3 after this report. |
| STD-07 | Info (praise) | both specs | Coding Standards §6, §8 | Good practice: waits are on state (`aria-invalid`, `type="text"`, committed root) with retrying assertions and no sleeps. The AC3-12 poll keeps the same predicate and the same expected `[]`, and the comment explains why a real defect still fails. Comments cite DEF-008 and DEF-043, so the history is traceable. Test names and structure are unchanged. | n/a | none |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`nut-17-qa-journey.spec.ts:131-140`)
```ts
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
const rules = page.getByText(MESSAGES.passwordRules);
await expect(rules).toHaveCount(2);
const before = await rules.count();
expect(before).toBe(2);
await page.getByRole("button", { name: t.fields.password.show }).click();
await expect(password(page)).toHaveAttribute("type", "text");
await expect(rules).toHaveCount(before);
```
**Suggested**
```ts
// Settled state after blur: the hint plus the one error.
const HINT_PLUS_ERROR = 2;
await expect(password(page)).toHaveAttribute("aria-invalid", "true");
const rules = page.getByText(MESSAGES.passwordRules);
await expect(rules).toHaveCount(HINT_PLUS_ERROR);
await page.getByRole("button", { name: t.fields.password.show }).click();
await expect(password(page)).toHaveAttribute("type", "text");
await expect(rules).toHaveCount(HINT_PLUS_ERROR);
```
The test still proves "show/hide changes no message": the count is 2 before and 2 after the toggle took effect.
</details>

## Cross-references (not duplicated here)
- reviewer-quality: whether polling `[]` for the unlabelled inputs can pass in a transient state before React removes the server-rendered bubble inputs, and whether pinning the baseline at exactly 2 couples AC2-07 to the message count. Both are adequacy and design questions.
- reviewer-security: no security-relevant change (test-only, no secrets, no new dependency, no network or shell use).
- reviewer-performance: not assessed. The 31.1 min WebKit x10 run in the PR is a CI-time point only.

## Conclusion
APPROVE WITH COMMENTS. No Blocker, Critical or Major findings. STD-01 to STD-03 are fix-if-cheap; STD-02 can be handled by editing the squash message. STD-05 stays out of scope.
