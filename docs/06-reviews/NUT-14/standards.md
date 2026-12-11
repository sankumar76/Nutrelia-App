# Review Report — NUT-14 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 3 (delta re-review of `c337f1e..c65aa58`; round 2 reviewed `3a0ccc9..c50c7ec`, round 1 `2d8960d`) |
| Base…branch | `master...feat/NUT-14-design-tokens-components` (PR #32, STORY-01.04 DS-01) |
| Commit reviewed | c65aa58 |
| Date | 2026-12-11 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker/Critical/Major open; 1 Minor, 4 Info) |

## Summary
The round-3 fix items in my scope are closed. STD-14 is fixed: the toast tests moved to `e2e/nut-14-toast.spec.ts` (212 lines), the shared constants to `e2e/support/gallery.ts` (7 lines), and the developer spec is now 397 lines, under the 400 limit. STD-15 is fixed (`GalleryTextFieldProps`). STD-09 is fixed for the three comments I named, but the rewritten SEC-03 comment in the developer spec is itself 101 characters (STD-17, Minor). STD-16 is mostly fixed: deviation 2 now says "Approved", the `closeButton` gallery-only note is present, and the `/` first-load JS figure of 146.9 KB reproduces from `.next/diagnostics/route-bundle-stats.json`. What remains are PR wording slips (Info). The new files (`theme-init-script.tsx`, `theme-constants.ts`, `theme-init-script.test.tsx`, `toast-selectors-qlt14.test.ts`) meet the standards.

