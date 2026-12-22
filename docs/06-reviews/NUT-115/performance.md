# Review Report — NUT-115 — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-115-field-text-16px` (PR #117, 12 files, +916 / -17) |
| Commit reviewed | `7e3fd16` |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The runtime change is tiny and cheap: two custom properties on `:root`, one extra media block and one `@utility`, no JavaScript and no dependency. Field box heights are unchanged, so focus and typing add no layout shift (geometry before and after is asserted in CI, layout-shift sum 0 in Chromium). The new e2e spec (33 tests) costs about 32 s of worker time, roughly 16 s of wall time per Chromium run, and both Chromium shards finish at 5:11 and 3:55 against the 12-minute Warn line (architecture §9.2). One Minor finding: the `max-height: 500px` condition is read from the layout viewport, so a tablet whose on-screen keyboard shrinks that viewport could switch from 14 px to 16 px while typing.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
Read-only. No build, no e2e, no ESLint, no vitest (constraint: low memory). Everything below is from the diff, the PR body and the CI run.

| Check | Source | Result |
|-------|--------|--------|
| Diff of CSS, `Input`, token oracle | `git diff origin/master...7e3fd16` | 33 added CSS lines (mostly comments); `Input` swaps `text-sm` and `py-2` for `field-text`; no JS added |
| Line height before the change | `origin/master:src/app/globals.css:237` | `--text-sm--line-height: 1.5`, so the old 14 px field had the same 21 px line; the PR's "41 px invalid at 768 px and wider is pre-existing" is confirmed |
| CI run 49745081137 (head `7e3fd16`) job times | `gh run view` | quality 4:09 (`npm test` 2:14, build 0:18), security 0:29, e2e chromium 1/2 5:11, e2e chromium 2/2 3:55 |
| Master baseline, run 49738684675 (`3def068`) | `gh run view` | chromium 1/2 5:06, chromium 2/2 3:25; `npm test` 2:13, build 0:18 |
| Noise reference, NUT-97 PR run 49741197491 (no new e2e spec) | `gh run view` | chromium 5:09 and 5:13; run-to-run spread is about ±1 min |
| Per-test durations of the new spec | CI job logs (Playwright list lines), Chromium | 32 of the 33 test lines parsed: 31.9 s total, average 1.0 s (suite average about 0.7 s: 3.6 min × 2 workers / 630 tests); slowest 1.9 s |
| e2e shard step times | CI job logs | `test:e2e` 3.6 min (shard 1, 630 tests) and 2.8 min (shard 2, 639 tests), 2 workers |

