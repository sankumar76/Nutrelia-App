# Review Report — NUT-115 — Standards (round 2, delta re-review)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta `7e3fd16` to `453ed91`) |
| Base…branch | `master...feat/NUT-115-field-text-16px` (PR #117) |
| Commit reviewed | `453ed91` (round 1 fixes) on top of `a9f452e` (QA interim) |
| Date | 2026-12-16 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
All four round 1 findings are fixed. The long spec is split into three files, all well under 400 lines. The remaining hard-coded strings now come from `messages`. The unvalidated cast is gone, and `--field-py` is in the token oracle, the NUT-14 mirror and the AC-1 pin. The UX half of STD-04 landed in UX spec 0.9.12 (`8667654`). The two new e2e files meet the standards. The tokens-ac1 pin extension is narrow and still fails for any other token that changes with the viewport. Two new Info notes only; nothing blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (11 changed TS files) | `npx prettier --check` on the changed e2e, src test and tests files | clean |
| Lint (same 11 files) | `npx eslint --no-cache` on the same files | no output, no errors or warnings |
| Type-check, full lint, unit suite, build, e2e | not run (memory limit) | not re-verified by me; taken from the Dev Record and QA report |
| Debug leftovers | grep for `TODO`, `console.`, `debugger`, `.only(` in the NUT-115 e2e and test files | none |
| Secrets, dependencies | read of the delta; `package.json` and the lockfile are not in it | none found |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-08 | Info | `e2e/nut-115-field-text-landscape.spec.ts:89` | Coding Standards §2 (names reveal intent) | `situation.expected === PHONE` decides whether a case needs a coarse pointer by comparing object identity with a shared constant. It works because `SITUATIONS` reuses the exported `PHONE` object, and `expected` is never copied. | If a later edit spreads the object (`{ ...PHONE }`), the comparison turns false and the skip guard silently stops applying, so the case would run without a coarse pointer and fail on the engine instead of skipping. The same comparison is at line 115. | Optional: compare the value, `situation.expected.size === PHONE.size`, or add a `needsPointer` field to `Situation`. No action needed now. |
| STD-09 | Info | commit `453ed91` | Coding Standards §9 (Conventional Commits with story ID) | The subject carries the story ID, but it is about 90 characters, and the type is `fix(ui)` while the diff is tests, e2e support and docs only. | Cosmetic; the PR is squash-merged. | For the squash title use `test(ui): NUT-115 round 1 review fixes [NUT-115]` or similar, with the detail in the body. |

## Previous Findings (round 1)
| ID | Round 1 severity | Status | Evidence |
|----|------------------|--------|----------|
| STD-01 | Minor | **Fixed** | The spec is now `nut-115-field-text.spec.ts` (313 lines by `wc -l`), `nut-115-field-text-landscape.spec.ts` (162) and `e2e/support/field-text.ts` (88). All are under the §1 limit of 400. The split follows the suggestion: AC-1 to AC-7 and the gallery in the main file, AC-11 and AC-12 in the landscape file. The shared `Expectation`, `factsOf`, `expectFacts`, `control`, `FORMS`, `PHONE` and `SITE` live in `e2e/support/`. The header of each file says where the other half is. |
| STD-02 | Minor | **Fixed** | No literal `"Password"`, `"Show password"`, `"Food name"`, `"Servings"` or `"Source"` remains in the spec (grep). Labels come from `register`, `login` and `gallery` (`messages.Auth.register`, `messages.Auth.login`, `messages.Gallery.inputs`), exported once from `e2e/support/field-text.ts`. The password control uses `form.password.label` and `form.password.show`; the gallery uses `gallery.defaultLabel`, `invalidLabel` and `disabledLabel`. |
| STD-03 | Minor | **Fixed** | `main spec:239-249` now sums inside the page: `Reflect.get` is typed `unknown`, `Array.isArray` narrows it, and `Number.NaN` is returned when the observer is missing, so the failure is loud. This is the suggested snippet. No `as` cast remains on that path. The observer push at line 211 uses `Number(Reflect.get(entry, "value"))`, which is a conversion, not a cast. |
| STD-04 (developer part) | Minor | **Fixed** | `tests/design/token-oracle.ts:74-75` adds `"--field-py": ["var(--s2)", null]` with a comment giving the reason. `tests/acceptance/nut-14/ux-tokens.ts:29` adds `"--field-py": "var(--s2)"`. The values match `globals.css:81` (`:root`) and `:228` (`--s1` in the coarse/short block). `--s1` and `--s2` exist (`globals.css:54-55`). |
| STD-04 (UX part) | Minor | **Fixed** | Commit `8667654` (UX spec 0.9.12) adds `--field-py` to section 7, rewrites 4.6 "Where it is implemented" to the built `field-text` approach, and corrects the box arithmetic in 4.6.1 (24 px line + 2 x 8 px + 2 px border = 42 px in the 44 px box; 4 px padding in landscape). Its own note asks the developer to add the token to the oracle and the mirror, which this delta does. |
| STD-05, STD-06, STD-07 | Info | No action required | STD-06 recurs in a milder form as STD-09. |

## Delta Review (new code)
- **`e2e/support/field-text.ts`**: one clear purpose, typed (`FieldFacts`, `Expectation`, `Form` are readonly interfaces), expected numbers typed in by hand and said so, `messages` imported as JSON like the main spec, no cast, no side effects. Helper names reveal intent. Meets §1, §2 and §10.
- **`e2e/nut-115-field-text-landscape.spec.ts`**: 162 lines, header says what it covers and what the sibling file covers. A touch case that cannot get a coarse pointer is skipped with an `engine-limit:` reason, never passed (this was the round 1 quality point). Each case closes its context in `finally`. Test titles name the AC, the situation and the expected size. Synthetic data only. AAA is clear enough for e2e. Only STD-08 (Info).
- **`e2e/nut-115-qa-field-text.spec.ts`** (223 lines) and **`tests/acceptance/nut-115/field-text-cascade.test.ts`** (334 lines): under 400, headers state the oracle and its source, no debug leftovers. Test adequacy is for reviewer-quality.
- **`e2e/nut-14-qa-tokens-theme.spec.ts`**: the field test is now an exclusion list (`NOT_FIELD_TYPES`) instead of an allow-list, so a new input type stays pinned by default. The array sits inside `page.evaluate` because it must exist in the page; that is correct. Defects DEF-035 and DEF-036 are filed for the two earlier gaps.
- **`src/components/ui/field-components.test.ts`**: checks every control that shares a slot, and treats a control built on `Input` or `Textarea` as inheriting `field-text` (AC-9, one place). The new case proves a composed control with `text-sm` still fails. Self-tests were added, in line with §10 test conventions.
- **`tests/design/field-text-nut-115.test.ts`**: the `max-height` count now matches only `@media ... max-height`, with a comment saying why. It stays strict about a second copy of the media condition.
- **`tests/design/tokens-ac1.test.ts` (pin extension)**: `--field-py` is allowed only in `:root` and in `@media (pointer: coarse) and (max-height: 500px) > :root`, and must be in `:root` exactly once. It is not allowed in the 768 px block, so a stray override still fails. The comment names the two field tokens and the sections that justify them. The pin remains exact, not loosened.
- **Version control and hygiene**: branch name and `[NUT-115]` in both new commits follow §9. No generated files, secrets or dependency changes in the delta.

## Notes for other roles
- None new. The UX follow-up from round 1 is closed by UX 0.9.12.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS
- Findings by severity: Blocker 0, Critical 0, Major 0, Minor 0, Info 2 (STD-08, STD-09). Round 1 findings STD-01 to STD-04: all Fixed.
- Artefacts written/updated: `docs/06-reviews/NUT-115/standards-r2.md`
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate round 2 with the other reviewers' re-reviews and QA re-verification.
