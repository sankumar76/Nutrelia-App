# Review Report — NUT-14 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta re-review of `3a0ccc9..c50c7ec`; round 1 reviewed `2d8960d`) |
| Base…branch | `master...feat/NUT-14-design-tokens-components` (PR #32, STORY-01.04 DS-01) |
| Commit reviewed | c50c7ec |
| Date | 2026-12-06 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker/Critical/Major open; 3 Minor, 3 Info) |

## Summary
The one Major of round 1 (STD-01, the `cn` package) is closed by the architect's ruling (architecture §11 v1.0.5), and the code now matches that ruling: `cn` is built once in `src/lib/utils.ts` with the `createCn` extension the ruling names, every `ui/*` file imports `@/lib/utils`, and a lint rule plus a probe test keep `sonner`, `cn` and `cn/config` to their single entry points. Eight of the nine round-1 Minors are fixed. One is only partly fixed (comment width, STD-09). The fix pass adds two small items: an e2e spec that is now 564 lines (STD-14) and a misnamed props interface (STD-15). All are cheap and none blocks the story gate.

| Severity (open after round 2) | Count |
|-------------------------------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 (STD-09 still open, STD-14 new, STD-15 new) |
| Info | 3 (STD-12 accepted, STD-13 praise, STD-16 new) |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (ESLint, then `prettier --check .`) | exit 0; "All matched files use Prettier code style!" |
| Type check | `npx tsc --noEmit` | exit 0, no output |
| Prettier on the 36 changed files | `npx prettier --check <changed files>` | all formatted |
| Line width of the changed files | `awk 'length>100'` over the delta | only generated `ui/*` class strings (CLI output, not wrapped by Prettier) and the lines named in STD-09 / STD-14 |
| Debug / TODO / `any` / `@ts-ignore` / `eslint-disable` scan of the delta | `grep` | none |
| Commit messages `3a0ccc9..c50c7ec` (7 commits) | `git log` | all Conventional Commits with `[NUT-14]` |
| Not run (per brief) | build, `npm test`, `npm run test:e2e` | QA is running them; the PR's claim "18 tests before and after the split" is not verified here |

## Findings (new, delta only)
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-14 | Minor | `e2e/nut-14-design-tokens.spec.ts` (564 lines; was 385 at `3a0ccc9`) | §1 (files ≤ 400 lines, justify exceptions inline) | The fix pass added about 180 lines of toast tests (lines 430-564: look, Undo, ring in both themes) and took the spec 164 lines over the limit with no justification. The same finding was raised for `tokens.test.ts` in round 1 (STD-03) and fixed by splitting. | The file keeps growing with each AC; hard to review. | Move the toast tests (QLT-01/QLT-02, the `for (const scheme …)` block from about line 430) to `e2e/nut-14-toast.spec.ts`, sharing the helpers. No assertion changes. |
| STD-15 | Minor | `src/components/dev/gallery-text-field.tsx:9` | §2 (names reveal intent, match the thing they describe) | The component was renamed `GalleryTextField` when moved out (fix for STD-04), but its props interface is still `TextFieldProps`. | Two names for one component; `TextFieldProps` reads like a shared type. | Rename to `GalleryTextFieldProps` (file-local, no other users). |
| STD-16 | Info | PR #32 description, Dev Record deviation 2 and the "Gates" list | §8 (documentation consistent with decisions) | Deviation 2 still says "Needs architect sign-off (#33)", but architecture v1.0.5 §11 approved `cn`, `shadcn` and `radix-ui` and the fix-pass table says so. Also: QA's `tests/acceptance/nut-14/lint-guards.test.ts` and the developer's `tests/lint/vendor-imports.test.ts` probe the same two lint rules (two overlapping suites), and four QA e2e files are over 400 lines (`e2e/nut-14-qa-tokens-theme.spec.ts` 637, `nut-14-qa-focus-motion.spec.ts` 398, `nut-14-qa-toast.spec.ts` 351). | Stale wording may confuse the next reader; overlapping tests double the lint-probe run time. | Developer: change "Needs architect sign-off" to "Approved, architecture v1.0.5 §11". For QA and the orchestrator (not my lane): decide which of the two lint-rule suites stays, and split `nut-14-qa-tokens-theme.spec.ts`. |

