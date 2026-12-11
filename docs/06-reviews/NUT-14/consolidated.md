# NUT-14 (STORY-01.04) — Consolidated review findings, round 1

Code reviewed: `2d8960d` (reports committed in `5e354bb`). PR #32. Sources: [standards](standards.md),
[quality](quality.md), [performance](performance.md), [security](security.md). QA had not started when
round 1 closed; full QA runs alongside this fix pass. Rulings (branch `docs/NUT-1-status-sprint-01-c`,
PR #31): UX spec 0.7.2 §7 "Toast look" and "Toast focus ring", §8 Keyboard row (`ea7beb5`); architecture
v1.0.5 §8, §10 "UI conventions", §11, "Issues for other roles → NUT-14 / #33 rulings", ADR-005 amended,
ADR-007 (`ec1d1ad`). Read them with `git show origin/docs/NUT-1-status-sprint-01-c:<path>`.

| Area | Verdict | Blocker | Critical | Major | Minor | Info |
|------|---------|---------|----------|-------|-------|------|
| Standards | REQUEST CHANGES | 0 | 0 | 1 | 8 | 4 |
| Quality | REQUEST CHANGES | 0 | 1 | 2 | 6 | 3 |
| Performance | APPROVE WITH COMMENTS | 0 | 0 | 0 | 3 | 3 |
| Security | APPROVE WITH COMMENTS | 0 | 0 | 0 | 4 | 4 |
| QA | Not started in round 1 | — | — | — | — | — |

Already resolved by rulings (no code change): STD-01 and SEC-04 (`cn`, `shadcn` devDependency and unified
`radix-ui` approved in architecture §11 v1.0.5), QLT-09 = STD-07 (`baseColor: "neutral"` accepted, ADR-005
amended; the PR body must list it, A5), STD-11 (architecture §10 tree updated).

## A. Must fix (blocking the story gate)

| # | ID(s) | Sev | Location | Fix |
|---|-------|-----|----------|-----|
| A1 | QLT-01 + QLT-11 | Critical | `src/app/globals.css` (toast block), `src/components/ui/sonner.tsx` | Per UX 0.7.2 "Toast focus ring": an **unlayered** rule at a specificity above Sonner's (e.g. `:root [data-sonner-toaster] …:focus-visible`) giving 3 px solid outline, 2 px offset, `box-shadow: none`. Ring colour `--brand-ink` on the toast itself (`[data-sonner-toast]`); `--bg` on the action (`[data-button]`) and close button (`[data-close-button]`) inside the toast. Sonner's `outline: none` and box-shadow focus styling must no longer render. Test: e2e shows a toast, focuses the toast, the action and (if shown) the close button, and asserts computed outline style/width/offset/colour in light **and** dark. Add the two ring pairs (`--bg` on `--text`; `--brand-ink` on `--bg`/`--surface-solid`) to the contrast oracle in `tests/design/`. |
| A2 | QLT-02 | Major | `src/app/globals.css` (toast block), `src/components/ui/sonner.tsx` | Per UX 0.7.2 "Toast look": surface `--text`, text `--bg`, border `--text`, radius 12 px (`--radius`), font Inter, shadow `--shadow`; Undo / any action looks like `ghost` (transparent, no border, radius 12, height `--tap`, 14 px semibold 600) with text `--bg`, underlined, hover `color-mix(in srgb, var(--bg) 16%, transparent)`; close icon `--bg`. Set the toast variables at a specificity above Sonner's `[data-sonner-toaster][data-sonner-theme]` (0,2,0) and its later `[data-sonner-toaster]{font-family;--border-radius:8px}`. Tokens only: no hex, no new token, no new Button variant. Test: e2e asserts computed `backgroundColor`, `color`, `borderRadius` = `12px`, `fontFamily` matches `/Inter/` of `[data-sonner-toast]` and the action's colour, weight and underline, in both themes; rendered text contrast of the toast ≥ 4.5:1. Remove the misleading comment if it no longer matches. |
| A3 | QLT-03 (+ STD-08, QLT-10) | Major | `src/lib/utils.ts`, `src/lib/utils.test.ts`, every `src/components/ui/*.tsx` | Architecture v1.0.5 change (1) and §10 UI rule 2: `export const cn = createCn({ extend: { classGroups: { "font-size": [{ text: ["h1", "h2", "body", "small"] }], shadow: [{ shadow: ["elevated"] }] } } })` from `cn/config`, with a comment saying why the file exists (the `components.json` `utils` alias). Re-point all `ui/*` imports (and any other) to `@/lib/utils`. Tests: `cn("text-foreground","text-h2") === "text-foreground text-h2"` and `cn("text-sm","text-small") === "text-small"` (plus a shadow case). |
| A4 | QLT-05 (sonner half) + SEC-01 (a) | Minor, required by architecture v1.0.5 change (2) | `eslint.config.mjs`, `tests/lint/` | One `no-restricted-imports` rule: `sonner` allowed only in `src/components/ui/sonner.tsx`; `cn` and `cn/config` allowed only in `src/lib/utils.ts`. Add a probe in `tests/lint` proving a fixture import of each is rejected and the two allowed files pass. The `zod` half of QLT-05 belongs to NUT-17 (architecture §8); do not do it here. |
| A5 | QLT-09 = STD-07 | Minor, required by architecture v1.0.5 change (3) | PR #32 description | List `baseColor: "neutral"` among the PR's deviations as accepted (ADR-005 amended v1.0.5). PR body edit only. |

## B. Fix in the same pass (Minor; cheap)

| # | ID(s) | Location | Fix |
|---|-------|----------|-----|
| B1 | SEC-01 (b) | `src/components/common/style-nonce/begin.ts` | Failsafe: schedule `queueMicrotask(endStyleNonce)` (or equivalent) so `document.createElement` is restored even if evaluating `sonner` throws. Unit test: after the microtask, `createElement` is the original. |
| B2 | SEC-03 | `e2e/nut-14-design-tokens.spec.ts` (~209-213) | Record the violating element (`event.target` tag) and assert the exact allowed set (the 3 Radix Checkbox `style-src-attr` on `INPUT`); every other violation and console error stays fatal. ADR-007 relaxes this in NUT-15, not here. |
| B3 | SEC-06 | `src/components/common/theme-provider.tsx:22` | Reword the comment: never enable `disableTransitionOnChange`, because next-themes writes the nonce as a `<style nonce>` attribute readable by CSS. |
| B4 | QLT-06 = STD-10 | `src/app/dev/components/page.tsx:18` | Type the allow-list from `APP_ENVS`: `ReadonlySet<(typeof APP_ENVS)[number]>` (or `ReadonlyArray`) so a typo fails the type check. |
| B5 | QLT-07 | `tests/design/` (unit scans) | Unit scan: no `--logo-a`, `--logo-b` or `gradient` in `src/**` outside `components/common/logo.tsx` and `app/globals.css` (AC-8). Unit check: `src/components/dev/*` import only from `@/components/ui`, `@/components/common`, `@/lib` and packages (AC-9). The per-component focus loop for AC-7 is QA's (case AC7-01). |
| B6 | QLT-08 | PR #32 description; comment in `globals.css` near `--s1…--s8` | Record the decision: the CLI's sub-steps (2, 6, 10, 14, 72 px) are accepted inside generated `ui/` primitives only; feature code uses the 4…64 scale. No Tailwind spacing change in this story. |
| B7 | STD-02 | `src/app/dev/components/page.tsx`, `src/components/dev/gallery-form.tsx` | Extract `GallerySection({ title, children })` for the 9 repeated Card blocks and bring functions to ≤ 40 lines, or add a one-line justification for what remains (static markup). |
| B8 | STD-03 | `tests/design/tokens.test.ts` | Split into AC-1, AC-5 and AC-6 files sharing the `EXPECTED` table through a helper; no assertion removed or weakened. |
| B9 | STD-04 | `src/components/dev/gallery-form.tsx:47` | Move `TextField` to its own file in `src/components/dev/`. |
| B10 | STD-05 | `src/components/ui/sonner.tsx:36` | `const TOAST_DURATION_MS = 5000;` (UX §7, A-07), exported for the Undo story. |
| B11 | STD-06 | `src/components/ui/checkbox.tsx:16`, `src/components/ui/tooltip.tsx:46` | Record `rounded-[4px]` (checkbox box) and `rounded-[2px]` (tooltip arrow) as accepted small-control exceptions: inline comment on each line and in the PR's local-edits list. |
| B12 | STD-09 | `src/app/layout.tsx:14`, `checkbox.tsx:9`, `tests/design/contrast.ts:52,67`, `css-tokens.ts:75`, `tokens.test.ts:262` | Re-wrap comments at 100 characters. |
| B13 | PRF-06 | `src/lib/zod-config.ts` | Add to the comment: never import it from shared or server schema modules. |
| B14 | QLT-04 | `src/components/ui/tooltip.tsx` | JSDoc on `Tooltip`: requires a `TooltipProvider` ancestor; per architecture v1.0.5 the `(app)` layout gets one in NUT-15. No behaviour change here. |

## C. Deferred (owner and target recorded; not part of this pass)

| ID(s) | Decision | Owner / where |
|-------|----------|---------------|
| PRF-01 | JS budget CI check; measurement defined in architecture §7 v1.0.5 | GitHub #35 (product-owner to place) |
| PRF-02 | Mount or lazy-load `<Toaster>` only where toasts are raised, then re-measure | NUT-15 (shell) |
| PRF-03 | Inter `preload: false` kept (architecture §11); CLS / LCP render-delay assertions in the NFR-01 Lighthouse run | QA, when the Diary route exists (NUT-15/NUT-16) |
| SEC-02 | Radix hidden checkbox input inside forms; ADR-007 `style-src-attr` + server `z.literal(true)` | NUT-15 (CSP), NUT-17 (consent) |
| SEC-07 | `setNonce` via `get-nonce` for Radix style singletons | First story with Dialog, Sheet, Popover or Select |
| QLT-05 (zod half) | `zod-config.ts` re-exports `z`; `no-restricted-imports` on `zod` | NUT-17 |
| STD-12 | `data-.*` lint exemption kept as intended | — (accepted, info) |
| PRF-04, PRF-05, SEC-05, SEC-08, QLT-12, STD-13 | Info / praise; no action | — |

## Re-review scope (round 2)
- reviewer-quality: A1–A3, B1, B4, B5, B14 and the new tests.
- reviewer-standards: STD-01 (now ruled), A3–A5, B6–B12.
- reviewer-security: delta check of SEC-01 (A4, B1) and SEC-03 (B2), plus SEC-06 (B3).
- QA: full AC verification and regression on the fixed head.

## Round 3 fix list (story gate attempt 1 at b8a7bde: NO-GO for merge, D-022)

Source: master's gate record (gate-log "Story gate … NUT-14", NUT-14 comment 14666, PR #32 comment 7610698598). One developer pass, then G5, delta re-review and QA F7 in parallel.

| # | Item | Change | Re-checked by |
|---|------|--------|---------------|
| F1 | DEF-006 (NUT-79/#39) | The first frame matches the system theme. No `unsafe-inline`, no CSP relaxation, no nonce in response headers, tokens declared once (AC-1). If no option fits, escalate to solution-architect; never mark the test fixme/fail | quality, QA (+ security if script/nonce/CSP code changes) |
| F2 | DEF-007 (NUT-80/#40) + STD-14 | Developer e2e spec passes on Chromium, Firefox and WebKit without weakening SEC-03; toast tests move to `e2e/nut-14-toast.spec.ts`; test count does not go down | standards, security (SEC-03), QA |
| F3 | DEF-004 (NUT-78/#38) | Remove the three ring/border classes at `src/components/ui/field.tsx:99`; turn the `it.fails` marker into a plain `it` | quality, QA |
| F4 | QLT-14 | Toast selectors use `[data-styled="true"]`, plus a test | quality, QA |
| F5 | STD-09, STD-15 | Re-wrap the 3 long comments; rename to `GalleryTextFieldProps` | standards |
| F6 | PR body | STD-16 wording; note that `closeButton` is gallery-only; the §7 JS figure | standards |
| F7 | QA | AC4-03 dark × 10 on Firefox and Chromium; full e2e on all three browsers; full unit regression; round-3 report addendum | — |

Exit (E1–E6): G5 on the new head; delta reviewers APPROVE/AWC; QA ACCEPT after F7; PR CI green; no new Minor+ finding or defect, test count not lower; within 3 rounds. Deferred items C29–C34 apply once the gate converts (gate-log).
