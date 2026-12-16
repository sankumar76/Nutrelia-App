# Review Report — NUT-115 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-115-field-text-16px` (PR #117) |
| Commit reviewed | `7e3fd161521882c42a37ed8170c17d1420a0e0a1` |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change follows the project's pattern well. The size is one token (`--fs-input`) and one utility (`field-text`) in `globals.css`. The shared shadcn `Input` is the only component edited, so `AuthTextField` and `PasswordField` inherit it unchanged. No per-screen `text-sm` or `text-base` exists on any field in `src` (grep and the new scan test both confirm). No dependency was added and there are no secrets or real personal data. The pin tests were changed on purpose and in a narrow way, with the exceptions named in exact order, not loosened. All findings are Minor or Info and none blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (changed files, 12) | `npx prettier --check <changed src, e2e, tests files>` | clean ("All matched files use Prettier code style") |
| Lint (changed TS/TSX files, 11; `globals.css` is not an ESLint target) | `npx eslint --no-cache <changed files>` | no output, no errors or warnings |
| Type-check | not run locally (memory limit). CI `quality` job on 7e3fd16 reported success in the Dev Record | taken from the Dev Record, not re-verified by me |
| Full lint, unit suite, build, e2e | not run (memory limit); CI run 49745081137 per the Dev Record | taken from the Dev Record, not re-verified by me |
| Per-screen overrides | grep of `src` for `text-sm`, `text-base` or `fontSize` on `Input`, `input`, `PasswordField`, `AuthTextField`, `GalleryTextField` | none (UX Q29-AC-9 holds) |
| Secrets, dependencies | read of the diff; `package.json` and the lockfile are not in the diff | none found; no dependency added |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `e2e/nut-115-field-text.spec.ts:1-529` | Coding Standards §1 (files ≤ 400 lines, justify exceptions inline) | The new spec is 529 lines and has no inline justification. Other e2e specs are also over 400 (`nut-14-qa-tokens-theme` 679, `nut-17-qa-journey` 607), so this follows precedent, but the rule is not met. | A file that long is harder to scan. The file has two independent halves: width-based checks per form (lines 129-363) and touch/height situations (lines 382-529). | Split into `nut-115-field-text.spec.ts` (AC-1 to AC-7, gallery) and `nut-115-field-text-landscape.spec.ts` (AC-11, AC-12; share `Expectation`, `factsOf`, `expectFacts` through `e2e/support/`). Otherwise add one header line giving the reason for the size. |
| STD-02 | Minor | `e2e/nut-115-field-text.spec.ts:209, 210, 305, 372` | Coding Standards §10 Frontend (all user-facing strings live in one resource file, NFR-10); consistency with the same file (lines 30-31, 39-55) | The file reads labels from `messages` (register and login) but hard-codes `"Password"` (lines 209 and 305), `"Show password"` (line 210) and the gallery labels `"Food name"`, `"Servings"`, `"Source"` (line 372). These strings exist as `Auth.login.fields.password.label`, `Auth.login.fields.password.show` and `Gallery.inputs.defaultLabel`, `invalidLabel`, `disabledLabel`. | A copy change in `en.json` breaks the spec with a locator error, not a clear assertion, and the file mixes two ways of naming controls. | `const password = login.fields.password;` then `control(page, password.label)` and `getByRole("button", { name: password.show })`. For the gallery, import `messages.Gallery.inputs`. |
| STD-03 | Minor | `e2e/nut-115-field-text.spec.ts:311` | Coding Standards §10 TypeScript (no `as` casts except on validated data) | `Reflect.get(window, "__shifts") as number[]` casts an `unknown` value that was never validated. | The cast hides a wrong shape (for example if the observer never installed), which would show up as a `reduce` error, not a clear failure. | Sum inside the page so nothing crosses the boundary untyped: `const total = await page.evaluate(() => { const seen = Reflect.get(window, "__shifts"); return Array.isArray(seen) ? seen.reduce((sum: number, value: unknown) => sum + Number(value), 0) : Number.NaN; }); expect(total, ...).toBe(0);` (NaN fails loudly if the observer is missing). |
| STD-04 | Minor | `src/app/globals.css:81, 228` (also `tests/design/token-oracle.ts:72`, `tests/acceptance/nut-14/ux-tokens.ts:28`) | Coding Standards §8 (config docs updated when behaviour changes); §10 Frontend (tokens defined once, in one place) | `--field-py` is a new design token. It is pinned in `field-text-nut-115.test.ts`, but it is not in the UX spec §7 token table, not in the token oracle (`EXPECTED`) and not in the NUT-14 `ux-tokens.ts` list that mirrors the spec. Only `--fs-input` was added to those. The Dev Record explains the 4 px value and the reason (a 24 px line plus 8 px padding twice grows the 40 px box), but the UX spec 4.6.1 still says "the 24 px text line fits in 40 px". | The token inventory in the spec and in the AC-1 oracle no longer describes the stylesheet. The next author of a field has no document to learn that the padding comes from a token. | (a) Add `--field-py` to `token-oracle.ts` and to the `ux-tokens.ts` mirror in whatever form those files use for an alias token, or note in the oracle why it is left out. (b) Raise a follow-up for the ux-expert to add `--field-py` to UX §7 and to correct the 4.6.1 sentence. This is not a developer edit of `docs/03-ux/`. |
| STD-05 | Info | `src/app/globals.css:358-362` | Coding Standards §2 (names reveal intent) | `@utility field-text` also sets `padding-block`, so the name promises text only. The comment at lines 353-357 explains it. | None today; a future reader might add `py-*` on a field and expect it to win, or look for padding in a `text-*` rule. | Keep it. If the utility grows, rename to `field-box` or split the padding into its own utility. No action needed now. |
| STD-06 | Info | commits `06f0643`, `7e3fd16` | Coding Standards §9 (Conventional Commits with story ID) | Both subjects follow the format and carry `[NUT-115]`, but they are about 95 and 100 characters long, so GitHub wraps them. Section 9 sets no length limit and the PR is squash-merged. | Cosmetic only. | Keep the subject at about 72 characters or fewer and put the detail in the body. |
| STD-07 | Info (good practice) | `src/components/ui/input.tsx:2-8, 15`; `src/app/globals.css:73-81, 216-230, 353-362`; `tests/acceptance/nut-14/ac1-tokens.test.ts:97-150` | Coding Standards §10 Frontend; UX 4.6, Q29-AC-9 | The shared shadcn `Input` is reused and edited once; callers are untouched. The `file:text-sm` exception is explained. The comments say why (the `cn` colour-merge reason for the non-`text-*` name, the cascade-order requirement). The old "only `--tap` changes" pin now names the two allowed overrides in exact order, so it still fails for any other token. The AC-9 scan has self-tests and a non-vacuous guard. Branch name, commit format and PR Dev Record follow §9 and the playbook. | — | None. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-03
**Current** (`e2e/nut-115-field-text.spec.ts:310-316`)
```ts
if (browserName === "chromium") {
  const shifts = await page.evaluate(() => Reflect.get(window, "__shifts") as number[]);
  expect(
    shifts.reduce((sum, value) => sum + value, 0),
    `layout shift, ${where}`,
  ).toBe(0);
}
```
**Suggested**
```ts
if (browserName === "chromium") {
  const total = await page.evaluate(() => {
    const seen = Reflect.get(window, "__shifts");
    return Array.isArray(seen)
      ? seen.reduce<number>((sum, value) => sum + Number(value), 0)
      : Number.NaN;
  });
  expect(total, `layout shift, ${where}`).toBe(0);
}
```

### STD-02
**Current** (`e2e/nut-115-field-text.spec.ts:209-210`)
```ts
const field = control(page, "Password");
await page.getByRole("button", { name: "Show password" }).click();
```
**Suggested**
```ts
const { label, show } = login.fields.password; // same text as register.fields.password
const field = control(page, label);
await page.getByRole("button", { name: show }).click();
```
</details>

## Reviewer-specific tables
Not used for the standards review.

## Notes for other roles (no action by the developer in this PR)
- **ux-expert:** UX 4.6 "Where it is implemented" names `text-base md:text-sm`. The repo maps both to 14 px (Dev Record OQ-6), so the build uses `field-text` instead. Update 4.6 and 4.6.1 (the 24 px line does not fit a 40 px box at 8 px padding) and add `--field-py` to §7 (see STD-04).
- **reviewer-quality:** `e2e/nut-115-field-text.spec.ts:455-457` returns early from the whole test when a touch case lacks a coarse pointer (annotated, not failed). The adequacy of that is for you to judge.
- AC-8 (real iPhone) remains a human check and AC-5 "All fields are required." and AC-10 half B wait for NUT-107. This review does not count them as done.

## Previous Findings (re-review only)
Not applicable (round 1).
