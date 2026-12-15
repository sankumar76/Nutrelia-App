# Review Report — NUT-16 (STORY-01.06) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (re-review) |
| Base...branch | `4ea7415...ab170da` on `feat/NUT-16-four-width-a11y` (PR #71, draft) |
| Commit reviewed | `ab170da` |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All six round 1 findings (STD-01 Major, STD-02..06 Minor) are fixed and I verified each in the code. The new work
(`/login`, `/more`, signed-out rows, the DOB stop, `required-fields.spec.ts`, `support/forms.ts`, `support/guest.ts`,
the README "Rules for every form", the `pressTab` change) follows the standards: strict types, no `any`, no `!`, no
`eslint-disable`, no new dependency, no secrets, doc comments that say why, and every new check has a negative test.
Lint, Prettier and `tsc` are green. Four new findings, none above Minor: the R-1 known-gap marker does not name its
follow-up ticket (NUT-107 exists), `registryProblems` has outgrown the size and complexity limits without a
justification, and the README counts four specs where there are now six. No Blocker, Critical or Major.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 (2 carried from round 1, 1 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) at `ab170da` | pass, "All matched files use Prettier code style" |
| Type-check | `npx tsc --noEmit` | pass, exit 0 |
| Dead code / debug / secret scan | grep over the added lines of `e2e/`, `tests/`, `playwright.config.ts`, `README.md`, `.github/` for `console.`, `debugger`, `TODO`, `FIXME`, `eslint-disable`, `@ts-`, `any`, casts, token/secret/password assignments | none (only `as const`) |
| Scope | `git diff --name-only 4ea7415...ab170da` | only `e2e/`, `tests/e2e-harness/`, `README.md`, `playwright.config.ts`, `.github/workflows/ci.yml`, `docs/06-reviews/NUT-16/`; no `src/` and no `package.json` / lockfile change |
| Size | `wc -l`; function spans read by hand | every file under 400 lines (largest `keyboard.ts`, 241); `installPageHelpers` about 37 lines, `armFocusRecorder` about 33; `registryProblems` 38 lines but complexity about 22 (STD-11) |
| Not run (per brief) | `npm run build`, `npm run test:e2e` | not run; the Dev Record carries the evidence |

## Previous Findings (round 1)
| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| STD-01 (= QLT-01) | Major | **Fixed** | `tests/e2e-harness/routes.test.ts:19-27` looks the two not-found rows up by path (`statusOf`); the file also holds the "accepts a normal page ... without any other change" test; green with the `/register`, `/login`, `/more` rows added. README example updated. |
| STD-02 | Minor | **Fixed** | `keyboard.ts` split into `installPageHelpers` (about 37), `armFocusRecorder` (about 33), `expectKeyboardStructure`, `expectKeyboardWalk`, `expectNoTrapAfterLast`, `pressTab`; the keyboard spec test callback is about 14 lines and the fixtures moved to `armRingFixture`. All at most 40 lines. |
| STD-03 | Minor | **Fixed** | `MAX_CLASSES_IN_NAME`, `MAX_OFFENDERS_LISTED`, `MIN_FOCUS_RING_PX`, `DEFAULT_VIEWPORT`, `STARTED_COUNTER_KEY`, `MAX_PRESSES_PER_STOP` are named and documented; the literal `"__nutTransitions"` now appears once. |
| STD-04 | Minor | **Fixed** | `axe.ts:5-6` derives `AxeResults` / `Result` from `AxeBuilder["analyze"]`; no `axe-core` import. |
| STD-05 | Minor | **Fixed** | `SCAN_WIDTHS` in `viewports.ts:28` is the one pair; `a11y`, `keyboard` and `reduced-motion` specs all use it; `AXE_WIDTHS` and `KEYBOARD_WIDTHS` are gone. |
| STD-06 | Minor | **Fixed** | `shell.ts` has no alias re-exports; the NUT-15 and NUT-18 specs import `WIDTHS` from `viewports` and `DIARY_PATH` from `routes`; no assertion changed in those diffs. |
| STD-07 | Info | Not fixed (no action required) | `overflow.ts` still uses a 100 ms settle between two reads; documented and acceptable. |
| STD-08 | Info | Not fixed (no action required), see STD-13 | Copy duplicated in tests; one more string joins it (`ALL_REQUIRED_LINE`). |
| STD-09 | Info (praise) | Still true | Doc comments, no `any` / `!` / `enum`, named exports, Conventional Commits with `[NUT-16]`. |

## New Findings (delta since round 1)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-10 | Minor | `e2e/required-fields.spec.ts:7-17,41`; `README.md` "Rules for every form" item 1; `e2e/routes.ts:36-37` | Coding Standards §1 (no untracked deferred work; "TODOs without a ticket" is dead-code checklist item 11), §8 (comments explain why, link the source) | The R-1 known gap is explained well, but the spec, the README and the `test.fail` description call the follow-up "a separate Sev-4 follow-up" without its key. The ticket exists: **NUT-107** (STORY-02.12, "Required-field convention on auth forms", labels `follow-up`, `sev-4`; T1 is NUT-108). The README also says "never silence a violation with ... a test marker" a few lines later in the same file, which reads as a contradiction of `test.fail`. | The one intentional expected-failure in the suite is not traceable from the code. When NUT-107 lands, the developer has to find the flag by reading prose; a reader who sees `test.fail` and the README rule cannot tell it is the sanctioned exception. | Name NUT-107 in all three places: the `R1_GAP_OPEN` comment, the `test.fail` description (`"UX 4.5 R-1 gap, flips with NUT-107 (C58)"`), and the README item. In the README closing paragraph say "never silence a violation with `disableRules`, `exclude` or a test marker, except the one named gap `R1_GAP_OPEN` (NUT-107)". Add "set `R1_GAP_OPEN` to `false`" to NUT-107's acceptance criteria (scrum-master). |
| STD-11 | Minor | `e2e/routes.ts:92-129` (`registryProblems`) | Coding Standards §1 (functions at most 40 lines, cyclomatic complexity at most 10, justify exceptions inline) | The function is 38 lines but holds about 20 decision points (one loop, 11 `if`s with `||` / `&&` chains, two `??`), so its complexity is about 22. This delta added the 3xx rule, `finalPath`, `requiredFields` and `allFieldsRequired` checks to it. ESLint has no `complexity` rule, so no gate caught it. I should have raised it in round 1; it was already near 15 then. | Every new registry rule makes it longer; the next rule pushes it past 40 lines. Hard to test in pieces (each rule needs a full-row fixture). | Make it a list of small named rules, which also keeps "one rule, one test": `const RULES: readonly ((route: RouteEntry) => string[])[] = [nameProblems, pathProblems, statusProblems, finalPathProblems, requiredFieldProblems]` and `registryProblems = routes => [...emptyProblem(routes), ...duplicateProblems(routes), ...routes.flatMap(route => RULES.flatMap(rule => rule(route)))]`. The existing `routes.test.ts` cases pin the messages, so the refactor is safe. If kept as is, add an inline justification comment. |
| STD-12 | Minor | `README.md` "Adding a screen to the matrix" (first paragraph and the helper list near the end) | Coding Standards §8 (README updated when behaviour changes) | The paragraph says "four Playwright specs that read one list" and the table lists four. Two more specs now read the registry: `signed-out.spec.ts` (SEC-02) and `required-fields.spec.ts` (R-1). The helper list `registry, overflow, axe, theme, keyboard, motion, forms, viewports` omits `guest`. | A contributor adding a row is told four checks apply; two further checks can fail on it (a signed-in row must 307 to Log in; a row with `requiredFields` is checked for `aria-required`). | Say "six Playwright specs", add two rows to the table (`signed-out.spec.ts`: every `auth: true` row answers a guest with 307 to `/login?next=<path>`; `required-fields.spec.ts`: rows with `requiredFields`, see "Rules for every form"), and add `guest` to the helper list. |
| STD-13 | Info | `e2e/support/forms.ts:10`; `e2e/required-fields.spec.ts:36-45` | Coding Standards §10 Frontend (strings in one resource file, NFR-10; scoped to `src/`); §6 (one behaviour per test) | (a) `ALL_REQUIRED_LINE = "All fields are required."` is a literal copy of the copy that NUT-107 will add to `src/messages/en.json` (same pattern as STD-08). (b) One test checks both `aria-required` and the all-required line, behind one `test.fail`, so when NUT-108 (aria-required) lands before the line, the test stays an expected failure and masks the progress. | (a) The two strings can drift. (b) Partial progress is invisible. | Optional. (a) Read the line from `src/messages/en.json` once NUT-107 adds the key. (b) Split into two tests with two flags (`R1_ARIA_GAP_OPEN`, `R1_LINE_GAP_OPEN`), or one test per rule, so each flips on its own. Cross-ref reviewer-quality. |

### Good practice noted (Info, praise)
- `support/guest.ts` is split from `registry.ts` with a comment saying why (Vitest must not load Playwright's `expect`); `signed-out.spec.ts` has two negative tests that name the row.
- `pressTab` documents why a native date field is one stop and bounds the presses (`MAX_PRESSES_PER_STOP`), with a fixture that proves the walk still ends and still reports a trap.
- CI: the matrix keeps pinned action SHAs, quotes `"$E2E_BROWSER"` in the shell, and `ci-browsers.test.ts` pins the matrix, env and report name. The `playwright.config.ts` filter is one expression with a comment.
- README R-2 names the exact helper path and the three held-press specs that stand as its check; all four paths exist.
- Commits: Conventional Commits with `[NUT-16]` on the story's own commits; the diff against `4ea7415` contains only this story's files even though NUT-19's branch was merged in on the way (the squash will be clean). The branch carries one `WIP:` commit (`ef5b846`) and merge commits; they disappear on squash, so no action, but the squash message must be the PR title `NUT-16: ...`.

## Cross-references
- STD-13 (b) touches test design: reviewer-quality owns adequacy.
- No security-hygiene issue (no secrets, no string-built queries or commands, no new dependency, synthetic user only). The SEC-02 check and the `auth: true` wording are reviewer-security's.
- CI wall time and the Firefox / WebKit 30 s load timeouts in the Dev Record are reviewer-performance's; no timeout was raised in this diff.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-16/standards-r2.md` (in the wt-status worktree, not committed)
- Jira / GitHub updates: one summary comment on PR #71; one hand-off comment on Jira NUT-16
- Open questions: none
- Risks raised: none
- Verdict: **APPROVE WITH COMMENTS**: Blocker 0, Critical 0, Major 0, Minor 3 (STD-10, STD-11, STD-12), Info 3 (STD-07, STD-08 carried; STD-13 new)
- Recommended next agent: orchestrator. Consolidate with quality and performance round 2; the three Minors are cheap and can ride in the developer's next pass (STD-10 and STD-12 are text-only).
