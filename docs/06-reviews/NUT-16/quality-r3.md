# Review Report — NUT-16 (STORY-01.06) — Quality, round 3

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 3 (re-review of round 2 findings, fix-pass delta only) |
| Delta | `454b2b5..f78e81b` (PR #71, `feat/NUT-16-four-width-a11y`), excluding the master-merge files from fa4ef99 (`e2e/nut-19-qa-age-gate.spec.ts`, `tests/integration/qa-nut-19-register.test.ts`, `tests/integration/age-gate-atomic.test.ts`, `.gitleaksignore`, `docs/07-qa/defects`) |
| Commit reviewed | f78e81b (fix commit ed2d212) |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker / 0 Critical / 0 Major open) |

## Summary
All three round 2 findings are fixed as asked. QLT-12 (Major) is closed. The R-1 waiver is now two explicit path sets, `/register` and `/login`. A unit test pins both sets, and a new form row is no longer waived. QLT-13 is closed: the Tab budget is now per stop, and only native multi-part inputs get extra presses. A fixture proves that a control which swallows one Tab is reported by name. QLT-14 is closed as specified: the line must be visible, inside the form and above the first field, and there are three new negative fixtures.

There is one new Minor (QLT-18). Playwright counts a 1 x 1 px `sr-only` element as visible, so an `sr-only` line would still pass the visibility check. My round 2 suggestion (`toBeVisible`) had the same hole. The check only goes live when NUT-107 removes the waiver, so the best place to fix it is NUT-107's Dev Context. It does not need a round 4.

| Severity | Count (new, open) |
|----------|-------------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit (registry + CI matrix) | `npx vitest run tests/e2e-harness` at f78e81b | **18/18 passed** (2 files); includes the new waiver-pin test |
| PR CI | GitHub check runs on head `f78e81b4` | `quality`, `security`, `e2e (chromium)`: **all success** (run 49437649410) |
| Jira keys in `test.fail` reasons | JQL `key in (NUT-107, NUT-108)` | both exist: NUT-107 = STORY-02.12 R-1 convention (To Do), NUT-108 = its `aria-required` sub-task (To Do) |
| Playwright visibility rule | Context7 `/websites/playwright_dev`, actionability | "visible when it has non-empty bounding box and does not have `visibility:hidden`"; a 1 x 1 px clipped box is non-empty (QLT-18) |
| Code reading | delta of `required-fields.spec.ts`, `support/forms.ts`, `support/keyboard.ts`, `keyboard.spec.ts`, `routes.ts`, `routes.test.ts`, README; auth forms for hidden inputs | see below |
| E2E | not run (brief: no build or e2e) | Dev-reported at f78e81b: 1,410 tests in 3 browsers, 1,392 passed, 18 skipped, 0 failed. **Not independently verified**; PR CI Chromium green |

## Round 2 findings: re-verification
| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| QLT-12 | Major | **Fixed** | `routes.ts` `R1_ARIA_GAP_PATHS` / `R1_LINE_GAP_PATHS` = `{"/register","/login"}`, with a doc comment that says "never add one". `required-fields.spec.ts` uses `test.fail(R1_*_GAP_PATHS.has(route.path), …)`, so a new form row runs both checks unwaived: a correct form passes and a non-compliant one fails. The reasons name NUT-108 / NUT-107 (STORY-02.12), C58 and G8, which meets D-024 (4). `routes.test.ts` "waives the R-1 rule only for the two forms ruled in C58" pins both sets and checks that each waived path is a form row. The split into an `aria-required` test and a line test lets NUT-108 and NUT-107 flip independently, as R2-1 asked |
| QLT-13 | Minor | **Fixed** | `keyboard.ts`: `Stop.multiPart` is recorded on `focusin` for `input[type=date|time|datetime-local|month|week]`. `pressTab` sets the budget per stop: 1 press, or 6 on a multi-part stop. Otherwise it throws `did not move focus off "<label>"`. I traced the cases. (a) The sticky-button fixture (`keyboard.spec.ts` QLT-13 test) throws on the second press in Chromium/Firefox and the first press in WebKit. (b) The trap fixture still reaches `expectNoTrapAfterLast` ("leaves it"), because the forward walk stops on the last stop without pressing again. (c) A press that records two stops overshoots and is caught by the exact `toEqual`. (d) The Shift+Tab walk into a date field lands on its last part, and the budget of 6 applies from that stop. The docstring now matches the behaviour |
| QLT-14 | Minor | **Fixed as specified** | `forms.ts` `allRequiredLineProblems`: the line appears exactly once, `isVisible()`, is not in a live region, `closest("form")` is not null, and the first field follows it (`compareDocumentPosition & FOLLOWING`). Fixtures: `<p hidden>`, line outside the form, line after the first field, a compliant form, a form with optional fields. Residual: see QLT-18 |
| QLT-15, QLT-16 | Info | Recorded, unchanged | Still fail loudly if ever triggered; no row triggers them |

