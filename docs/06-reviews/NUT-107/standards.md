# Review Report — NUT-107 (STORY-02.12) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136, 7 commits incl. 2 master merges, 18 files, +429 / -40) |
| Commit reviewed | `13daf60` |
| Date | 2026-12-21 |
| **Verdict** | **REQUEST CHANGES** (0 Blocker, 0 Critical, 1 Major, 4 Minor, 2 Info) |

## Summary
The code change is small, correct against UX 4.5 R-1, and follows the standards: `aria-required` is set once in the shared field components with a documented `required` prop, the line is one shared component with its text in `en.json` (NFR-10), there is no new dependency, no secret, no hex colour, no debug code, and ESLint, Prettier and `tsc` are clean. The waiver removal is done properly (deleted, not emptied, and pinned by a scan with a self-check). One item must be fixed before merge: `README.md` still tells readers that Register and Log in are a "known gap" waived through `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS` and `test.fail`, which this PR deletes (STD-01). The Minor findings are a grown test-helper function, a duplicated literal in the new e2e spec, one more line in an already over-long function, and commit types.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 4 |
| Info | 2 |

## Checks Run
Read-only, in the PR worktree at `13daf60` (clean, matches `origin/feat/NUT-107-required-field-convention`). No build, no e2e, no full lint.