| Severity (open after round 3) | Count |
|-------------------------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 (STD-17 new) |
| Info | 4 (STD-12 accepted, STD-16 residual, STD-18 new, STD-19 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format on the 16 changed files | `npx prettier --check $(git diff --name-only c337f1e..c65aa58)` | all formatted |
| Lint, type-check, build, tests | not run by me (per brief: QA is running builds and tests in this worktree) | G5 passed at c65aa58 (orchestrator); PR body reports lint exit 0, tsc exit 0 |
| Line width, added lines of the delta | `git diff -U0 \| awk` over 100 columns | only the generated `field.tsx` class string, the one-line script constant (STD-18 note), four Prettier-unwrappable `test(` title strings, and `e2e/nut-14-design-tokens.spec.ts:213` (STD-17) |
| Line width, comments in all developer-authored files | `awk` on comment lines over 100 | none left except STD-17; the others listed are QA's e2e specs and older NUT-11/12 files, outside the delta |
| Debug / TODO / `any` / `@ts-ignore` / `eslint-disable` / `dangerouslySetInnerHTML` scan of the delta | `grep` | none |
| File sizes | `wc -l` | `nut-14-design-tokens.spec.ts` 397, `nut-14-toast.spec.ts` 212, `support/gallery.ts` 7 |
| Test-case count of the split | `grep -c "test("` on `c337f1e` vs now | 20 case definitions before; 17 now in the developer spec plus 3 in the toast spec, plus the new QLT-14 case. Matches the PR |
| `/` first-load JS | gzip level 6 of the `.js` files in the `/` first-load list of the current `.next/diagnostics/route-bundle-stats.json` | 146.9 KB (6 chunks); matches the PR |
| Commit messages `c337f1e..c65aa58` (5 commits) | `git log` | all Conventional Commits with `[NUT-14]` |

## Findings (new, delta only)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-17 | Minor | `e2e/nut-14-design-tokens.spec.ts:213` | §8 (comments), the 100-column convention applied in STD-09 | The SEC-03 comment rewritten in `1b1cfc7` has a 101-character line: `// blocks (style-src-attr, ADR-007 relaxes it in NUT-15). The only allowed violation is that one,`. Prettier does not wrap comments, so lint stays green. This is the same class of slip as STD-09, in a comment this pass wrote. | Style only; the rule was applied to every other comment in the pass. | Re-wrap the paragraph at 100, for example break after "NUT-15)." and let "The only allowed violation ..." start the next line. |
| STD-18 | Info | `tests/design/toast-selectors-qlt14.test.ts`; `e2e/support/gallery.ts` vs `e2e/nut-14-qa-tokens-theme.spec.ts:25-26` | §2 (consistent naming), §1 (DRY, rule of three not reached) | (a) The sibling design tests are named by AC (`tokens-ac1`, `contrast-ac5`, `no-hex-ac6`, `scans-ac8-ac9`); this one is named by a review finding (`qlt14`). (b) `LIGHT_BG` and `DARK_BG` now live in `e2e/support/gallery.ts`, and QA's `nut-14-qa-tokens-theme.spec.ts` still declares its own copies. (c) `theme-init-script.tsx:14` keeps the whole script as one 353-character template string; it is Prettier-clean and the JSDoc explains it, so no change is required. | (a) The AC the test protects (AC-3 toast look) is not visible from the file list. (b) Two copies of two colour strings. | (a) Optional: rename to `toast-look-ac3.test.ts` (the finding ID stays in the `describe` title). (b) QA may import from `./support/gallery` on its next touch of that file; not in my lane to require. (c) None. |
| STD-19 | Info | commit `1b1cfc7` | §9 (one logical change per commit) | The commit combines the Firefox/WebKit fix of the AC-9 form case (DEF-007) and the toast-spec split (STD-14). | Harder to bisect; no effect after the squash merge of PR #32. | None needed. For future stories, split "make it pass" and "move it" into two commits. |

## Previous Findings (re-review only)
| ID | Prior sev | Status | Evidence (c65aa58) |
|----|-----------|--------|--------------------|
| STD-09 | Minor | **Fixed** (new related finding STD-17) | The three named comments are now at most 100 characters: `contrast-ac5.test.ts:86-88` re-wrapped, `tooltip.tsx:52` shortened ("small arrow, STD-06"), `gallery-feedback.tsx:33` shortened ("per route"). A full scan of developer-authored files finds no other comment over 100. |
| STD-14 | Minor | **Fixed** | `nut-14-design-tokens.spec.ts` 564 to 397 lines (under 400, with only 3 lines of headroom); `nut-14-toast.spec.ts` 212; shared constants in `support/gallery.ts` (no duplicate left in the developer specs). No assertion removed: 20 definitions before, 17 + 3 after, plus QLT-14. The split file carries a header comment saying why it exists. The Firefox/WebKit adjustments are explained in comments (engine wording of the console line, Firefox folding repeated violations, WebKit `""` shadow) and SEC-03 stays strict: every non-Radix violation and console line is still fatal. `test.info().project.name === "firefox"` matches the project name in `playwright.config.ts:23`. |
| STD-15 | Minor | **Fixed** | `gallery-text-field.tsx:9,26`: `GalleryTextFieldProps`; no other user. |
| STD-16 | Info | **Mostly fixed** (residual below) | Fixed: deviation 2 reads "Approved by solution-architect (architecture v1.0.5 section 11, ADR-005 amended)"; `closeButton` gallery-only is stated after fix-pass deviation (c) in bold; the JS figure is 146.9 KB with the earlier 185.5, 185.1 and 270 KB figures withdrawn, and I reproduced 146.9. Residual (Info, developer, PR body only): (1) decision 7 says "measured as in architecture section 7", but §7 does not define the method (performance PRF-01 proposed it; it is deferred to #35). Say "measured as proposed in PRF-01 (not yet in architecture section 7)". (2) The PR says the developer spec is 391 lines; it is 397. (3) The "Local edits to the CLI output" list does not name the `field` FieldLabel ring removal (it is only in the round-3 table row F3). (4) The "Quality loop evidence" table keeps the round-1 test counts (600 tests, 80 e2e) above the round-3 evidence; fine as history, but label it "round 1 head". The two overlapping lint-probe suites and the long QA e2e files from round 2 are still QA's and the orchestrator's call. |
| STD-12 | Info | **Accepted-deferred** | Unchanged (consolidated section C). |
| STD-13 | Info (praise) | n/a | Still true: Conventional Commits with `[NUT-14]` on all 5 commits, exact pins, no new dependency, local edit to generated `field.tsx` marked in a comment (`field.tsx:94-96`) and in the PR. |
| STD-01 to STD-08, STD-10, STD-11 | — | Unchanged, closed in round 2 | Not re-opened by the delta; the `cn` and `sonner` lint rules are untouched. |

## Other standards checks on the delta (no finding)
- **`theme-init-script.tsx`**: JSDoc says what and why (DEF-006, frame before the body script); named exports; `readonly` props; `nonce?: string | undefined` fits `exactOptionalPropertyTypes`; the nonce is spread only when defined; no raw HTML sink (`dangerouslySetInnerHTML`), the why-comment explains `suppressHydrationWarning`. The script reads the storage key from `theme-constants.ts` and the provider imports the same constant, so there is one source for the key (§1 no magic strings). In-depth CSP and nonce review is reviewer-security's.
- **`theme-constants.ts`**: one constant, JSDoc names both users. Placement beside the two consumers in `components/common` is consistent with the source tree (architecture §10 does not list individual files there).
- **`theme-init-script.test.tsx`**: co-located, named by behaviour ("falls back to the system setting when localStorage is blocked"), arrange/act/assert in a small helper (`runScript`, 25 lines), no network, no real data; the script runs in `node:vm` with stand-ins, so it needs no browser.
- **`toast-selectors-qlt14.test.ts`**: a non-vacuous guard (at least 5 matching rules) plus the presence-selector scan; header comment explains why and points to the e2e case.
- **`globals.css`**: new comment explains why (`data-styled="true"`, QLT-14), tokens only, no hex. Prettier's multi-line selectors are formatter output.
- **`ac3-components.test.ts`**: the `it.fails` marker and the three-class allowance were removed as the old comment instructed; no dead code left. The DEF-004 regression case checks both the `focus-visible` variants and the ring classes.
- **Layering**: `layout.tsx` imports `components/common`; no business logic in UI; no new dependency.
- **Error handling and logging**: the script's `try/catch` around `localStorage` is intentional, explained in the test name and covered by a test; no logging added.

## Issues for other roles
- developer: STD-17 (one comment), STD-16 residual (4 PR wording points). Cheap; can ride with the next push or be accepted at the gate.
- qa-engineer: STD-18 (b), duplicate colour constants in `nut-14-qa-tokens-theme.spec.ts`; round-2 items on QA file size and the overlapping lint suites still stand.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-14/standards.md`
- Jira / GitHub updates: Jira comment on NUT-14 (round 3 standards verdict); nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — verdict APPROVE WITH COMMENTS (0 Blocker, 0 Critical, 0 Major, 1 Minor, 4 Info open); STD-09, STD-14, STD-15 are closed and STD-16 is down to PR wording; the developer may fix STD-17 and the PR wording in one small push, otherwise master can accept them at the story gate