## AC conformance (delta only; unchanged ACs carry over from round 2)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-4 | `keyboard.ts` per-stop `pressTab` | sticky-button fixture, date-field fixture, trap fixture, every registry row (CI green) | **Met.** The QLT-13 masking case is closed |
| AC-6 | `routes.ts` path-scoped waiver, README | `routes.test.ts` 18/18 | **Met.** A new form row is covered by adding `requiredFields`, with no spec edit and no waiver |
| UX 4.5 R-1 (C58) | `forms.ts`, `required-fields.spec.ts` | lookup test (always runs); `aria-required` test and line test, each waived only for the two paths; 5 negatives / positives | **Present.** The waiver is scoped and conditioned. Residual QLT-18 |
| AC-1, 2, 3, 5, 7, SEC-02 | not changed in the delta | round 2 evidence; PR CI green | **Met** (carried over) |

## Findings (new in round 3)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-18 | Minor | `e2e/support/forms.ts:49` (`line.isVisible()`) | UX 4.5 R-1 ("a visible paragraph") | Playwright treats any element with a non-empty bounding box as visible. A Tailwind `sr-only` line (absolute, 1 x 1 px, `clip: rect(0,0,0,0)`) has a 1 x 1 box, so it passes. `hidden` and `display:none` are caught; `sr-only` is not. My round 2 suggestion had the same gap. | Once NUT-107 removes the waiver, a line that only screen readers can perceive would pass R-1 without anyone noticing. Nothing is affected today: both form rows are waived, and new forms are unlikely to use `sr-only` for this line. | Inside the existing `evaluate`, also require a box larger than 1 px and no clipping. Add the fixture `<p class="sr-only">` using inline sr-only styles. Best done as part of NUT-107, when the check goes live (snippet below). |
| QLT-19 | Info | `e2e/support/forms.ts:59` | R-1 | The first field is found with `form.querySelector("input, select, textarea")`, which also matches `input[type=hidden]`. React 19 server-action forms (`<form action={serverAction}>`) put hidden `$ACTION_*` inputs first. Such a form would be reported as "not above the first field" even when it is correct. Today's auth forms use `onSubmit`, so this does not apply to them. | A false failure for a future server-action form, which is loud, not a false pass | Use `input:not([type=hidden]), select, textarea` |
| QLT-20 | Info | `keyboard.ts:178-195`, `routes.test.ts:90-99` | — | Good work. The per-stop budget is short, its error names the control, and the waiver-pin test also checks that each waived path is a form row, so a typo in the set cannot quietly waive nothing | — | — |

<details><summary>Code suggestion — QLT-18</summary>

```ts
// inside allRequiredLineProblems → line.evaluate(...)
const box = element.getBoundingClientRect();
const style = getComputedStyle(element);
const clipped =
  (style.clip !== "auto" && style.clip !== "") || (style.clipPath !== "none" && style.clipPath !== "");
if (box.width <= 1 || box.height <= 1 || clipped) problems.push("is not visible on screen");
```
Test that would catch it (`required-fields.spec.ts`, negative block):
```ts
test("a screen-reader-only line is reported", async ({ page }) => {
  await page.setContent(`<form><p style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">${ALL_REQUIRED_LINE}</p><label>Name<input /></label></form>`);
  expect(await allRequiredLineProblems(page, row)).toEqual(["the all-required line is not visible on screen"]);
});
```
</details>

## View for master on D-022 (`test.fail` for a story-level gap)
**Recommendation: allow it, with conditions, and record it as an application of D-022 (1) / D-024 (4), not an exception to them.**
- **It meets the intent of D-022 (1).** The rule is there to stop hiding a red result to get a merge through. Here the gap is deterministic: the auth components do not do R-1 today. It was ruled before this story (UX 4.5, C58). It is deferred to a named story with a hard limit (NUT-107 / NUT-108, G8). The marker keeps the check running and fails loudly when the fix lands. Nothing regressed: the check is new, and the product gap came before it.
- **The only literal mismatch is the word "defect".** The follow-up is a story, not a DEF. The code fails the UX spec, which makes it a product non-conformance with a condition (C58). To match the wording exactly, QA could log a Sev-4 DEF linked to NUT-107, but that adds no protection.
- **Conditions I would attach:** (1) the sets stay `{"/register","/login"}`, pinned by `routes.test.ts`, and adding a path needs a master ruling; (2) NUT-107's DoD removes the paths and updates the pin test, and QLT-18 goes into its Dev Context; (3) G8 is blocked while either set is non-empty (C58 hard limit); (4) this sets no precedent for waiving a new form.
- **Alternative rejected:** removing the R-1 check until NUT-107. That would drop the only gate that keeps Sprint 2 forms compliant from the start (UX 4.5), which was the reason for QLT-12.

## Issues for other roles
- **scrum-master:** NUT-107 / NUT-108 Dev Context should say: remove the path from `R1_LINE_GAP_PATHS` / `R1_ARIA_GAP_PATHS`, update the pin test in `tests/e2e-harness/routes.test.ts`, and fix QLT-18 (and QLT-19 if a server-action form exists by then).
- **master (story gate):** D-022 ruling above.

## Previous Findings (re-review)
| ID | Round 2 severity | Round 3 status |
|----|------------------|----------------|
| QLT-12 | Major | **Fixed** (verified by code and the 18/18 unit run) |
| QLT-13 | Minor | **Fixed** (verified by code trace and fixture) |
| QLT-14 | Minor | **Fixed as specified**; residual tracked as QLT-18 |
| QLT-15, QLT-16 | Info | Recorded, no action |
| QLT-17 | Info | Closed |
| QLT-01..11 | (round 1) | Closed in round 2 |
