# Review Report — NUT-107 (STORY-02.12) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-107-required-field-convention` (PR #136, 18 files, +429 / -40) |
| Commit reviewed | `13daf60` (includes merges `ac720cc` with NUT-97 and `13daf60` with NUT-115 `79e1209`) |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The runtime change is presentation only and cheap: one stateless `<p>` per form, one constant attribute on three inputs, one extra translated string, no new dependency, state, effect or request. Rendering cost and layout are unchanged apart from one static paragraph that is in the server HTML (no layout shift). The one open point is the **first-load JS budget of `/register` and `/login`**: both were within 2.2 to 2.7 KiB of the 204,800 B line at their last measurement, this PR adds client code to both, and the PR states no figure (architecture §7 asks for one in every such PR). My estimate of the delta is +80 to +200 B gzip, so I do not expect a breach from this PR, but the current figure has not been measured since NUT-19 and NUT-97 merged. The e2e additions are small (the 4 new Chromium tests took 1.6 s in CI) and the new helper does constant work.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 3 |

## Checks Run
Read-only. No build, no e2e, no vitest (constraint). Bundle figures below are estimates from the diff and the last recorded measurements; there is no `.next` output in the worktree to measure.

| Check | Source | Result |
|-------|--------|--------|
| Diff of source and e2e | `git diff origin/master...13daf60` | Client code: `AllFieldsRequired` (new, 9 lines, no hooks), `required` prop and `aria-required` on `AuthTextField` and `PasswordField`, one JSX line in each form. Server: one extra `getTranslations("Auth")` in each `page.tsx`. No dependency change |
| Last recorded first-load JS | `docs/07-qa/NUT-19-test-report.md:53`, `docs/07-qa/NUT-18-test-report.md:89`, gate-log G7-6 | `/register` 202,626 B (197.88 KiB, 2,174 B under 204,800); `/login` 202,144 B at NUT-18 (2,656 B under), 196.76 KiB at NUT-19 per its review. Nothing recorded after NUT-97 (lock UI in `login-form`, `password-field`) |
| Does the PR state a figure | PR #136 body | No. The Dev Record has no first-load figure; the quality loop table lists lint, tsc, build, tests and e2e only |
| CI run 50799444979 (head `13daf60`), job times | `gh api .../jobs` | quality 3:01, security 0:29, e2e chromium 1/2 5:20 (Playwright 4.1 min, 665 tests), chromium 2/2 5:03 (3.9 min, 675 tests) |
| Master baseline run 50791765844 (`8aed2f1`) | `gh api .../jobs`, job logs | quality 3:18, chromium 1/2 4:52 (3.5 min, 637 tests), chromium 2/2 5:05 (3.9 min, 647 tests); slowest job on master 6:28 (firefox 4/4), 6:27 (webkit 3/3) |
| Duration of the 4 new Chromium tests | CI job logs | 462, 345, 336, 449 ms = 1.59 s of worker time (suite average about 0.7 s per test) |
| Render path | `register-form.tsx`, `login-form.tsx`, `all-fields-required.tsx`, `auth-text-field.tsx`, `password-field.tsx` | The new element has no props that change between renders and no subscription; `useWatch` and `watch(` do not appear in `src/components/auth` |

