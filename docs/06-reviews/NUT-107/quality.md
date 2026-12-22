# Review Report — NUT-107 (STORY-02.12) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136) |
| Commit reviewed | `13daf60` (merge of master `79e1209`, which includes NUT-97 and NUT-115) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change does what the story asks. The shared `AuthTextField` and `PasswordField` set `aria-required="true"` from a `required` prop that defaults to true. Neither uses native `required`, and the show/hide button carries neither attribute. Register and Log in show one plain `<p>` line, "All fields are required.", taken from `en.json`, after the error summary and before the first field.

**C60 (G8 blocker) is met in code.** Both waiver sets and both R-1 `test.fail` calls are deleted. The QLT-18 fix (`c7611d4`) is the first commit in the branch.

The NUT-97 merge in `password-field.tsx` is correct: a locked input stays natively `disabled` and keeps `aria-required`.

No finding blocks the merge. Two Minors are cheap to fix:
- `README.md` still says the waiver exists and permits it (QLT-01).
- The pin scan misses a waiver written with `test.skip` (QLT-02).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff read | `git diff origin/master...13daf60` (18 files) | src, e2e, tests read in full, with the merged `password-field.tsx`, `login-form.tsx`, `register-form.tsx`, `auth-text-field.tsx` and `e2e/support/forms.ts` |
| Targeted unit tests | `npx vitest run src/components/auth/required-field.test.tsx tests/e2e-harness/routes.test.ts --maxWorkers=1` (wt-s2-dev2 at 13daf60) | **2 files, 29 passed, 0 failed** (4.95 s) |
| C60 scan (code) | `git grep -E "R1_\w*GAP\|KNOWN GAP" 13daf60` | Matches only in `README.md:181,195` (stale, QLT-01) and in governance and review docs (history). **None in `e2e/`, `tests/` or `src/`** |
| C60 scan (markers) | `git grep -E "test\.(fail\|fixme)" 13daf60 -- e2e tests src` | No R-1 marker. Remaining `test.fail` calls are the ruled defect markers DEF-016 (`nut-13-qa-gate.spec.ts:183`), DEF-005 (`nut-14-qa-toast.spec.ts:339`), DEF-012 (`nut-15-qa-no-sideways-scroll.spec.ts:80`) and DEF-011 (`nut-15-qa-routes.spec.ts:172`), none in the scanned R-1 files |
| Pin test catches a return | Applied the pin regex to `origin/master` versions of the three scanned files (read-only, `git show` piped to node) | `e2e/routes.ts` and `e2e/required-fields.spec.ts` **match**, so the pin test would fail if the master waiver came back |
| Pin test bypass probe | Same regex on `test.skip(route.path === "/login", …)` and on a renamed set | **No match** (QLT-02) |
| Commit order (AC-7) | `git log origin/master..13daf60 --no-merges` | `c7611d4` QLT-18 (04:27) comes before `f484ff9` aria-required, `ef11828` line and `9965f32` waiver removal (04:35) |
| CI on head | PR #136 check runs, run 50799444979 | quality, security, e2e chromium 1/2 and 2/2: **success** |
| Issue #88 | GitHub comment 2026-12-21 10:07 | QLT-18 resolved and QLT-19 deferred with a reason: done |
| Coverage | not run (brief: at most two targeted Vitest files) | Every new branch (`required` true, false or omitted; locked; button) has a unit case |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `README.md:181`, `README.md:195` (not in the diff) | C60 / D-035; DoD "docs updated where behaviour changed"; coding standards §8 | The README "Rules for every form" item 1 still says that Register and Log in do not meet R-1. It says the two paths are listed in `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS`, that their test is `test.fail`, and that "a unit test pins both sets to those two paths". Line 195 still allows a test marker "except the one named gap `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS`". After this PR none of that is true, and the pin test now forbids exactly that waiver. | The contributor doc now contradicts the code on a G8 condition. A later developer could cite line 195 to justify adding a waiver back. A G8 reviewer who reads the README would see the sets as still in force. | Rewrite item 1 as in the spec header: "Register and Log in meet R-1 since NUT-107 / NUT-108 (C60). The spec has no expected-failure marker, and none may be added without a master ruling (D-035); `tests/e2e-harness/routes.test.ts` pins that." In line 195, drop the "except the one named gap …" clause. Fix it in this PR; it is a two-line edit. |
| QLT-02 | Minor | `tests/e2e-harness/routes.test.ts:88-92` | AC-6 ("the pin test fails if a path is added back"); D-035 (a skip "goes silent") | The scan forbids `R1_*GAP`, `test.fail(`, `test.fixme(` and "KNOWN GAP" in three files. It does not catch the form D-035 rejected outright: a `test.skip` keyed on the path, e.g. `test.skip(route.path === "/login", …)`. It also misses a renamed set (`const GAPS = new Set([...])` with `test.skip(GAPS.has(…))`) and a path filter inside a helper (`if (route.path === "/login") return []` in `forms.ts`). `required-fields.spec.ts` already has one legitimate `test.skip(route.allFieldsRequired !== true, …)`, so a second skip would not stand out in review. | R-1 could be silenced on Register or Log in without the pin going red. A skip is reported as skipped, not failed, so CI stays green. Probability is low because the obvious route (bringing back the old sets) is caught. | Pin the skip shape too, for example: `const skips = readText("e2e/required-fields.spec.ts").match(/test\.skip\s*\(/g) ?? []; expect(skips).toHaveLength(1);` together with `expect(spec).toContain('test.skip(route.allFieldsRequired !== true')`. Also forbid `route.path` in `e2e/support/forms.ts` (the helpers must work only from the row's labels). QA AC6-04 (JSON report, `expectedStatus: "passed"` and status not `skipped` for the R-1 tests on `/register` and `/login`) gives the run-time side. |
| QLT-03 | Info | `e2e/nut-107-required-fields.spec.ts:25` | NFR-10 (one source for strings); maintainability | `childOrder` compares with the literal `"All fields are required."` instead of the `LINE` constant read from `en.json` 14 lines above, because the callback runs in the browser. | If the copy changes, the test fails loudly (`"line"` is never found). This is a duplicate, not a silent gap. | Pass the text in: `page.locator("form[novalidate]").evaluate((form, line) => …, LINE)`. |
| QLT-04 | Info | `e2e/support/forms.ts:61`, `:65-67` | architecture 9.2 tactic 2 (rendering checks on all engines) | The QLT-18 rule reads `getPropertyValue("clip") !== "auto"` and treats any ancestor `clip-path` as clipping. PR CI runs Chromium only. If WebKit or Firefox report the computed `clip` of an unpositioned element as anything other than `"auto"`, every real page fails "is clipped" on the push matrix. Any ancestor `clip-path`, even one that does not cover the line, also fails, but that errs toward a false failure, not a false pass. | Possible red master push run on WebKit or Firefox after merge. This is not verified either way. | QA: run `required-fields.spec.ts` on WebKit and Firefox before merge (QA owns the other engines under D-022 (1)). No code change unless one fails. |
| QLT-05 | Info | `src/components/auth/login-form.test.tsx:121`, `register-form.test.tsx:160`; `all-fields-required.tsx:8` | AC-3 ("in normal text colour") | No test checks that the line uses the normal text colour. It does today, because `text-body` sets only the size and the colour is inherited from the card. A later `text-muted-foreground` on the line would pass every check. axe catches it only if contrast drops below 4.5:1. | Small chance of a quiet regression from the AC-3 wording. | Optional. In the unit test, assert that the paragraph class has no `text-muted` or `text-*-foreground` token. Or, in the e2e spec, compare the line's computed `color` with that of the first label. |
| QLT-06 | Info | `e2e/routes.ts:76`, `:84`; `e2e/support/forms.ts:88` | #88 QLT-19 | The QLT-19 deferral is sound. Only two registry rows have `requiredFields` (Register and Log in). Both are client `onSubmit` forms with no `input[type=hidden]` before the first field, so the first-field query cannot match a hidden input today. The trigger in #88 ("when a server-action form joins the registry") is the right one. | none | none |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-02
**Current** (`tests/e2e-harness/routes.test.ts:88-92`)
```ts
const WAIVER = /\bR1_\w*GAP|test\.(fail|fixme)\s*\(|KNOWN GAP/;
for (const file of ["e2e/routes.ts", "e2e/required-fields.spec.ts", "e2e/support/forms.ts"]) {
  expect(readText(file), file).not.toMatch(WAIVER);
}
```
**Suggested** (added next to it)
```ts
it("keeps the one ruled skip in the R-1 spec and no path filter in the helpers", () => {
  const spec = readText("e2e/required-fields.spec.ts");
  expect(spec.match(/test\.skip\s*\(/g) ?? []).toHaveLength(1);
  expect(spec).toContain("test.skip(route.allFieldsRequired !== true");
  expect(readText("e2e/support/forms.ts")).not.toMatch(/route\.path/);
});
```
</details>

## Reviewer-specific tables

### AC conformance
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 `aria-required="true"` from `required` (default true), absent when false, never native `required` | `auth-text-field.tsx:33,49,74`; `password-field.tsx:38-39,109,140` | `required-field.test.tsx` (text, email and date; true or omitted; false gives no attribute, not `"false"`; no native `required` for any value); `login-form.test.tsx` (2 inputs) and `register-form.test.tsx` (4 inputs, exact count); `e2e/required-fields.spec.ts` registry row test, now unwaived | **Met** |
| AC-2 show/hide button has no `aria-required` | `password-field.tsx:140` (only on `Input`); `PasswordToggle` unchanged | `required-field.test.tsx` (button for every prop value; exactly one `aria-required` per field; also while locked) | **Met** |
| AC-3 one plain line above the first field, after the summary, normal colour, not live, not focusable, no asterisk, string in `en.json` | `all-fields-required.tsx`; `login-form.tsx:42`; `register-form.tsx:38`; `en.json` `Auth.allFieldsRequired`; `login/page.tsx`, `register/page.tsx`; `*-labels.ts` | Form unit tests (once, `<p>`, before first field, nothing interactive between `<form>` and it, no role, `aria-*` or `tabIndex`, no visible `*`); `e2e/nut-107-required-fields.spec.ts` (summary, then line, then field after a failed submit; one line; not inside the alert; `tabIndex` -1; no role; no `aria-live` ancestor); registry line test | **Met.** Colour is not asserted (QLT-05) |
| AC-4 rule for later forms (no code) | Shared `required` prop and `AllFieldsRequired` component; ux-spec 4.5 R-1 | not applicable (no code) | **Met as written.** The mixed-form negative check (QA OQ-3) is outside this AC |
| AC-5 4.4 messages, tab order and focus unchanged; axe 0 serious or critical | No change to messages, focus or summary code; the line is a non-focusable `<p>` | Existing form unit tests and e2e specs green in CI 50799444979 (Chromium). ux-expert ruling 15281: axe 4.14.1 clean for `aria-required` on date and password. Light, dark and other engines are QA's | **Met (Chromium)**. QA confirms WebKit, Firefox and dark |
| AC-6 (C60) waiver gone, R-1 tests ordinary, pin fails on return | `e2e/routes.ts` (sets **deleted**, which is stronger than "empty": `test.fail(false, …)` would be a silent no-op); `e2e/required-fields.spec.ts` (both calls and the import deleted) | `routes.test.ts` "no R-1 waiver" (scan, regex self-check, Register and Log in stay all-required rows). Verified that the scan matches master's waived files | **Met.** A residual bypass through `test.skip` is QLT-02 |
| AC-7 (QLT-18) `sr-only` line rejected, committed first | `e2e/support/forms.ts:52-80` (box of 1 px or less; `clip` or `clip-path` on the line or an ancestor; clipping ancestor) | `required-fields.spec.ts`: 10 negative fixtures (canonical `sr-only`, clip-path variant, 1x1, 200x1, 1x20, clip, clip-path, clipping ancestor, scale(0), font-size 0) and 2 positive controls (normal, narrow wrap). `c7611d4` is first in the branch | **Met.** Off-screen, `opacity:0` and transparent text are not caught (QA gaps G1-G5, outside AC-7) |

### Specific checks requested
- **C60: met in code at `13daf60` (master plus PR).**
  - `R1_ARIA_GAP_PATHS`, `R1_LINE_GAP_PATHS` and both R-1 `test.fail` calls are absent from `e2e/`, `tests/` and `src/`.
  - The pin test fails if the master-era waiver comes back (verified against `origin/master`'s files).
  - Two loose ends: the stale README (QLT-01) and the skip bypass (QLT-02). Neither re-opens the waiver.
- **NUT-97 merge (`password-field.tsx`):**
  - Both prop sets are kept. `disabled={locked}` and `aria-required` are on the same `Input` (lines 139-140) and nothing else changed.
  - Locked state: `required-field.test.tsx` "keeps aria-required on the natively disabled input while the log-in is locked" checks `disabled` together with `aria-required="true"` on the input and checks that the button has neither.
  - `useVisibility`, `PasswordToggle` and `describedByOf` are unchanged from NUT-97.
  - Login order is summary (with `lockId`), then line, then fields (`login-form.tsx:32-60`).
- **AC-7 / #88:** QLT-18 is fixed first with fixtures. #88 is updated. The QLT-19 deferral is justified (QLT-06).

### Good practice noted
- The sets are deleted rather than emptied, and the pin carries a regex self-check.
- `required={false}` leaves the attribute off instead of rendering `aria-required="false"`.
- One shared `Auth.allFieldsRequired` key is passed through the existing labels contract (PRF-07, no client i18n).
- The NUT-115 overlap rule is respected: the 107 tests assert no sizes.

## Issues for other roles
- **developer:** QLT-01 (README) and QLT-02 (pin scan); both are small.
- **qa-engineer:** run `required-fields.spec.ts` and `nut-107-required-fields.spec.ts` on WebKit and Firefox (QLT-04). Run axe in dark on `/register` and `/login` (AC-5). Use the AC6-04 JSON-report check for `expectedStatus` and skipped status (QLT-02). Run the C84 combined check with NUT-115.
- **qa-engineer / docs owners:** `docs/07-qa/test-plan.md:155` still describes `test.fail(R1_GAP_OPEN, …)` as current. Mark it closed when C60 closes.
- **master / orchestrator:** C60 can be closed when PR #136 merges (code evidence above); the README fix (QLT-01) should land with it.
