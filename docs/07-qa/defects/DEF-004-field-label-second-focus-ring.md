# DEF-004: `FieldLabel` carries a second, 50 % alpha focus ring that bypasses the one global ring

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-7 (one 3 px `--brand-ink` ring), AC-3 risk "focus ring as 50% alpha shadow", UX section 8 Keyboard |
| Severity | Sev-4 Minor (latent: only when a `FieldLabel` wraps a whole `Field`, the selectable-card pattern; not on `/dev/components`, not used by any story yet) |
| Priority | P3 |
| Type | Product |
| Jira / GitHub | [NUT-78](https://sankumar76.atlassian.net/browse/NUT-78) (Bug, relates to NUT-14) / [#38](https://github.com/sankumar76/Nutrelia-App/issues/38) |
| Status | Fixed and verified (QA round 3, 2026-12-11, head `c65aa58`) |
| Found by / date | qa-engineer, 2026-12-06 |
| Build / commit | `c50c7ec` on `feat/NUT-14-design-tokens-components` (with QA tests merged) |
| Environment | Node 24.19.0, shadcn CLI 4.24.1 output (`radix-nova`), Windows 11 |

## Steps to Reproduce
1. Open `src/components/ui/field.tsx`, the `FieldLabel` class list (line 99).
2. Read the classes `has-[>[data-slot=field]]:has-[:focus-visible]:border-ring`, `has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50` and `has-[>[data-slot=field]]:has-[:focus-visible]:ring-3`.
3. Render `<FieldLabel><Field>...<Checkbox/>...</Field></FieldLabel>` (shadcn's "choice card" pattern) and Tab to the checkbox.

## Expected Result
Only the global 3 px `--brand-ink` outline with 2 px offset marks focus (AC-7). The story's own risk list names "focus ring as 50% alpha shadow" as a known clash to remove from the CLI output.

## Actual Result
The wrapping label also draws a `ring-3` box shadow at 50 % of `--ring` and switches its border to `--ring`: a second, faint focus indicator next to the real outline, and a shadow other than the one `--shadow` token (UX section 7: one shadow).

## Evidence
`tests/acceptance/nut-14/ac3-components.test.ts`, "AC7-02 no ring utilities or outline-none": passes only with an exact three-class allowance for `field.tsx`. The strict version, "AC7-02 DEF-004 no ring utility anywhere in the CLI output, field.tsx included", is committed as `it.fails`: green while the gap exists, red the day it is fixed (then make it a plain `it` and delete the allowance).

## Suspected Area
`src/components/ui/field.tsx`, `FieldLabel`: delete the three `has-[>[data-slot=field]]:has-[:focus-visible]:...` classes and, if the card needs a cue, use a token (for example `has-[:focus-visible]:border-brand-ink`) with no shadow. Record the local edit in the PR (ADR-005: local edits only for token or accessibility fixes).

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | 2026-12-11 | `e27804d`: the three ring/border classes removed from `FieldLabel` (`src/components/ui/field.tsx`), local edit noted in the file |
| Regression test added | developer | 2026-12-11 | `tests/acceptance/nut-14/ac3-components.test.ts` "AC7-02 DEF-004 FieldLabel adds no ring, ring colour or border colour on focus" is a plain `it`; the `it.fails` marker and the three-class allowance are gone |
| Verified | qa-engineer | 2026-12-11 | `npm test` 764 of 764 pass (52 files, coverage gate green); no `it.fails` left in `tests/acceptance/nut-14/`; `field.tsx` read at `c65aa58` |