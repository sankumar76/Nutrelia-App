# Review Report — NUT-113 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-113-webkit-date-focus-ring` (PR #92) |
| Commit reviewed | 7f729c75c5766d7bfac7910f8f8c2a78b9daecf5 |
| Date | 2026-12-15 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
Small, focused fix-forward for DEF-026 under D-036. The D-036 F1 conditions hold: the base `:focus-visible` rule is byte-identical, the new date rule has exactly the base values, it sits in the same `@layer base`, and AC7-01b pins the two as equal. No Blocker, Critical or Major findings. Three Minor items concern how strongly the test pins F1, and naming and constants in the e2e helper and fixture. These are cheap to fix and none blocks merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 2 |

## D-036 F1 / F4 verification
| Condition | Result | Evidence |
|-----------|--------|----------|
| F1: base `:focus-visible` rule byte-identical | PASS | `diff <(git show origin/master:src/app/globals.css \| sed -n 378,383p) <(git show HEAD:src/app/globals.css \| sed -n 378,383p)` printed no difference. `git diff -U0` on `globals.css` shows 0 deleted lines, 7 added. |
| F1: date rule is exactly `3px solid var(--brand-ink)`, `outline-offset: 2px` | PASS | `src/app/globals.css:387-390`. Same four values as the base rule at `:380-383`. |
| F1: same cascade layer | PASS | Both rules sit inside `@layer base` (opens `:336`, closes `:391`). The new rule is added before the closing brace. |
| F1: AC7-01b pins date values equal to base | PASS (see STD-01 for hardening) | `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts:48-63`: `toMatchObject` on 3px / solid / `var(--brand-ink)` / 2px, then `expect(outlineOf(date)).toEqual(outlineOf(base))`, then no `box-shadow`. |
| F4: date inputs only | PASS | The selector is `input[type="date"]:focus-within`. The only `type="date"` in `src` is `src/components/auth/register-form.tsx:59`. |
| F4: no double ring | PASS | One `outline` property on the same element, so where `:focus-visible` also matches (Chromium, Firefox) the later outline replaces the earlier one and does not stack. `src/components/ui/input.tsx` has no per-component focus ring (comment at `:5`), and AC7-02 forbids `box-shadow` rings. |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format check (4 changed files) | `npx prettier --check` on the 4 changed files | pass ("All matched files use Prettier code style!") |
| Lint (3 changed TS files) | `npx eslint --no-cache` on `e2e/support/keyboard.ts`, `e2e/keyboard.spec.ts`, `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts` | exit 0 |
| Type-check | `npx tsc --noEmit` | NOT RUN. Memory WARN constraint in the brief. The PR body reports exit 0, and CI `quality` was still IN_PROGRESS when read. |
| Full `npm run lint` | not run | Scoped to the changed files for the same reason. |
| Secret / dependency scan | n/a | No dependency or config change. The CI `security` job was SUCCESS when read. |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts:55-62` | Coding Standards §6 (deterministic tests that guard the behaviour); D-036 F1 ("exactly", "same layer") | AC7-01b compares only the four outline fields from `outlineOf`. It does not compare the layer (`date.parents` vs `base.parents`), and it would not notice an extra declaration (for example `border-radius`, `background`, or `outline-color` written longhand in a way `outlineOf` ignores) added to the date rule. F1 says "exactly" and "same layer", but only the values are pinned. | Moving the rule out of `@layer base` or adding a stray declaration would pass AC7-01b. An unlayered rule beats a layered one (see the comment at `globals.css:410`), so a layer drift would change the cascade silently. | Add `expect(date.parents).toEqual(base.parents);` and `expect(declarationsOf(date.own)).toEqual(declarationsOf(base.own));` (`declarationsOf` is already exported from `./css`). |
| STD-02 | Minor | `e2e/keyboard.spec.ts:169-171` (vs `:65`) | Coding Standards §1 (no magic strings), §2 (consistency), §8 (comments explain why, accurately) | The fixture's date ring is an inline `<style>` string in the test body. The existing fixture style is the named constant `FIXTURE_FOCUS_STYLE` (`:65`). The comment says "The same second rule as src/app/globals.css", but the fixture rule differs from the product rule: it uses `#123456`, not `var(--brand-ink)`, and has no `outline-offset`. It is a stand-in, not the same rule. | A reader may take the fixture as a copy of the product rule. A future edit to one will not prompt an edit to the other. | Hoist it next to `:65`, for example `const FIXTURE_DATE_FOCUS_STYLE = '<style>input[type="date"]:focus-within { outline: 3px solid #123456; }</style>';`. Reword the comment to "Stand-in for the second ring rule in src/app/globals.css (WebKit never matches :focus-visible on a date field)." |
| STD-03 | Minor | `e2e/support/keyboard.ts:111` (also `:113`, `:131-137`) | Coding Standards §2 (names reveal intent) | `let current: Element \| null` does not say what it holds. It is the last target the recorder pushed, and it is reset by `focusout`. A reader has to read `record`, the `focusout` listener and `reconcile` to learn that. | Low. It slows down review of the one subtle part of the helper (the "focusin did not fire" check). | Rename to `lastRecorded` (or `lastRecordedTarget`). Update the `focusout` reset and the `active !== lastRecorded` test in `reconcile`. |
| STD-04 | Info | `src/app/globals.css:384-390` | Coding Standards §1 (DRY, "prefer duplication over the wrong abstraction"); D-036 | The date rule repeats the four base values instead of sharing a selector list. This is correct here. D-036 F1 requires the base rule to stay unchanged, and AC7-01 and AC7-02 locate it by the exact selector `:focus-visible`. The comment at `:384-385` states the reason (the "why") and the equality is pinned by AC7-01b. | none | None. This is good practice, noted for the record. |
| STD-05 | Info | PR #92 (commit `7f729c7`, branch, body) | Coding Standards §9; `CLAUDE.md` §7.3 | The branch `fix/NUT-113-webkit-date-focus-ring` matches `fix/<defect-id>-short-name`. The commit `fix(a11y): ... DEF-026 [NUT-113]` is Conventional Commits and carries the Jira key. The change is one logical change over 4 files, with no generated files, secrets, debug statements, commented-out code or TODOs. The PR body has the Dev Record, a quality-loop table, an honest "not run locally" list, and a follow-up (confirm on real Safari). | none | None. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```ts
expect(outlineOf(date)).toEqual(outlineOf(base));
expect(date.own).not.toMatch(/box-shadow/);
```
**Suggested**
```ts
expect(outlineOf(date)).toEqual(outlineOf(base));
expect(date.parents).toEqual(base.parents); // same cascade layer (D-036 F1)
expect(declarationsOf(date.own)).toEqual(declarationsOf(base.own)); // nothing extra
expect(date.own).not.toMatch(/box-shadow/);
```
`declarationsOf` and `parseRules` come from `./css` (`parents` lists the enclosing blocks, outermost first). The `declarationsOf` import needs adding to the file's existing `./css` import line.

### Cross-reference (not a standards finding)
`focusout` resets `current` in the capture phase for every focus move. If a segmented date control fires `focusout` between its inner fields without a matching `focusin`, `reconcile()` could record the same date input again as a new stop. The PR body reports a Linux WebKit probe with Tab presses of 1/1/3/1 inside the budget of 6, and a `multiPart` flag exists for this. Whether a duplicate stop can occur is a correctness question for reviewer-quality, and I have not verified it.
</details>

## Previous Findings (re-review only)
n/a (round 1).
