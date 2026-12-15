# Review Report — NUT-113 (DEF-026) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...fix/NUT-113-webkit-date-focus-ring` (PR #92) |
| Commit reviewed | 7f729c7 |
| Date | 2026-12-15 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
The fix matches D-036 (1). The CSS rule in `@layer base` uses the exact base ring values. The recorder only adds a stop when `document.activeElement` differs from the last recorded control after a focus loss, so in Chromium and Firefox it is a no-op on every current path. **D-036 F2 holds** (detail below). No assertion, timeout, budget or waiver is widened, and no `test.fail` or skip is added. Findings are 2 Minor (a latent first-call stop, and AC7-01b does not pin the layer) and 3 Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| AC7 source tests | `npx vitest run tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts` (wt-fix-m4, 7f729c7) | 1 file, 23 passed (AC7-01, AC7-01b, AC7-02 included) |
| Diff scope | `git diff --stat origin/master...HEAD` | 4 files, +57/−6; only the files named in D-036 |
| Failure diagnosis | `.claude/tmp/m2-webkit-attempt2.log` §1–7 | :26 Register and :165 throw `Tab did not move focus off "Email"/"One"` (recorder missed the date stop). nut-16 :106 throws `Date of birth: none 3` (no ring). The diagnosis matches both mechanisms. |
| e2e | not run (brief: no builds, e2e or servers) | The developer's Docker Linux run (PR Dev Record) is the evidence for the fixtures; the master push run is the proof for the app rows (D-036 (4)) |

## D-036 F2 result: PASS
| F2 item | Verdict | Evidence |
|---|---|---|
| Reconcile acts only when `focusin` did not fire | Holds on every current path | `e2e/support/keyboard.ts:121-139`. `focusin` sets `current` = target. `reconcile` records only if `activeElement !== current` and is not `body`. In Chromium and Firefox every focus move fires `focusin` synchronously in the same task as the `activeElement` change, so `current === activeElement` when `recordedStops` runs. Result: a no-op. The one exception is latent and not reachable today (QLT-01). |
| Negative fixtures still fail as designed (all 3 engines) | Holds | QLT-13 "Sticky" (`keyboard.spec.ts:146`) and trap (`:133`): `preventDefault` means no focus events and `activeElement === current`, so nothing is recorded and the walk still throws `did not move focus off "Sticky"` / `leaves it`. Ring fixtures (`:87`, `:97`) are buttons, so `focusin` fires and reconcile is a no-op. The structure fixtures (`:102`, `:119`, harness M4/M5) only arm and never call reconcile. Developer Docker run: 8/8 negatives per engine. F3 proof: `:165` without the date rule fails on WebKit with `every stop shows a focus ring ... ["Born"]`. |
| No widened assertion, timeout, budget or waiver; no new `test.fail`/skip | Holds | Diff: `MAX_PRESSES_ON_MULTI_PART_STOP` (6) and per-stop budget logic (`keyboard.ts:202-219`) untouched. No `expect` changed. No timeouts. No `test.fail`/`skip`/`fixme` added (grep of diff). The only spec change is a style tag added to the `:165` positive fixture. |

### Questions from the brief
- **Double-record or masking a real "Tab did not move focus" in Chromium/Firefox.** Not on any current path. A Tab that does not move focus fires no `focusout`, so `current` stays equal to `activeElement` and nothing is recorded. The remaining case is a `focusout` with no focus move (a window or system blur that keeps `activeElement`). It needs a lost-window-focus event mid-walk, which Playwright's focus emulation suppresses. Even if it happened, the duplicate label would fail "none skipped, none twice" (`keyboard.ts:245-248`) at the walk level. So it would be a less precise message, never a false green (QLT-03).
- **Shift+Tab.** Same mechanism in reverse. Into the date: WebKit does not fire `focusin`, so the date is reconciled. Out: `focusin` fires on the previous control. The `:165` fixture runs `expectKeyboardWalk` in full: forward, Shift+Tab mirror and no-trap. It passed on Linux WebKit in Docker, with the date crossed in 3 presses each way per the probe.
- **Per-stop Tab budget (multiPart).** Unaffected. The reconciled date stop carries `multiPart: true` (`keyboard.ts:118`), so the next presses get the existing budget of 6 (`:207`). The press that enters the date still has a budget of 1 and moves focus in 1 press. WebKit measured 3 presses on the date, within 6.
- **Peer question (reviewer-performance): can a `focusout` between date segments, with no `focusin`, record the date twice?** On the Linux WebKit build in CI (Playwright 1.65.2 / WebKit 27.2): no. The Docker run of `:165` crossed the date in 3 presses and passed the exact-sequence assertion `["One","Born","Two"]` both ways. A second "Born" would have failed it. If a future engine did fire a retargeted `focusout` between segments, the result would be a duplicate "Born". That fails loudly at `keyboard.ts:245-248`, and in pressTab-only callers it does not hide a missing stop. Masking a missing stop needs a stop that is never recorded, and reconcile can only add stops. Recorded as Info (QLT-03).