## NFR impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| NFR-01 Diary LCP p75 ≤ 2.0 s | None. Only form fields change; no font file, image or script added; the Diary has no field. | none |
| NFR-05 WCAG 2.2 AA (axe 0 serious/critical) | None. Spec runs axe on `/register` and `/login`, light and dark, 360 and 1280 px; CI green. | none |
| NFR-06 Responsiveness (no horizontal scroll) | None. Spec reflow checks at 640 and 320 px pass. | none |
| NFR-07 Browsers (iOS Safari no zoom on focus) | Low. Chromium-only emulation in CI; Firefox and WebKit runs and the iPhone check (AC-8) are pending, and the landscape rule has one real-device edge case. | PRF-01 |
| CI time budget (architecture §9.2: Warn above 12 min, Act above 14, kill at 20) | Low. Slowest job 5:11, 6.8 min under Warn. | PRF-02 |
| RISK-014 (Actions minutes, issue #3) | Low from this PR (at most +1 billed minute per run). The register's per-run figure is out of date. | PRF-02, PRF-03 |
| Core Web Vitals CLS (UX budget, no numeric NFR in the PRD) | None from this change. | PRF-04 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `src/app/globals.css:225-229` | AC-12 (no effect on tablets), AC-11, NFR-07 | The landscape block keys on `(pointer: coarse) and (max-height: 500px)`, and `max-height` is the layout viewport height, not the device height. A browser whose on-screen keyboard shrinks the layout viewport (the older Android "resizes-content" behaviour; estimate, not verified, Chrome 108 and later resize only the visual viewport by default and iOS Safari does not resize either) can make a tablet in landscape match: for example 1280 x 800 with a roughly 400 px keyboard leaves about 400 px. Then, on focus, `--fs-input` goes 14 px to 16 px and `--field-py` 8 px to 4 px. The spec covers only a tablet with no keyboard (1024 x 768 touch). | The size of the typed text jumps while the user types, and `--field-py` changes under the caret. The box stays 40 px (valid: 34 px content under `min-h`; invalid: 41 px at 14 px becomes 40 px at 16 px with 4 px padding, a 1 px shift), so the layout shift is about 0 to 1 px per field: cosmetic, not a CLS or INP problem. It only touches touch tablets in landscape on browsers that resize the layout viewport. | Cheapest: add the case to the manual AC-8 landscape step ("on an Android tablet in landscape, open the keyboard in a field: the text must not change size") and record the result. If it reproduces, bound the block by width as well, for example `(pointer: coarse) and (max-height: 500px) and (max-width: 1000px)`, or key on a device-size query. Owner: developer with ux-expert (UX 4.6.1). Not a gate blocker. |
| PRF-02 | Info | `e2e/nut-115-field-text.spec.ts` (33 tests); `.github/workflows/ci.yml:87-91` | CI time budget; RISK-014 | New spec cost: 32 tests, 31.9 s of worker time, about 16 s of wall time on 2 workers; around 1.0 s per test against a 0.7 s suite average (page loads, `setViewportSize`, axe 4 runs). Job times vs master: shard 1 5:11 vs 5:06 (+5 s), shard 2 3:55 vs 3:25 (+30 s). Sharding is by test count, so this is noise-level (NUT-97 run spread ±1 min). Billed minutes are about 16 per PR run (job times rounded up: quality 5, security 1, e2e 6 and 4), so at most +1 over the baseline. On a push to master the spec also runs on WebKit and Firefox: about 16 s of wall time spread over 7 shards, whose slowest was 7:01 (webkit 3/3) in the last master run, still under Warn. | None. All jobs stay under the 12-minute Warn line with at least 6.8 min of headroom. | No action. Keep an eye on shard imbalance (630 vs 639 tests but 3.6 vs 2.8 min) at the next Warn review; it is pre-existing. |
| PRF-03 | Info | `docs/00-governance/risk-register.md` (RISK-014) | RISK-014 | The register's latest per-run figure is "4 billed minutes per PR run" (note of 2026-12-04, NUT-11). The CI chain now bills about 16 per PR run (estimate from the job times above), and `gh run list` shows 100 or more runs since 1 Dec (the API page cap). The register also assumes a private Free repository (2,000 min per month), but `gh repo view` reports `isPrivate: false`; standard runners are free on public repositories. I could not verify the plan or the usage page. | Not caused by this PR. If the repository is private, 100 runs × 16 min is already 1,600 min or more, which exceeds the "> 1,000 minutes by mid-month" trigger. If it is public, RISK-014 can be closed or downgraded. | Orchestrator or master: check the repository visibility and the Actions usage page (Settings, Billing) and update RISK-014 with the current per-run figure. No change to this PR. |
| PRF-04 | Info | `src/app/globals.css:73-81, 213-229, 349-362`; `src/components/ui/input.tsx:15` | NFR-06, UX budget | CSS and reflow cost. Emitted CSS is about 250 to 300 B raw and about 120 B gzip (estimate; no build was run), and the `Input` class string is a few characters shorter. `@utility field-text` is emitted only because `Input` uses it. The media blocks are static conditions that are evaluated only on resize or orientation change; flipping a `:root` custom property re-resolves style for the subtree, the same mechanism `--tap` already uses at 768 px. On the auth pages (a few hundred nodes) that is a few milliseconds at most, once per breakpoint crossing (estimate). No JS, no dependency, no new font file. Layout shift: min-height keeps the box at `--tap` (44 px below 768 px, 40 px from 768 px), `line-height` stays 1.5, and the spec asserts the geometry of every `form *` box before and after focus and typing and a layout-shift sum of 0 in Chromium (CI green). Validation messages are excluded on purpose, and the 1 px growth of an invalid field at 768 px and wider (21 + 16 + 4 = 41 px) existed before this change. | None. | None. |

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- developer / ux-expert: PRF-01 (landscape rule and on-screen keyboard), a manual step for AC-8.
- orchestrator / master: PRF-03 (RISK-014 per-run figure and repository visibility).

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 1, Info 3.
- Not run, by constraint: build, e2e, full ESLint, vitest. Bundle and CSS size are estimates from the diff; the new spec has not run on Firefox or WebKit (PR runs are Chromium only), so its cost there is an estimate.
