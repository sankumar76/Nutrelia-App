# Review Report — NUT-107 (STORY-02.12) — Performance, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 2 (new diff only: `13daf60..79c3a05`, 6 files, +99 / -54) |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136) |
| Commit reviewed | `79c3a05` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE** |

## Summary
PRF-01 is closed on the developer's measurement: `/register` 202,992 B (198.23 KiB) and `/login` 202,037 B (197.30 KiB), both under 204,800 B and in the 190 to 200 KiB Info band. The new diff touches no client code. It splits one e2e helper callback in two, renames a variable and moves the strength-text block into its own loader in `register/page.tsx`, and adds a cheap static pin test. None of that has a measurable cost.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 1 (new: PRF-05) |

## Checks Run
Read-only. No build, e2e or vitest. I did not rebuild, so the two JS figures are the developer's (locked `npm run build` at `79c3a05`), checked for plausibility only.

| Check | Source | Result |
|-------|--------|--------|
| Delta of source and helpers | `git diff 13daf60 79c3a05` | `src/` changes are in the two server `page.tsx` files only; no `src/components/**` file is touched, so the client bundle input is identical to `13daf60`. The e2e files are not bundled |
| PRF-01 figures | PR #136 Dev Record, "Review round 1 fix pass", row PRF-01 | `/register` 202,992 B, `/login` 202,037 B, gzip level 9 of `firstLoadChunkPaths` (the §7 method). Headroom to 204,800 B: 1,808 B and 2,763 B |
| Plausibility of the figures | NUT-19 report and review (`/register` 202,626 B; `/login` 196.76 KiB = 201,482 B), my round-1 estimate | `/register` +366 B and `/login` +555 B since NUT-19. That span holds NUT-97 (lock UI in `login-form` and the shared `password-field`) and this PR (my estimate +80 to +200 B per route), so the totals are consistent. The two routes cannot be split by author without a build at `13daf60` |
| CI run 50805521274 (head confirmed `79c3a05`) | `gh api`, job logs | quality 4:31, security 0:26, chromium 1/2 6:16 (Playwright 5.1 min), chromium 2/2 5:08 (3.5 min). Test counts unchanged: 665 and 675, no new e2e tests |
| CI time against round 1 (run 50799444979) | job logs | Shard 1 +1.0 min and shard 2 -0.4 min on Playwright time (sum 8.6 against 8.0 min, same test counts); quality +1:30, mostly the `npm test` step. No test that costs more was added (the pin test reads two small files and runs regexes), so I read this as runner noise (round-1 spread was already about ±1 min). Slowest job 6:16 against the 12-minute Warn line |

## NFR impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| NFR-01 / §7: initial JS ≤ 204,800 B per route | **Low now.** Both routes are under the line (1,808 B and 2,763 B of headroom) and in the Info band. **Medium for the next client-code story on `/register`** (S2 consent, C57): 1,808 B is less than one checkbox, a label and its state would cost; the consent story must bring #47 or an equivalent lever, as architecture §7 already says | PRF-01 (closed) |
| CI time budget (§9.2: Warn above 12 min) | Low. Slowest job 6:16 | none |
| NFR-01 server response (`/login` TTFB 577 ms against 600 ms) | Low. See PRF-05 | PRF-05 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-05 | Info | `src/app/(auth)/register/page.tsx:21-24,34,46,61`; `e2e/support/forms.ts:61-93` | NFR-01 server response; CI efficiency | (a) `/register` now creates three translators per request: `loadLabels` calls `getTranslations("Auth.register")` and `getTranslations("Auth")`, and the new `loadStrengthText` calls `getTranslations("Auth.register")` again, awaited one after the other. Messages are already loaded for the request, so each call costs tens of microseconds (estimate). (b) `allRequiredLineProblems` now runs two `evaluate` calls (readability, then placement) instead of one: one more round trip, about 1 to 5 ms locally (estimate), once per R-1 row test. | Negligible against the 600 ms server-response line and the roughly 300 ms page load in each e2e test. | No action. If `loadLabels` is changed again, pass `t` into `loadStrengthText` to drop the third call |

## Previous Findings (re-review only)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| PRF-01 | Minor | **Fixed** (accepted on the developer's build figures) | `/register` 202,992 B (198.23 KiB), `/login` 202,037 B (197.30 KiB), both under 204,800 B, band 190 to 200 KiB = Info under §7. The figures are in the PR body, as §7 requires. QA's independent measure on the story gate is still advisable because I cannot rebuild, but nothing here depends on it |
| PRF-02 | Info | No action needed | No new e2e tests in the delta; CI test counts unchanged |
| PRF-03 | Info | No action needed | The helper split keeps the same work, plus one round trip (PRF-05 b). The scroll-container note for reviewer-quality is unchanged: the ancestor rule is moved, not changed |
| PRF-04 | Info | No action needed | The `shared` rename and the loader split change no behaviour |

## Issues for other roles
- scrum-master / product-owner: the S2 consent-checkbox story starts from `/register` 202,992 B (1,808 B headroom) and `/login` 202,037 B (2,763 B), not from the NUT-19 figure (C57). #47 or a lever of the same size is required before it adds client code.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE. Blocker 0, Critical 0, Major 0, Minor 0, Info 1 (new PRF-05); PRF-01 closed.
- Artefacts written/updated: `docs/06-reviews/NUT-107/performance-r2.md`
- Not run, by constraint: build, e2e, vitest. The two JS figures are the developer's, not reproduced here.
- Recommended next agent: orchestrator (consolidated PR comment, story gate).