### Will the three failing WebKit specs pass?
| Spec | Failure on master | After the fix | Confidence |
|---|---|---|---|
| `keyboard.spec.ts:165` | recorder missed the date stop | reconcile records it. Fixture ring via its own `:focus-within` rule. | Proven (Docker Linux WebKit, 8/8 negatives) |
| `keyboard.spec.ts:26` Register (360, 1440) | recorder missed "Date of birth" after Email | Same mechanism as :165. Product ring from `globals.css:387-390` (`@layer base`). `Input` has no `outline-*` utility (`src/components/ui/input.tsx`), so nothing overrides it. | High. Not yet run against the app on Linux WebKit; the master push run is the proof (D-036 (4)) |
| `nut-16-qa-keyboard.spec.ts:106` /register (4 rows) | ring only (`Date of birth: none 3`). The order at `:118` already passed. | QA's own walker reads `activeElement` (not the recorder), so only the CSS rule matters. The `:focus-within` match on the host is shown by the fixture probe. | High. Later assertions (in-viewport, trap, Shift+Tab mirror) are unexercised on Linux WebKit because the run stopped at `:125`. |

## AC conformance
| AC / condition | Implemented in | Tested by | Result |
|---|---|---|---|
| DEF-026: Date of birth shows the UX §8 ring in WebKit (D-036 (1), F1) | `src/app/globals.css:385-390` (same values, same `@layer base`, base rule `:380-383` byte-identical) | AC7-01b (`ac7-ac8-ac9-source.test.ts:48-63`, pass); e2e Register rows on master CI | Met (source); e2e proof pending CI |
| Recorder sees a date stop without `focusin` (D-036 (1), F2) | `e2e/support/keyboard.ts:111-139, 178-185` | `keyboard.spec.ts:165` (Docker, 3 engines) | Met |
| `:165` fixture gets the same rule (F3) | `e2e/keyboard.spec.ts:169-173` | F3 proof run (fails without the rule) | Met |
| Base `:focus-visible` unchanged and pinned (D-036 (1)) | `globals.css:380-383` | AC7-01, AC7-01b | Met. The layer is not pinned (QLT-02). |

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-01 | Minor | `e2e/support/keyboard.ts:111`, `:134-139`, `:203` | F2 (wording), Stop semantics | `current` starts as `null`, and `pressTab` calls `recordedStops` (and so `reconcile`) before the first press. A control that already has focus when the recorder is armed is recorded as a stop with no focus change and no press. This contradicts the doc "the focus changes recorded since `armFocusRecorder`" (`:177`) and the strict F2 wording. | Latent: no current caller arms with focus off `body` (`openRoute` is a plain `goto`, the fixtures use `setContent`, AC7-06 keeps first-load focus on body). A future row with autofocus or a pre-focused H1 would get an extra leading stop, so the order assertion fails with a misleading message. It cannot produce a false green. | Seed `current` at install time: `let current: Element \| null = document.activeElement === document.body ? null : document.activeElement;`. Test: a fixture with `<button autofocus>` whose first recorded stop is the next control. |
| QLT-02 | Minor | `tests/acceptance/nut-14/ac7-ac8-ac9-source.test.ts:48-63` | D-036 (1) "same cascade layer" | AC7-01b pins the values but not the layer. Moving the date rule out of `@layer base` (unlayered) passes the test. An unlayered rule would beat every Tailwind utility (`@layer utilities`), the opposite of the base ring (see `globals.css:410`). | A refactor could silently change cascade behaviour on the date field only. | Add `expect(date.parents).toEqual(base.parents);` (the `Rule.parents` field already exists in `tests/acceptance/nut-14/css.ts:13`). |
| QLT-03 | Info | `e2e/support/keyboard.ts:125-131` | Robustness | The `focusout` reset (capture phase, while `focusin` is bubble phase) allows a re-record when `focusout` fires but focus stays: a window blur, or a future engine firing a retargeted `focusout` between date segments. Answer to reviewer-performance: not observed on the CI WebKit build, and any duplicate fails "none twice" loudly. It cannot mask a missing stop. | None today. At worst a less precise failure message. | Optional: reset only when focus really leaves, e.g. `(e) => { if (e.relatedTarget === null \|\| e.target !== document.activeElement) current = null; }`. Or keep as is and note the trade-off in the comment. |
| QLT-04 | Info | `e2e/support/keyboard.ts:3-5`, `:187-191` | Maintainability | The header says the recorder records "every focus change". The `MAX_PRESSES_ON_MULTI_PART_STOP` doc says a date field is "one stop (one focusin)" and names only Chromium and Firefox. Both are now inaccurate: WebKit has no `focusin`, and WebKit takes 3 presses. | Readers may remove `reconcile` as dead code in Chromium. | Reword: "one stop (one focusin, or one reconcile in WebKit)", and add WebKit to the engines that take several presses. |
| QLT-05 | Info | `src/app/globals.css:387` | Scope | The recorder treats `time`, `datetime-local`, `month` and `week` as multi-part (`keyboard.ts:109`), but the ring rule covers only `date`. The app uses only `date` today (`auth-text-field.tsx:18`), so this is in scope per D-036. | If a time or month input is added, WebKit has the same ring gap. | None now. Note it in the follow-up with the real Safari check the PR already lists. |

## Issues for other roles
- qa-engineer / orchestrator: the master push run must show `keyboard.spec.ts:26` Register (360, 1440), `:165`, and `nut-16-qa-keyboard.spec.ts:106` /register (4 rows) green on WebKit, plus no new Chromium/Firefox red. If WebKit is still red, a Linux-WebKit reproduction is required before the next fix (D-036 (4), F7).
- ux-expert: F4 pointer-focus ring (`:focus-within` also matches on a mouse click in all engines) is in your lane, not assessed here.
