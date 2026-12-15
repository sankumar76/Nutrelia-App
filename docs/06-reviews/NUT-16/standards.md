# Review Report — NUT-16 (STORY-01.06) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `c58c952...feat/NUT-16-four-width-a11y` (PR #71) |
| Commit reviewed | `574836f` |
| Date | 2026-12-13 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
A clean, well-documented e2e harness: strict types with no `any`, no `!`, no `eslint-disable`, no new dependency, no
secrets, conforming commits, and a README section that matches the code. Lint, Prettier and `tsc` are green. One Major
finding: the new unit test pins the current registry contents, so it fails the moment the planned Register, Log in and More
rows are added, which contradicts the README and AC-6 claim that "adding a row is the only change a new screen needs"
(STD-01). The rest are Minor or Info and cheap to fix in the same pass. The absence of the `/register`, `/login` and `/more`
rows is the planned delta and is not a finding.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 5 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) in the worktree | pass, "All matched files use Prettier code style" |
| Type-check | `npx tsc --noEmit` | pass, exit 0 (tsconfig includes `**/*.ts`, so `e2e/` and `tests/` are covered) |
| Dead code / debug scan | grep for `eslint-disable`, `TODO`, `FIXME`, `console.` in all 15 changed files | none found |
| Size | `wc -l` | every new spec at most 130 lines, every helper at most 126 lines (under the 400-line file limit, §1) |
| Not run (per brief) | `npm run build`, `npm run test:e2e` | not run; the Dev Record carries the evidence |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `tests/e2e-harness/routes.test.ts:14-20` | Coding Standards §6 (isolated, deterministic tests), §1 (no wrong abstraction); AC-6; README "Adding a screen to the matrix" | The test "holds the Sprint 1 screens that exist" asserts `ROUTES.filter(path !== "/diary/2026-11-18").every(status === 404)`. It encodes today's registry, not a rule. Any new row for a normal page (Register, Log in, More, every later screen) has no `status` or 200, so `npm test` goes red. | The documented follow-up ("each PR adds its rows to `e2e/routes.ts`, nothing else") will fail the `quality` job on NUT-17/18/19 and on every later UI story. That breaks the contract AC-6 and the README promise, and it teaches people to edit the test to add a screen. | Remove lines 18-19, keep only the `arrayContaining` check (or drop the whole test, since `registryProblems` already guards the shape). If the 404 expectation matters, assert it on the named rows: `ROUTES.filter(r => r.name.startsWith("Not found")).every(r => r.status === 404)`. Cross-ref reviewer-quality. |
| STD-02 | Minor | `e2e/support/keyboard.ts:50-108`; `e2e/keyboard.spec.ts:29-72` | §1 (functions at most 40 lines, justify exceptions inline) | `armFocusRecorder` is about 58 lines (one in-page callback holding `labelOf`, `visible`, candidate filtering, `ringOf`, the listener and the plan). The first keyboard test callback is about 44 lines. Neither carries an inline justification. | Hard to read and to change; the in-page code is not unit-testable in pieces. | Split into named in-page helpers (`labelOf`, `ringOf`, `listTabbable`) passed as string-free functions, or add a one-line justification comment ("runs in the page, must be one self-contained function"). Move the Shift+Tab walk of the keyboard test into a small helper in `support/keyboard.ts`. |
| STD-03 | Minor | `e2e/support/motion.ts:28,46`; `e2e/support/keyboard.ts:80`; `e2e/support/registry.ts:31`; `e2e/reduced-motion.spec.ts:76,83,84,92` | §1 (no magic numbers or strings) | Unnamed literals: `slice(0, 2)` class names, `slice(0, 20)` offenders cap, `>= 2` (focus-ring outline width in px), default viewport `{ width: 1280, height: 900 }`, and the window key `"__nutTransitions"` repeated four times (the sibling `RECORDER_KEY` in `keyboard.ts:31` is already a constant). | A typo in one of the four key strings silently reads `NaN`/0 and the "no transition started" assertion still passes. | Add `MAX_CLASSES_IN_NAME`, `MAX_OFFENDERS_LISTED`, `MIN_FOCUS_RING_PX` (the WCAG 2.2 2 px ring), `DEFAULT_VIEWPORT`, and `const TRANSITION_COUNTER_KEY = "__nutTransitions"`. |
| STD-04 | Minor | `e2e/support/axe.ts:3` | §5 (dependencies: no new library without approval; use declared ones) | `import type { AxeResults, Result } from "axe-core"`. `axe-core` is not in `package.json`; it arrives only as a transitive dependency of `@axe-core/playwright`. | Relies on an undeclared package; an upgrade that changes the transitive tree breaks type-check, and the import cannot be reviewed against the approved dependency list. | Derive the types from the declared package instead of adding a dependency: `type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>; type Result = AxeResults["violations"][number];`. |
| STD-05 | Minor | `e2e/keyboard.spec.ts:18`; `e2e/reduced-motion.spec.ts:16`; `e2e/support/viewports.ts:26` | §1 (DRY, rule of three) | The same two widths `[phone360, site1440]` are spelled three times: `AXE_WIDTHS` (documented as "the widths axe scans at"), `KEYBOARD_WIDTHS` and an inline array in the reduced-motion spec. | The NFR-05 pair can drift between specs; a reader cannot tell if the difference is deliberate. | Export one `SCAN_WIDTHS` (two widths, NFR-05) from `viewports.ts` and use it in all three; keep `AXE_WIDTHS` only if it is meant to differ. |
| STD-06 | Minor | `e2e/support/shell.ts:8,10` | §1 (DRY); Dev Context ("have both specs import them") | Compatibility aliases leave two import paths for one value: `export { WIDTHS } from "./viewports"` and `export const DIARY = DIARY_PATH`. The NUT-15 specs still import `WIDTHS` and `DIARY` from `./support/shell`, the new specs from `viewports` and `routes`. | Two names for one constant; a future edit to one path is easy to miss. | Either point the five NUT-15 spec imports at `viewports` / `routes` (no assertion changes) and drop the aliases, or keep the aliases and add a "kept so NUT-15 imports still resolve" comment. |
| STD-07 | Info | `e2e/support/overflow.ts:40` | §6 (deterministic tests) | A fixed `page.waitForTimeout(100)` between two reads. The doc comment explains why and the two-read worst-case design is sound, so this is not a defect. | A sleep-based settle is the usual source of flakes under CI load. | Optional: poll until two consecutive reads match, with a cap. Cross-ref reviewer-quality. |
| STD-08 | Info | `e2e/routes.ts:40,47`; `e2e/support/keyboard.ts:7`; `e2e/reduced-motion.spec.ts:90` | §10 Frontend (strings in one resource file, NFR-10, scoped to `src/`) | The copy "Back to Diary", "Skip to main content" and "Collapse menu" is duplicated in tests. The lint rule covers `src/` only, so this is allowed. | If the copy changes in `src/messages/en.json`, these specs fail loudly (acceptable), but they do not follow the change. | Optional: read the strings from `src/messages/en.json` in the helpers. |
| STD-09 | Info (praise) | whole diff | §8, §9, §10 | Every exported helper and type has a doc comment that says why. No `any`, `!`, `as` casts or `enum`; `readonly` throughout; named exports only. Conventional Commits with `[NUT-16]` and branch `feat/NUT-16-four-width-a11y`; two focused commits; no generated files. README section is accurate (CI browser matrix, helper list and the `registry` / `overflow` / `axe` / `theme` / `keyboard` / `motion` / `viewports` files all match the code). | n/a | Keep. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`tests/e2e-harness/routes.test.ts:14-20`)
```ts
it("holds the Sprint 1 screens that exist: ...", () => {
  expect(ROUTES.map((route) => route.path)).toEqual(
    expect.arrayContaining(["/diary/2026-11-18", "/diary/not-a-date", "/qa-missing"]),
  );
  const notFound = ROUTES.filter((route) => route.path !== "/diary/2026-11-18");
  expect(notFound.every((route) => route.status === 404)).toBe(true);   // fails when /register is added
});
```
**Suggested**
```ts
it("keeps the Diary and both not-found pages, each not-found row expecting 404", () => {
  expect(ROUTES.map((route) => route.path)).toEqual(
    expect.arrayContaining(["/diary/2026-11-18", "/diary/not-a-date", "/qa-missing"]),
  );
  const notFound = ROUTES.filter((route) => route.path === "/diary/not-a-date" || route.path === "/qa-missing");
  expect(notFound.every((route) => route.status === 404)).toBe(true);
});
```

### STD-04
**Suggested** (`e2e/support/axe.ts`)
```ts
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>;
type Result = AxeResults["violations"][number];
```
</details>

## Previous Findings (re-review only)
Not applicable (round 1).

## Cross-references
- STD-01 and STD-07 touch test design: reviewer-quality owns correctness and adequacy.
- No security-hygiene issues found (no secrets, no string-built queries or commands, no new dependency); in-depth review is reviewer-security's.
- Known and not raised: the registry rows for `/register`, `/login` and `/more` are a planned delta after NUT-17/18 merge.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-16/standards.md`
- Jira / GitHub updates: Jira comment on NUT-16 (hand-off); nothing posted to GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none
- Recommended next agent: developer — fix STD-01 (Major) and, in the same pass, the five Minor items; then re-run reviewer-standards on the new diff only
