# NUT-15 · PR #46 — Consolidated review findings (round 1, head a6b14bf)

| Reviewer | Verdict | B / C / M / Mi / I |
|---|---|---|
| Standards | REQUEST CHANGES | 0 / 0 / 1 / 7 / 5 |
| Quality | REQUEST CHANGES | 0 / 0 / 3 / 4 / 2 |
| Performance | REQUEST CHANGES | 0 / 0 / 1 / 3 / 2 |
| Security | APPROVE WITH COMMENTS | 0 / 0 / 0 / 1 / 4 |

Reports: [standards](standards.md) · [quality](quality.md) · [performance](performance.md) · [security](security.md).
Developer: fix **all A and B items in one pass**, then run the full quality loop once (build and e2e under the shared build lock).

## A — Major (block the story gate)

| # | ID | File | Fix |
|---|---|---|---|
| A1 | QLT-01 | `src/app/error.tsx:17,22`; `error.test.tsx` | "Try again" uses `retry` (refresh + reset), not `reset` alone; update the unit test |
| A2 | QLT-02 | `src/components/ui/sidebar.tsx:129` | `h-svh max-h-full` → `h-full max-h-svh` (or equivalent) so the preview banner does not push the user card below the fold or make short pages scroll |
| A3 | QLT-03 | `src/components/app-shell/route-focus.tsx` | Add tests for "focus moves to the H1 on route change" (first load skipped, same path skipped, H1 focused after navigation) |
| A4 | PRF-01 via PRF-02 | `menu-toggle.tsx`, `ui/sidebar.tsx`, app-shell tooltip use | Do not ship Radix Tooltip to phones: load it only at ≥ 768 px (dynamic import or equivalent), target `/diary/[date]` ≈ 170 KiB; report the §7 figure for `/` and `/diary/[date]` in the Dev Record. The unit wording is for the architect (v1.0.7) |
| A5 | STD-01 | `src/messages/error-page.en.json`, `src/app/error.tsx` | Architecture v1.0.7 §10 (a5f87c7) accepts the file as the single recorded exception (root error-boundary strings only; importable only by `error.tsx` and later `global-error.tsx`). Add `tests/config/message-files.test.ts`: it fails on any other file in `src/messages/`, any other importer, or any non-string value |

| A6 | G5 e2e | `e2e/nut-14-toast.spec.ts:129` (WebKit, light and dark) | Orchestrator G5 at a6b14bf: full 3-browser run 754 passed / 27 failed under heavy machine load (44 min); rerun of the 27 alone, retries 0: 25 pass, these 2 fail again ("the close button": element not found; ring not cleared). Establish whether NUT-15 causes it (root-layout skip link/banner, dynamic gallery `<Toaster>`) or it is DEF-005 (toast timer not paused by keyboard focus, deferred C29) exposed by load: run the same test at master d6727c9 in a scratch worktree, same conditions. Fix if NUT-15 causes it; never weaken the assertion. Logs: `.claude/tmp/nut15-g5-e2e*.log` |

## B — Minor (fix in the same pass)

| # | ID | Fix |
|---|---|---|
| B1 | SEC-01 | SEC-07 test must actually open a tooltip and assert no CSP violation and no `<style>` without the nonce; correct the comment at `ui/sidebar.tsx:15` |
| B2 | STD-02 | Error page title from `App.name` / `App.titleTemplate`, not a hard-coded "\| Nutrelia"; add the assertion (v1.0.7) that it matches the app title template |
| B3 | STD-03 | Bottom-bar 64 px from one token (`--s8`) in all four places |
| B4 | STD-04 | `max-w-[1280px]` → `max-w-7xl` |
| B5 | STD-06 | `e2e/nut-15-app-shell.spec.ts` ≤ 400 lines (split) |
| B6 | STD-07 | Use the database URL from `playwright.config.ts`, not a repeated fallback |
| B7 | STD-08 | Remove `as` casts in `tests/support/render.tsx` and `error.test.tsx` |
| B8 | PRF-03 | Spike `cn` compiled mode (`cn build` / `withCn`); adopt it if it works and is smaller, otherwise record the measured result in the PR |
| B9 | PRF-04 | Build Diary links with today's date on the server (no extra redirect per click) |
| B10 | QLT-04 | Menu toggle label / `aria-expanded` correct before hydration at 768–1023 px |
| B11 | QLT-05 | No tooltip (and no `aria-describedby`) when the menu is expanded |
| B12 | QLT-06 | `/dev/components`: `id="main-content"` on `main`, `tabIndex=-1` on H1 |
| B13 | QLT-07 | One shared "today's Diary" redirect helper; make the dynamic dependency explicit |

## Other roles

| ID | Owner | Action |
|---|---|---|
| STD-05, PRF-01 unit, SEC-03 | solution-architect | Done in architecture v1.0.7 (a5f87c7): budget unit is KiB (204,800 bytes) |
| PRF-01 wording | Santhosh (standards owner) | Coding standards §7: state the budget in KiB, matching architecture §7 |
| B11 / QLT-05 | ux-expert | Ruled in UX 0.9 §4.3 (4ca305f): a tooltip opens only while the label is hidden (rail) |
| QLT-01/02/03, SEC-05, C32 | qa-engineer | AC6-03 expects `retry`; automate AC8-05, AC7-06, AC5-06 hostile paths; C32 `nfr.yml` |
| SEC-04 | NUT-17 (NUT-59) | Default-deny session check for `(app)` |

Info items (STD-09..13, QLT-08/09, PRF-05/06, SEC-02..05): no developer action.