| Check | Command | Result |
|-------|---------|--------|
| Lint (changed files) | `npx eslint --no-warn-ignored <the 17 changed .ts/.tsx files>` (project config: `jsx-a11y`, layering zones) | no output, 0 errors, 0 warnings |
| Format | `npx prettier --check <all 18 changed files>` | "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit --incremental false` | exit 0 |
| Targeted test | `npx vitest run src/components/auth/required-field.test.tsx --no-coverage` | 1 file, 12 passed |
| CI on the head | `gh pr view 136` status checks | quality, security, e2e (chromium 1/2), e2e (chromium 2/2): all SUCCESS |
| Debug and dead code | `git diff -U0` scan for `console.`, `debugger`, `TODO/FIXME`, `.only`, `eslint-disable`, `@ts-ignore`, `any`, `!.`, `as` casts, hex colours, `test.skip/fixme/fail` | only hits are the three strings inside the pin test's self-check (intended) |
| Secrets, deps, generated files | `git diff --name-only` for `.env*`, lockfiles, generated; `package.json` untouched | none |
| Size and complexity (§1) | measured by hand on the changed functions (the extra-rule ESLint run was too slow here and was stopped) | STD-02, STD-04 |
| Stale references | `grep R1_ARIA_GAP / R1_LINE_GAP / KNOWN GAP` in the branch | `README.md` lines 181 and 195 (STD-01); the rest are governance history (decision-log, gate-log) |
| Not run | full `npm test`, build, e2e (G5 is the orchestrator's) | n/a |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Major | `README.md:181` and `README.md:195` (not in the diff; same text on `origin/master` at 178 and 192) | Coding Standards §8 (README and docs updated when behaviour or configuration changes); AC-6 (C60) | The README e2e section still says Register and Log in "do not do this yet", names `R1_ARIA_GAP_PATHS` and `R1_LINE_GAP_PATHS` in `e2e/routes.ts`, says "their test is marked `test.fail`", and that "a unit test pins both sets to those two paths". Line 195 lists the sets as the one allowed exception to the no-marker rule. This PR deletes both sets and both `test.fail` calls, and the pin test now asserts the opposite. | The README is the document a new developer reads to learn what the harness does. It now describes code that does not exist and invites someone to re-add the waiver, which D-035 forbids without a master ruling. | Rewrite line 181 after "A new form meets R-1 from the start." to: "Register and Log in meet it since NUT-107 / NUT-108; there is no waiver, and `tests/e2e-harness/routes.test.ts` fails if any `R1_*GAP` set, `test.fail(`, `test.fixme(` or 'KNOWN GAP' comes back (D-035, C60)." In line 195 delete "except the one named gap `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS` (NUT-107, NUT-108)". Add the README to the change list in the PR Dev Record. |
| STD-02 | Minor | `e2e/support/forms.ts:42-95` (`allRequiredLineProblems`; the `evaluate` callback is `:50-95`) | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, justify exceptions inline) | QLT-18 added a nested loop (`for` > `if` > `if`) to the browser callback. The function grew from about 23 to 54 lines and the callback from about 20 to 46, with complexity near 14 (two `\|\|`, two `&&`-or-`\|\|` conditions, a loop and six `if`s) and nesting five deep. No inline justification. The ESLint config does not enforce the §1 limits, so CI did not flag it. | The function now checks three unrelated things (readability, live region, position). A fourth R-1 rule (the audit in QLT-19 and gaps G1..G5 in the PR notes) will land in the same block. | Split into two evaluate calls that return their own problem lists: `lineReadabilityProblems(line)` (the box and clip checks, about 25 lines) and `linePlacementProblems(line)` (live region and above-first-field, about 15 lines), and have `allRequiredLineProblems` concatenate them. The browser callback cannot call outer helpers, so each helper owns one `line.evaluate`. Or add `// §1: one browser callback, kept together because it cannot call outer helpers`. |
| STD-03 | Minor | `e2e/nut-107-required-fields.spec.ts:25` | Coding Standards §1 (no magic strings), §10 Frontend ("all user-facing strings live in one resource file", NFR-10) | `childOrder` compares `child.textContent.trim()` with the literal `"All fields are required."` inside the browser callback, while the same file already has `LINE = messages.Auth.allFieldsRequired` (line 11) for every other check. | If the text in `en.json` changes, `childOrder` stops classifying the paragraph as `line`, and the failure reads as an order problem (`["p","field"]` against `["line","field"]`), not as a changed text. | Pass the text in: `page.locator("form[novalidate]").evaluate((form, line) => [...form.children].map(...child.textContent.trim() === line...), LINE)` and drop the literal. |
| STD-04 | Minor | `src/app/(auth)/register/page.tsx:22-68` (`loadLabels`, 45 to 47 lines) and `:24` (`shared`) | Coding Standards §1 (functions ≤ 40 lines), §2 (names reveal intent) | `loadLabels` was already over 40 lines on master (flagged as STD-03 in the NUT-97 review) and gains two more. The new second translator is named `shared`, which says nothing about what it is; `t` is the register scope and the other is the whole `Auth` namespace. The same two lines are added to `login/page.tsx:24` (that function stays under 40). | Cumulative drift of a function that every new form field touches; the vague name makes the `allRequired` line harder to trace to `Auth.allFieldsRequired`. | Rename `shared` to `auth` in both pages (`const auth = await getTranslations("Auth"); ... allRequired: auth("allFieldsRequired")`). For `register/page.tsx`, the strength-text block can move to `loadStrengthText(t)`, which also removes the §1 overage that NUT-97 STD-03 recorded. Optional for this PR beyond the rename. |
| STD-05 | Minor | commits `c7611d4`, `9965f32`, `e7956bb` | Coding Standards §9 (Conventional Commits, one logical change per commit) | These three commits change only `e2e/**` and `tests/**` but use the type `feat(auth)`. The type should be `test(e2e)` (the §9 test-only form), so the changelog would not list them as features. `ac720cc` starts with `merge:`, which is not a Conventional Commits type. `f484ff9` carries `[NUT-108]` while the rest carry `[NUT-107]` (acceptable: NUT-108 is the sub-task that story names). | None after a squash merge; the history on the branch is read only by the PR. | No rewrite (the branch is pushed, never force). Use the squash title below. For the next story, type test-only commits `test(e2e): ... [KEY]`. |
| STD-06 | Info | `src/components/auth/login-form.test.tsx:100-127`; `src/components/auth/register-form.test.tsx:139-166` | Coding Standards §1 (DRY: rule of three), §6 (conventions) | The three "required-field convention" tests are copied almost line for line in the Log in and Register tests (only the field count and the first field name differ), and the regex `/\srequired(=\|\s\|>)/i` appears in six places across three test files. Two copies are within the rule. | The third copy arrives with Forgot password and Reset password (NUT-118, UX 4.9.4); a change to the convention then needs three edits. | When the third form is built, add `expectRequiredConvention(html, { inputs, firstField })` in `src/components/auth/` test support and a named `NATIVE_REQUIRED` constant. No action for this PR. |
| STD-07 | Info | whole PR | — | **Good practice.** The `required` prop is documented with the reason for `aria-required` over native `required` (§8, why not what). The line text is one shared key in `en.json`, passed through the existing labels objects, no per-form copy (NFR-10, §1 DRY). The waiver is deleted rather than emptied, with a pin test that scans three files and proves its own regex catches each form of waiver. Fixtures cover ten ways a line can be unreadable plus two positive controls. `aria-required={required ? true : undefined}` never renders `aria-required="false"`. Tests use no real data. Commit bodies state the reason for each change. | — | Keep. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-02 split
**Current** (`e2e/support/forms.ts:50-95`, abridged)
```ts
return line.evaluate((element) => {
  const problems: string[] = [];
  const ownBox = element.getBoundingClientRect();
  if (ownBox.width <= 1 || ownBox.height <= 1) { ... }
  else { for (...) { if (...) {...} if (node !== element && clipsChildren) { if (...) {...} } } }
  if (element.closest('[aria-live], ...') !== null) { ... }
  const form = element.closest("form");
  if (form === null) { ... } else { ... }
  return problems.map((problem) => `the all-required line ${problem}`);
});
```
**Suggested**
```ts
const readability = await line.evaluate(readabilityProblems);   // box, clip, clip-path, clipping ancestor
const placement = await line.evaluate(placementProblems);       // live region, inside form, above first field
return [...readability, ...placement].map((problem) => `the all-required line ${problem}`);
```
where each function is self-contained (Playwright serialises it), at most 40 lines and complexity 10, declared in the same file.

