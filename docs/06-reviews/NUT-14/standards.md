# Review Report — NUT-14 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-14-design-tokens-components` (PR #32, STORY-01.04 DS-01) |
| Commit reviewed | 2d8960d |
| Date | 2026-12-05 |
| **Verdict** | **REQUEST CHANGES** (one Major, resolvable without code if the architect approves; see STD-01) |

## Summary
Clean, well-documented change that follows D-012a and UX §7: one set of tokens in `globals.css`, no hex in components, solid buttons, one glass utility, one radius, deviations disclosed in the PR and in #33/#34. Lint, Prettier and the type check are clean. The one gate item is a new runtime dependency (`cn`) that architecture §11 does not list and that has not yet been approved (coding standards §5). The rest is cheap Minor clean-up.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 8 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| ESLint (all 40 changed `.ts/.tsx/.mjs` files) | `npx eslint <changed files>` | exit 0, no output |
| Prettier (all changed files except the lockfile) | `npx prettier --check <changed files>` | all files formatted |
| Type check | `npx tsc --noEmit` | exit 0 |
| Debug/TODO/`any`/`@ts-ignore`/`eslint-disable` scan of the diff | `grep` | none (only 3 explained `@ts-expect-error` and 1 explained `as unknown as` in tests) |
| Not run (per brief) | build, `npm test`, `npm run test:e2e`, `npm audit`, Semgrep, Gitleaks | left to QA / orchestrator |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | **Major** | `package.json:36` (`"cn": "0.5.2"`), `package-lock.json` | Coding Standards §5 (no new library without architect approval); Architecture §11 "UI helpers" row | Architecture §11 approves `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`. The PR installs the `cn` package (shadcn-ui/cn, MIT, 0.5.2) instead of `clsx` + `tailwind-merge`. The PR itself says it "needs architect sign-off" (#33 item 3), so it is still unapproved. | A generically named package that replaces two vetted ones sits in every component (11 `ui/` files import it) without the licence and vulnerability check §5 requires. Supply-chain angle: see `reviewer-security`. | Pick one: (a) solution-architect approves `cn` in #33 and updates architecture §11 (docs only, no code change), master accepts the Major; or (b) install `clsx` + `tailwind-merge` and re-point the `cn` imports. Option (a) is cheapest. |
| STD-02 | Minor | `src/app/dev/components/page.tsx:24-259`; `src/components/dev/gallery-form.tsx:82-128` | §1 (functions ≤ 40 lines, justify exceptions inline); §1 DRY / rule of three | `ComponentGalleryPage` is 236 lines and `GalleryForm` 47 lines, with no inline justification. The `<Card><CardHeader><CardTitle><h2>…` block is repeated 9 times. | Hard to read and review; exceeds the threshold silently. | Extract `GallerySection({ title, children })` (removes about 50 lines and the repetition) and move the four "labels" objects into small helpers, or add a one-line comment above each function saying why the size is accepted (static markup, no logic). |
| STD-03 | Minor | `tests/design/tokens.test.ts` (434 lines) | §1 (files ≤ 400 lines) | File is 34 lines over the limit, no justification. It already has three `describe` blocks for AC-1, AC-5 and AC-6. | Threshold exceeded; the file will keep growing as tokens are added. | Split into `tokens-ac1.test.ts`, `contrast-ac5.test.ts`, `no-hex-ac6.test.ts`, sharing the `EXPECTED` table through a helper module. |
| STD-04 | Minor | `src/components/dev/gallery-form.tsx:47` | §10 Frontend ("one per file"); Architecture §10 ("one component per file") | `TextField` and `GalleryForm` are two components in one file. | Breaks the stated convention; `TextField` looks reusable and will be copied. | Move `TextField` to `src/components/dev/gallery-text-field.tsx`, or inline it as a render function. |
| STD-05 | Minor | `src/components/ui/sonner.tsx:36` (`duration={5000}`) | §1 (no magic numbers) | The 5 s toast time is a bare literal; only the comment at line 19 explains it. | The value (UX §7, A-07 Undo window) will be needed again by the Undo toast story. | `const TOAST_DURATION_MS = 5000;` with the UX reference, exported if other code needs it. |
| STD-06 | Minor | `src/components/ui/checkbox.tsx:16` (`rounded-[4px]`), `src/components/ui/tooltip.tsx:46` (`rounded-[2px]`) | §10 Frontend look and feel / D-012a (5) "one radius"; ADR-005 (local edits are listed in the PR) | Two arbitrary radii survive from the CLI output and are not in the PR's "local edits" list. UX §7 names the 12 px radius for cards, buttons, inputs and sheets, so these may be intended exceptions, but nothing records that. | Silent drift from "one radius"; the next reviewer cannot tell an accepted exception from a miss. | Either record both as accepted exceptions in the PR and in a comment on each line (small control and arrow), or map them to a token. |
| STD-07 | Minor | `components.json:9` (`"baseColor": "neutral"`) | ADR-005 Decision (`tailwind.baseColor: "slate"`); §8 (document deviations) | ADR-005 fixes `baseColor` to `slate`. The file says `neutral`, and the PR's deviation list (items 1-12) does not mention it. | Undisclosed deviation from an ADR; later `shadcn add` runs may generate different defaults. | Set `slate`, or list the change in the PR and #33 so the architect can amend ADR-005. |
| STD-08 | Minor | `src/lib/utils.ts:1`, `src/lib/utils.test.ts` | §1 dead code; §8 (comments explain why) | `cn` is re-exported here, but all 11 `ui/` files import `from "cn"` directly; nothing in `src/` imports `@/lib/utils` (only the test does). The file has no comment saying it exists for the `components.json` `utils` alias. | Two import paths for one helper, and a unit test that mainly exercises a third-party library. | Add a comment stating why the file exists, and point new code at one path (preferably `@/lib/utils`, which keeps the vendor name out of components). |
| STD-09 | Minor | `src/app/layout.tsx:14` (131 chars); `src/components/ui/checkbox.tsx:9`; `tests/design/contrast.ts:52,67`; `tests/design/css-tokens.ts:75`; `tests/design/tokens.test.ts:262` (101-103 chars) | §11 (Prettier, `printWidth` 100) | Prettier does not wrap comments, so these slip through the check. | Inconsistent line width; the layout.tsx comment is the worst. | Re-wrap the comments at 100 characters. |
| STD-10 | Info | `src/app/dev/components/page.tsx:18` | §1 (no magic strings), §10 TypeScript (literal unions) | `GALLERY_ENVS: readonly string[]` repeats the values of `APP_ENVS` (`src/server/config/env-schema.ts:7`) as plain strings; a typo such as `"preveiw"` still compiles. The explicit allow-list itself is the right deny-by-default choice. | Low. | `const GALLERY_ENVS: ReadonlyArray<(typeof APP_ENVS)[number]> = ["local", "ci", "preview"];` |
| STD-11 | Info | `docs/04-architecture/architecture.md` §10, §11 (not in diff); `src/components/dev/`, `src/components/common/style-nonce/` | §8 (docs updated when behaviour changes); Architecture §10 | Architecture §10 does not list a `components/dev` folder or non-component DOM code under `components/common`, and §11 still names `clsx`/`tailwind-merge`. Update is already requested in #33. The Checkbox `style-src-attr` violation and the Sonner `document.createElement` bridge are CSP and design decisions: cross-reference `reviewer-security` and `reviewer-quality`; architecture §8 requires an accepted ADR before a Checkbox ships on a production page. | None for this PR. | Track in #33; no change to this diff. |
| STD-12 | Info | `eslint.config.mjs:171` (`"data-.*"`) | §10 Frontend (NFR-10 all strings in one file) | `data-.*` replaces the single `data-testid` exclusion and exempts every `data-*` attribute from the no-literal-string rule, including any future one that holds visible text. | Small weakening of the NFR-10 guard. | Keep as is if intended; otherwise list the known names (`data-slot`, `data-testid`, `data-variant`). |
| STD-13 | Info (good practice) | whole diff | §9, §10, §11 | Conventional Commits with `[NUT-14]` on all 9 commits; branch and PR title follow the naming rules; exact dependency pins; tokens and expected values kept as an independent oracle in tests; JSDoc on every non-generated public function; strings in `en.json` and passed as props (PRF-07); named exports only; each local edit to generated `ui/` files is marked in a comment and in the PR. | — | Keep. |

## Previous Findings (re-review only)
n/a (round 1)

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-14/standards.md`
- Jira / GitHub updates: Jira comment on NUT-14 (see below); nothing posted to GitHub (PR_REVIEW_STYLE = summary)
- Open questions: STD-01 needs solution-architect decision (#33 item 3)
- Risks raised: none new
- Recommended next agent: solution-architect (decide STD-01 / #33), then developer for STD-02 to STD-09
