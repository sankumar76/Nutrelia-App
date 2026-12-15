# Review Report — NUT-16 (STORY-01.06) — Quality, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 2 (re-review of round 1 findings + new diff only) |
| Base…branch | `4ea7415...ab170da` (PR #71, draft, `feat/NUT-16-four-width-a11y`) |
| Round 1 head | 574836f |
| Commit reviewed | ab170da |
| Date | 2026-12-14 |
| **Verdict** | **REQUEST CHANGES** (1 Major, QLT-12) |

## Summary
All round 1 findings are fixed or accepted. QLT-01 and QLT-02 (both Major) are fixed, and each fix has a test that would catch a regression. I accept QLT-05 as "fixed in part" (ruling below). The new pieces are mostly sound: the signed-out spec, the `/register`, `/login` and `/more` rows (Register includes the Date of birth stop), and `pressTab`.

One new Major: the R-1 known-gap flag `R1_GAP_OPEN` applies to every form row, not only the two forms that have the gap. While it is `true`, a new form that follows R-1 turns CI red ("expected to fail, but passed"), and a new form that ignores R-1 passes. That reverses the check for exactly the Sprint 2 forms that UX 4.5 says must follow R-1 from the start, and it breaks the AC-6 promise for form rows. The fix takes about three lines.

| Severity | Count (new, open) |
|----------|-------------------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Unit (registry + CI matrix) | `npx vitest run tests/e2e-harness` at ab170da | **17/17 passed** (2 files) |
| Playwright behaviour | Context7 `/websites/playwright_dev`, `test.fail` | "Playwright will run this test and ensure it does indeed fail. If the test does not fail, Playwright will complain": the flip is loud |
| Code reading | `e2e/support/keyboard.ts`, `forms.ts`, `guest.ts`, `registry.ts`, `routes.ts`, the 5 registry specs, `src/lib/safe-next.ts:74-78`, `src/server/auth/guards.ts:54-63`, `src/components/auth/register-form.tsx` | see findings |
| Cross-check of pinned orders | `nut-15-app-shell-pages.spec.ts:161-187`, `nut-15-qa-keyboard-a11y.spec.ts:122-145`, `nut-17-register-a11y.spec.ts:57`, `nut-18-login-a11y.spec.ts:86` | the shell and guest-page orders are pinned outside the registry (QLT-05 ruling) |
| E2E | not run (brief: no build or e2e, low memory) | Dev-reported at ab170da: the new specs pass in 3 browsers, the R-1 convention tests are the expected failures, 7 load timeouts pass at 1 worker. **Not independently verified** |

## Round 1 findings: re-verification
| ID | Sev | Status | Evidence |
|----|-----|--------|----------|
| QLT-01 | Major | **Fixed** | `tests/e2e-harness/routes.test.ts:15-24` looks up the not-found rows by path (`statusOf`). The test is green with the Register, Log in and More rows added (17/17), so a new row no longer breaks it |
| QLT-02 | Major | **Fixed** | `keyboard.ts:93-101` requires `outline-style: solid`, width of 2 px or more, and a colour that is not transparent (the regex covers `rgba(…, 0)`, `/ 0)` and `transparent`; hue 0 in `oklch(L C 0)` is not a false hit). Box-shadow no longer counts. The negative fixture `keyboard.spec.ts:72-100` covers all three probe cases from round 1 plus a 1 px outline |
| QLT-03 | Minor | **Fixed** | `keyboard.spec.ts:69-167`: ring, positive tabindex, wrong first link, unreachable widget, wrong pinned order, focus trap, plus a clean control and a date-field control |
| QLT-04 | Minor | **Fixed** | `registry.ts:41-46`: `expectPath` runs again after `waitForAppReady` and `fonts.ready` |
| QLT-05 | Minor | **Fixed in part, accepted** | Ruling below |
| QLT-06 | Minor | **Fixed** | `keyboard.ts:7-9`, `routes.ts:28-31` and the README say plainly that the label is not the full accessible name |
| QLT-07 | Minor | **Fixed** | `routes.ts:109-113` rejects 3xx and points to `finalPath`; tested at `routes.test.ts:97-103` |
| QLT-08..11 | Info | No action needed | QLT-09 now has `STARTED_COUNTER_KEY`, behaviour unchanged |

### QLT-05 ruling: acceptable
The developer's claim is correct, and the residual risk is small enough to close QLT-05.
- **Inside `<main>`:** the expected list is now written by a person (`mainTabOrder`). `routes.test.ts` ("pins the Tab order of every row") makes every row carry one. `expectKeyboardStructure` compares the DOM's `mainControls` with that list, and the walk compares the recorded stops with the DOM plan. Together these give "recorded stops in main = the pinned list", so this part no longer checks itself.
- **Before `<main>`:** the shell order is pinned elsewhere:
  - website, exact first five stops: `nut-15-app-shell-pages.spec.ts:161-187`
  - phone, exact full list: `nut-15-qa-keyboard-a11y.spec.ts:138-145`
  - guest pages, skip link then the form: `nut-17-register-a11y.spec.ts:57`, `nut-18-login-a11y.spec.ts:86`

  Every `auth: true` row renders the same shell layout, so pinning it once on the Diary covers the others. Repeating the shell list on every row would add upkeep without catching anything new.
- **What the round 1 fixes added:** (a) ARIA-role widgets that Tab cannot reach are reported, (b) a trap after the last control is reported, (c) the selector now includes `iframe`, `contenteditable`, `audio`/`video[controls]` and `summary`.
- **Residual (Info, no action):** the NUT-15 pins skip WebKit (the registry walk still checks DOM order there). A plain `div` with only a click handler cannot be seen by any DOM test, so a person has to catch it through `mainTabOrder` when writing the row.

## AC conformance (at ab170da)
| AC | Implemented in | Tested by | Result |
|----|----------------|-----------|--------|
| AC-1 | `routes.ts` (Diary, bad date, not found, Register, Log in, More), `registry.ts`, `overflow.ts`, `viewports.ts` | `viewport-matrix.spec.ts`: rows x 6 widths, with negatives | **Met.** The PO 14731 route list is complete, `/more` included |
| AC-2 | `axe.ts`, `theme.ts` | `a11y.spec.ts`: rows x {360, 1440} x {light, dark}, `test.slow()` | **Met** |
| AC-3 | `a11y.spec.ts` (setContent fixture) | inverted assertion, no `test.fail` | **Met** |
| AC-4 | `keyboard.ts`, `keyboard.spec.ts`, pinned `mainTabOrder` | Register (with Date of birth), Log in and More orders pinned; strict ring; skip link first; Shift+Tab; no trap; Enter/Esc on the skip link; negatives. The shell is pinned by the NUT-15 specs | **Met.** See QLT-13 for a narrow masking case in `pressTab` |
| AC-5 | `motion.ts`, `reduced-motion.spec.ts` | unchanged logic (constants extracted) | **Met** |
| AC-6 | `routes.ts`, README | `routes.test.ts` 17/17 green with 3 new rows | **Met for screen rows. Partial for form rows:** while `R1_GAP_OPEN` is true, a new correct form row needs a spec edit (QLT-12) |
| AC-7 | `ci.yml` matrix per browser, `playwright.config.ts` `E2E_BROWSER` filter | `ci-browsers.test.ts` | **Met.** Chromium on PRs, no `testMatch` or `grep` |
| SEC-02 (Info, rd 1) | `guest.ts`, `signed-out.spec.ts` | every `auth: true` row, plus 2 negatives | Done (see QLT-16) |
| UX 4.5 R-1 (C58) | `forms.ts`, `required-fields.spec.ts`, `routes.ts` | lookup test always runs; convention test `test.fail(R1_GAP_OPEN)`; 4 negatives | Present. QLT-12 (scope of the flag), QLT-14 (visibility of the line) |

## Findings (new in round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-12 | **Major** | `e2e/required-fields.spec.ts:20,40` | AC-6, UX 4.5 R-1 ("must not slip to Sprint 2 forms … built to this convention from the start"), D-022 (1) / D-024 (4) | `R1_GAP_OPEN` is one global flag, and `test.fail(R1_GAP_OPEN, …)` applies to **every** row in `FORM_ROWS`, not only Register and Log in, the two forms with the ruled gap. While it is `true`: (a) a new form row that follows R-1 makes its convention test "pass unexpectedly", so CI goes red, and the author must edit the spec (which also breaks Register and Log in) or drop `requiredFields`. (b) A new form row that ignores R-1 counts as an expected failure and goes green. The README promise ("a new form is covered by adding `requiredFields` to its row") holds only once the flag is `false`. The reason text also lacks the Jira key of the follow-up (NUT-107 / STORY-02.12), which D-024 (4) requires in a `test.fail` reason. | False pass of the R-1 rule, and a false failure for correct forms, on every form added before NUT-107 lands (SCR-05 onboarding and the disclaimer checkbox in Sprint 2 if NUT-107 slips past G8). This is the gate that UX 4.5 relies on to keep Sprint 2 forms compliant. | Scope the waiver to the rows that have the gap, by path. Name the follow-up in the reason. Add a unit test so the waiver cannot grow silently. See the snippet below. |
| QLT-13 | Minor | `e2e/support/keyboard.ts:156-177` (`pressTab`) | AC-4 "every control is reachable", test adequacy | The press budget is **shared across all stops** (`count * MAX_PRESSES_PER_STOP` presses in total). It is not 6 per stop, as the docstring and PR body say. Any control, not only a date field, may absorb several presses without moving focus, as long as the total fits. On a stop list of about 8 (Register at 1440), one control could swallow about 40 Tabs and still pass. **It cannot hide** a real trap (focus never leaves, so the budget runs out with too few stops and `toEqual` fails), a skipped control, a duplicate or an extra stop (all compared exactly), or focus falling off the page mid-walk (the skip link is recorded twice). **It can hide** a control that swallows Tab a few times before letting go, for example a custom combobox or a `keydown` handler that calls `preventDefault` on the first Tab. | A keyboard usability bug in a later custom widget could pass AC-4. The risk is low today: the only multi-press control is the native date field. | Count presses per stop and allow more than one press only where the stop's element is a native multi-part input (`input[type=date|time|datetime-local|month|week]`). Record `multiPart` on `Stop` in the `focusin` handler, and fail with the label when a non-multi-part stop needed more than one press. Add a negative fixture: `<button id=x>` whose `keydown` cancels the first Tab only, which the walk must report. Fix the docstring either way. |
| QLT-14 | Minor | `e2e/support/forms.ts:40-49` | UX 4.5 R-1 ("a visible paragraph inside the form … above the first field") | The all-required line is counted with `getByText(…).count()`, which also counts hidden elements. Nothing checks that the line is **visible**, **inside the form**, or **before the first field**. An `sr-only` or `hidden` line, or a line placed after the submit button, would pass once the gap closes. | Lower value of the R-1 check after NUT-107. The failure mode is quiet (a false pass). | After `found === 1`: `await expect(line).toBeVisible()` (or return a problem when it is not visible), plus one `evaluate` that checks `line.closest("form") !== null` and that the line comes before the first required input (`compareDocumentPosition & DOCUMENT_POSITION_FOLLOWING`). Add one negative fixture with `<p hidden>`. |
| QLT-15 | Info | `e2e/support/keyboard.ts:226-240` (`expectNoTrapAfterLast`) | AC-4 | The developer already noted this: the one raw Tab after the last control would wrongly report a trap if the last control were a date field. It would fail loudly, not pass wrongly. No row has a date field last today. | none now | If such a row appears, reuse `pressTab(page, 1)` and check the stop count instead of one raw press. |
| QLT-16 | Info | `e2e/support/guest.ts:18-20` | SEC-02 | The expected `Location` is built by joining strings (`/login?next=${route.path}`). The app builds it with `encodeURIComponent(…).replaceAll("%2F", "/")` (`src/lib/safe-next.ts:77`), and the two agree for every current path. A future row with `:`, `@`, a space or `%` in the path would fail loudly here, not pass wrongly. | none now (loud) | When such a row is added, encode the same way, or compare the decoded `next` parameter instead of the raw header. |
| QLT-17 | Info | `e2e/keyboard.spec.ts:146-156`, `signed-out.spec.ts`, `routes.ts:63-88` | — | Good work: the date-field fixture proves "one stop, many presses" in every engine; the signed-out spec is driven by the registry and has two negatives that name the row; the new rows pin orders that match UX 0.9 (Register includes Date of birth) and match the components (`register-form.tsx`: text, email, date, password, show button with `aria-label`). | — | — |

<details><summary>Code suggestions</summary>

### QLT-12
**Current** (`e2e/required-fields.spec.ts`)
```ts
const R1_GAP_OPEN = true;
…
test.fail(R1_GAP_OPEN, "UX 4.5 R-1 code change is a separate Sev-4 follow-up (C58)");
```
**Suggested**
```ts
/**
 * The forms with the ruled R-1 gap (UX 4.5, C58). The code change is NUT-107 (STORY-02.12), hard
 * limit G8. Remove a path when its form is fixed; the test then fails the run until you do.
 * Never add a path: a new form follows R-1 from the start.
 */
export const R1_KNOWN_GAPS: ReadonlySet<string> = new Set(["/register", "/login"]);
…
test.fail(
  R1_KNOWN_GAPS.has(route.path),
  "UX 4.5 R-1 not yet built: NUT-107 (STORY-02.12), C58, hard limit G8",
);
```
Test that would catch it (Vitest, in `tests/e2e-harness/routes.test.ts`; move the set into `e2e/routes.ts` or a plain module so Vitest can import it):
```ts
it("waives R-1 only for the two forms ruled in C58", () => {
  expect([...R1_KNOWN_GAPS].sort()).toEqual(["/login", "/register"]);
});
```

### QLT-13
**Fixture that would catch it**
```ts
await page.setContent(`${FIXTURE_FOCUS_STYLE}${SKIP_LINK}<main id="m" tabindex="-1">
  <button id="sticky">Sticky</button><button>Next</button></main>
  <script>let eaten = false; document.getElementById("sticky").addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !eaten) { eaten = true; e.preventDefault(); } });</script>`);
const plan = await armFocusRecorder(page, linksTabbable);
await expect(expectKeyboardWalk(page, plan)).rejects.toThrow(/Sticky/);
```
Today this walk passes: the extra press fits inside the shared budget.
</details>