### STD-03
**Current**
```ts
if (child.tagName === "P" && child.textContent.trim() === "All fields are required.") {
```
**Suggested**
```ts
async function childOrder(page: Page): Promise<string[]> {
  return page.locator("form[novalidate]").evaluate(
    (form, line) => [...form.children].map((child) => { /* ... child.textContent.trim() === line ... */ }),
    LINE,
  );
}
```

### Squash title
`feat(auth): required-field convention on Register and Log in (aria-required, All fields are required., R-1 waiver removed) [NUT-107]`
Shorter form if the subject limit matters: `feat(auth): required-field convention on Register and Log in [NUT-107]` (NUT-108 in the body).
</details>

## Version control check (§9)
Branch `feat/NUT-107-required-field-convention` matches `CLAUDE.md` §7.3. PR title `NUT-107: STORY-02.12 Required-field convention on auth forms (...)` matches. Every commit has a Jira key and a reason in the body. The diff holds only story files (the two master merges brought in NUT-97 and NUT-115 with no cross-over: the three-dot diff lists 18 files, all in scope). No generated file, lockfile, `.env*` or secret. See STD-05 for commit types.

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- orchestrator / master: `docs/project-state.md` condition C60 and `docs/05-backlog/pending-story-notes.md` row 3 still read as open; close C60 at the story gate once STD-01 is fixed. The `docs/00-governance` references to the waiver are history and stay.
- reviewer-quality / qa-engineer: test adequacy (the unscanned QLT-19 hidden-input case, the off-screen and `opacity:0` gaps G1..G5, WebKit and Firefox runs) is outside this review.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-107/standards.md` (wt-status)
- Jira / GitHub updates: see the comments posted on NUT-107 and PR #136 (summary style)
- Open questions: none
- Risks raised: none
- Recommended next agent: developer — fix STD-01 (README) and, if cheap, STD-02 to STD-04, then re-run reviewer-standards on the new diff only