## NFR impact
| NFR / budget | Risk | Findings |
|--------------|------|----------|
| NFR-01 / coding standards §7: initial JS ≤ 204,800 B gzip per route | **Low to Medium.** Estimated delta +80 to +200 B on each of `/register` and `/login`. Headroom at last measure 2,174 B and 2,656 B, but NUT-97 added client code since and no figure exists. The S2 consent story starts from this figure (C57) | PRF-01 |
| NFR-01 Diary LCP p75 ≤ 2.0 s | None. No change to `/` or `/diary/*`; the shared floor is untouched (the new code is in route-local chunks) | none |
| §7 CLS ≤ 0.1 | None. The line is in the server-rendered HTML above the fields, so nothing shifts after hydration. The summary that appears above it on submit is existing behaviour and follows a user action | PRF-04 |
| Server response ≤ 600 ms (PRF-04 of NUT-15; `/login` mobile TTFB 577 ms in the NUT-18 QA run) | Low. One extra translator creation per request on each page, estimated well under 1 ms against messages already loaded for the request | PRF-04 |
| CI time budget (architecture §9.2: Warn above 12 min, Act above 14) and RISK-014 | Low. Slowest PR job 5:20; about 16 new tests per engine | PRF-02 |
| NFR-05 WCAG 2.2 AA | Not a performance risk; CI axe specs pass (see standards and quality reports) | none |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Minor | `src/components/auth/all-fields-required.tsx:8`; `src/components/auth/auth-text-field.tsx:49,74`; `src/components/auth/password-field.tsx:109,140` (routes `/register`, `/login`); PR #136 Dev Record | NFR-01 (≤ 204,800 B per route); architecture §7 "each PR that adds client code states the figure"; NUT-19 PRF-01 and C57 | The PR adds client code to the two form routes and gives no first-load figure. The last figures are `/register` 202,626 B (NUT-19) and `/login` 202,144 B (NUT-18, 196.76 KiB per NUT-19). NUT-97 has merged since and changed `login-form` and `password-field`, and no review or QA report records the two routes after it. Estimate for this PR alone: the component (about 80 B minified, about 60 B gzip), two `aria-required` props and a default parameter (about 60 B raw), about +80 to +200 B gzip per route. The label string travels in the page data, not in a JS chunk | The two routes are in the 190 to 200 KiB Info band and may already be at or past 200 KiB after NUT-97 (unmeasured; I cannot build under the constraint). A route above 204,800 B is a **Major** under §7, and the S2 consent story needs a true starting figure for its DoR | The developer or QA records both routes in bytes and KiB at `13daf60` from a clean production build (`.next/diagnostics/route-bundle-stats.json`, gzip level 9, `nomodule` excluded, §7 method), with the deferred chunks, and puts them in the PR body and the QA report. If either route is above 204,800 B, raise it to Major and pull in #47 per the pre-decided fallback in §7; if it is 190 to 200 KiB, record it as Info. The consent story's Dev Context takes this figure as its starting point |
| PRF-02 | Info | `e2e/nut-107-required-fields.spec.ts` (4 tests); `e2e/required-fields.spec.ts` (12 new fixture tests); `.github/workflows/ci.yml:83-170` | CI time budget; RISK-014 | New e2e cost. The 4 tests in the new spec measured 0.34 to 0.46 s each in Chromium (1.59 s total; each opens a form once or twice, one submits). The 12 fixture tests only call `setContent` plus one `evaluate` (estimate 0.1 to 0.3 s each, no navigation). Removing the two `test.fail` calls changes no cost: the same tests ran before and failed fast on `getAttribute` and `isVisible`, which do not wait. About 16 new tests per engine, about 48 across the three engines after merge. PR shards: 5:20 and 5:03 against master 4:52 and 5:05 (the PR also carries NUT-115's 33 tests and the NUT-97 merge, and run-to-run spread is about ±1 min). Quality job 3:01 against 3:18 | None at this size: slowest PR job is 6.7 min under the 12-minute Warn line; master's slowest is 6:28. Estimate of added wall time per engine: under 10 s | No action. Keep new registry-wide checks as `setContent` fixtures, as done here, and not as extra page loads |
| PRF-03 | Info | `e2e/support/forms.ts:36-111` (`requiredFieldProblems`, `allRequiredLineProblems`) | NFR-09 (test quality), efficiency of the e2e helper | Cost of the helper. `allRequiredLineProblems` makes 3 round trips (`count`, `isVisible`, one `evaluate`); the new QLT-18 block runs inside the existing `evaluate`: one `getBoundingClientRect` for the line, then a walk up the ancestors (depth about 10 to 15 on these pages) with one `getComputedStyle` per node and a rectangle read only for ancestors whose overflow is not `visible`. One forced layout, well under 1 ms (estimate). `requiredFieldProblems` makes 2 round trips per label (`count`, `getAttribute`): 8 for Register, 4 for Log in, none of which waits because `count` does not wait and `getAttribute` runs only when exactly one element exists. The registry spec calls `openRoute` once per test (3 tests per row) and each call includes `waitForAppReady` and `document.fonts.ready`: existing cost, unchanged | Under a few milliseconds per test against about 300 ms of page load. Folding `count` and `isVisible` into the `evaluate` would save about 2 round trips and is not worth the extra code | No action. Cross-reference for reviewer-quality: the ancestor rule reports "clipped by an ancestor" for any ancestor with `overflow` other than `visible` (including `auto` and `scroll`) when the line lies partly outside that box. A line scrolled out of view inside a scroll container would fail the check; that is a flake risk on tall forms or short viewports, not a performance cost |
| PRF-04 | Info | `src/components/auth/all-fields-required.tsx:8`; `src/components/auth/register-form.tsx:38`; `src/components/auth/login-form.tsx:42`; `src/app/(auth)/register/page.tsx:24`; `src/app/(auth)/login/page.tsx:24` | NFR-01, §7 CLS, PRF-07 (labels as a plain object) | Render and request cost. Client: `AllFieldsRequired` is a function component with no hooks, state or context, returning one `<p>` with a string child; it adds one host element and about 25 B of text to the DOM and to the page data. The form's re-render cost per keystroke is unchanged in kind (no new subscription; `PasswordStrength` and the controlled fields are the existing per-keystroke work), and a memo would cost more than the element. `aria-required={required ? true : undefined}` is a constant per render and adds no re-render. Server: each page now calls `getTranslations("Auth")` after `getTranslations("Auth.register")` or `("Auth.login")`; the messages are already loaded for the request, so the cost is one translator object (estimate: tens of microseconds). Layout: the line is in the server HTML, so first paint already has its final height (no CLS); it moves the first field down by one line plus the 16 px gap (about 37 px, estimate), and the paragraph is not an LCP candidate that matters (NFR-01's LCP target is the Diary) | Negligible. Only the `/login` mobile TTFB of 577 ms against the 600 ms line (NUT-18 QA, C51 re-read) is worth watching, and this change adds well under 1 ms | No action. If the page loaders are touched again, one `getTranslations("Auth")` and the nested keys (`t("register.fields...")`) would avoid the second call; not worth a change on its own |

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- developer / qa-engineer: PRF-01 (record `/register` and `/login` first-load bytes at `13daf60` on a clean build, put them in the PR and the QA report).
- scrum-master / product-owner: the S2 consent-checkbox story (C57) starts from the PRF-01 figure, not from 202,626 B.
- reviewer-quality: PRF-03 note on scroll containers in the clipping-ancestor rule.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 1, Info 3.
- Artefacts written/updated: `docs/06-reviews/NUT-107/performance.md`
- Not run, by constraint: build, e2e, vitest. JS-budget deltas are estimates; the post-NUT-97 figures for `/register` and `/login` are unmeasured (PRF-01).
- Recommended next agent: qa-engineer (measure PRF-01 on a clean build), then orchestrator for the consolidated PR comment.