## Issues for other roles
- **master (story gate):** under D-022 (1) a `test.fail` marker is allowed "only for a deterministic, deferred product defect that has a condition". The R-1 gap is a ruled UX deviation (C58), and its follow-up is a story (NUT-107), not a DEF. Please confirm that this fits the D-022 / D-024 (4) allowance. With QLT-12 fixed, the marker is scoped, deterministic, conditioned (C58, hard limit G8) and names NUT-107.
- **scrum-master:** the NUT-107 Dev Context should say "remove `/register` and `/login` from `R1_KNOWN_GAPS`" (or set `R1_GAP_OPEN` to `false` if QLT-12 is rejected). Today the PR body is the only place that says so.
- **qa-engineer:** the R-1 visibility and position checks (QLT-14) are good QA cases for NUT-107 even if this harness does not add them.

## Previous Findings (re-review)
| ID | Round 1 severity | Round 2 status |
|----|------------------|----------------|
| QLT-01 | Major | Fixed (verified, 17/17) |
| QLT-02 | Major | Fixed (verified by code and fixture) |
| QLT-03 | Minor | Fixed |
| QLT-04 | Minor | Fixed |
| QLT-05 | Minor | Fixed in part, **accepted** (ruling above) |
| QLT-06 | Minor | Fixed |
| QLT-07 | Minor | Fixed |
| QLT-08..11 | Info | Closed |