## Previous Findings (re-review only)
| ID | Round 1 sev | Status | Evidence (c50c7ec) |
|----|-------------|--------|--------------------|
| STD-01 | Major | **Fixed (ruled)** | Architecture §11 v1.0.5 approves `cn` 0.5.2 (MIT, no dependencies) and §10 UI rule 2 fixes how it is used; `package.json:36` unchanged (exact pin). `createCn` call matches the ruling (`src/lib/utils.ts:11-16`). Consolidated A3 and the PR (deviation 2) agree; PR wording is stale (STD-16, Info). |
| STD-02 | Minor | **Fixed** | `GallerySection` extracted (`src/components/dev/gallery-section.tsx`, 27 lines); `GalleryForm` is 32 lines (`useGalleryForm` hook plus render); `page.tsx` is 197 lines with a one-line JSDoc reason (static JSX tree, no logic), which is the "justify inline" option of B7. |
| STD-03 | Minor | **Fixed** (new related finding STD-14) | `tests/design/tokens.test.ts` removed; replaced by `tokens-ac1.test.ts` (70), `contrast-ac5.test.ts` (194), `no-hex-ac6.test.ts` (71) and the shared `token-oracle.ts` (116). All under 400 lines. Assertion counts unverified (QA runs the suite). |
| STD-04 | Minor | **Fixed** | `src/components/dev/gallery-text-field.tsx`: one component per file; schema and label type moved to `gallery-form-schema.ts`. Props interface name: STD-15. |
| STD-05 | Minor | **Fixed** | `src/components/ui/sonner.tsx:19` `export const TOAST_DURATION_MS = 5000;` with JSDoc (UX §7, A-07); used at line 40. |
| STD-06 | Minor | **Fixed** | Inline comments on `checkbox.tsx` (rounded-[4px], 20 px control) and `tooltip.tsx:52` (rounded-[2px], arrow); PR decision 15. The tooltip comment itself is 103 characters (see STD-09). |
| STD-07 | Minor | **Fixed (ruled)** | `components.json` `baseColor: "neutral"` accepted: ADR-005 amended, architecture v1.0.5; PR Dev Record decision 13 lists it (A5). |
| STD-08 | Minor | **Fixed** | `src/lib/utils.ts` has the "why this file exists" comment (`components.json` `utils` alias) and is the only importer of `cn`; all 11 `ui/*` files import `@/lib/utils` (diff of the 9 changed files; `grep` finds `"cn"` / `"cn/config"` only in `utils.ts`). `utils.test.ts` now tests the custom theme names (colour kept next to `text-h2`, size and shadow replacement), not only the vendor library. |
| STD-09 | Minor | **Not fixed (partly)** | Fixed: `layout.tsx:14-16`, `checkbox.tsx`, `contrast.ts`, `css-tokens.ts`. Still open: the 101-character comment moved with its block from `tokens.test.ts:262` to `tests/design/contrast-ac5.test.ts:86`. New in the fix pass: `src/components/ui/tooltip.tsx:52` (103). Also `src/components/dev/gallery-feedback.tsx:33` (105; JSX comment present since round 1, missed then). Prettier does not wrap comments, so lint stays green. Fix: re-wrap these three comments at 100. |
| STD-10 | Info | **Fixed** | `page.tsx:20`: `ReadonlySet<(typeof APP_ENVS)[number]>`; a typo now fails `tsc`. |
| STD-11 | Info | **Fixed (ruled)** | Architecture §10 tree and §11 updated in v1.0.5 (`components/dev`, `style-nonce`, `utils.ts` described). The Checkbox `style-src-attr` and Sonner bridge decisions are covered by ADR-007 and §8; consolidated section C keeps them with NUT-15 / NUT-17. |
| STD-12 | Info | **Accepted-deferred** | Consolidated §C: `data-.*` exemption kept as intended. No change in the diff. |
| STD-13 | Info (praise) | n/a | Still true in the delta: Conventional Commits with `[NUT-14]` on all 7 fix commits, exact pins, JSDoc on new functions (`GallerySection`, `Tooltip`, `GalleryTextField`), local edits to generated files marked in comments and in the PR. |

## Consolidated items in my scope
| Item | Result |
|------|--------|
| A3 (`cn` configured, `@/lib/utils`) | **Done.** `createCn({ extend: { classGroups: { "font-size": [{ text: ["h1","h2","body","small"] }], shadow: [{ shadow: ["elevated"] }] } } })` with the required comment; 4 new unit cases. |
| A4 (`no-restricted-imports`, probe) | **Done.** `eslint.config.mjs:46-60` (named constants with messages) and `:152-168`: one general override plus one per allowed file. The comment explains why (flat config replaces rather than merges, so each allowed file still restricts the other package). No other `no-restricted-imports` rule exists in the config, so nothing is overridden. `tests/lint/vendor-imports.test.ts` proves 5 sonner locations rejected, `ui/sonner.tsx` allowed, `utils.ts` and `ui/sonner.tsx` still restricted for the other package, and the alias import allowed. `npm run lint` passes with the rule live, so no stray direct import remains. The `zod` half stays with NUT-17 as ruled. |
| A5 (PR lists `baseColor`) | **Done** (deviation 13). |
| B6 (spacing decision) | **Done**: PR decision 14 and the comment above `--s1…--s8` in `globals.css`. |
| B7, B8, B9, B10, B11 | **Done** (see STD-02, STD-03, STD-04, STD-05, STD-06). |
| B12 (re-wrap at 100) | **Partly done** (STD-09). |

## Other standards checks on the delta (no finding)
- Security hygiene: no secrets, no new dependency, no string-built queries. `queueMicrotask` failsafe in `style-nonce/bridge.ts` is explained by a why-comment; detailed review is reviewer-security's (SEC-01 b).
- Error handling and logging: nothing swallowed; the bridge restore is guarded (`restoreCreateElement === restore`) and commented.
- Naming and layering: `components/dev` imports only `ui`, `common` and `lib` (also enforced by `scans-ac8-ac9.test.ts`); no business logic in UI.
- Comments in `globals.css` toast block explain why (Sonner's specificity, unlayered rules), tokens only, no hex.
- Dead code: none; the unused `onValid` helper was inlined; no commented-out code.
- Tests (conventions): files named by AC, shared oracle in a helper, negative fixtures as strings, "not vacuous" guards. Test names are descriptive; no real data.

## Issues for other roles
- developer: STD-09 (3 comments), STD-14, STD-15, STD-16 first line; all Minor/Info, can ride along with the next push or be accepted by master.
- qa-engineer / orchestrator: duplicate lint-rule suites and over-long QA e2e files (STD-16); the QA test-case file still names the removed `tests/design/tokens.test.ts` (PR note already flags it).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-14/standards.md`
- Jira / GitHub updates: Jira comment on NUT-14 (round 2 standards verdict); nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator — verdict APPROVE WITH COMMENTS (0 Blocker, 0 Critical, 0 Major, 3 Minor, 3 Info open); developer may fix STD-09, STD-14, STD-15 cheaply, otherwise master can accept them at the story gate
