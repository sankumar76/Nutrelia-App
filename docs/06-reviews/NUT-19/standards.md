# Review Report — NUT-19 (STORY-03.01) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-19-age-gate` (PR #80; base `6d18ad7`) |
| Commit reviewed | `fcf7545b20d865ab717b570bcd53cc3c1f4241e1` |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change follows the architecture rules it cites (registration context, before-commit profile write, `server-only`, no `any`, no new dependency, all strings in `en.json`, snake_case singular table with the `fk_profile_app_user` name, cascade) and keeps the date of birth out of every log, error and response by construction. Lint, Prettier and `tsc` are clean. What is left is convention drift, all Minor: raw SQL on data tables is back in the new integration tests (the NUT-17 STD-09 pattern), four functions and two test files grew past the size limits without a justification, a few naming slips, and the README seed section was not updated. None blocks the merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint + format | `npm run lint` (`eslint . && prettier --check .`) at `fcf7545` | exit 0; "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit` | exit 0, no errors |
| Size and complexity | read-only TypeScript-AST script over the changed `src` and `prisma/seed` files, compared with `6d18ad7` (limits: 40 lines, complexity 10; `&&`, `\|\|`, `??`, ternary, `catch`, `case` counted) | over the line limit: `registerUser` 42 (was 39), `useRegisterForm` 65 (was 45), `loadLabels` 44 (was 38), `RegisterForm` 73 (was 60, justified inline), `AuthTextField` 48 (was 46). No function over complexity 10 (`AuthTextField` render callback is exactly 10). `createAuth` 99 lines is the existing inline-justified exception |
| File size | `wc -l` on changed `.ts/.tsx` files, head vs base | see STD-03 |
| Dead code, debug, casts, `any`, `!`, `@ts-*`, `eslint-disable`, TODO | grep over the added lines of `src`, `prisma`, `tests`, `e2e` | none, except one `as` cast in a test (STD-06) and `it.todo` for the Sentry `beforeSend` check, which names STORY-01.08 (allowed: tracked) |
| Dependencies | `git diff --stat` | `package.json` and the lockfile are untouched; no date library added |
| Secrets | read the full diff | none; test-only literals are labelled and synthetic (`spike-secret-...` in `tests/integration/age-gate-atomic.test.ts`, the demo date `1990-01-01`). `gitleaks`, Semgrep and `npm audit` not run here (CI; no dependency change) |
| Not run | `npm run build`, `npm run test:e2e`, `npm test` | outside this role's brief; the PR Dev Record reports them green |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Minor | `tests/integration/age-gate.test.ts:47-52`, `:59-63`, `:69-70`, `:139-140`, `:365-382`; `tests/integration/age-gate-atomic.test.ts:61-67`, `:84-90`, `:169-171` | §10 SQL ("Prisma queries by default"; raw SQL only for trigram search, `SELECT 1`, test-harness catalogue queries and DDL); NUT-17 STD-09 | The new tests count rows, read `date_of_birth::text`, `INSERT INTO profile`, `DELETE FROM app_user` and `SELECT id FROM app_user` with `$queryRaw` / `$executeRaw`. These are state reads and writes on data tables, not catalogue queries or DDL. All are `Prisma.sql` tagged, so they are safe. The same pattern was raised as NUT-17 STD-09 and fixed in this branch (`ac9c5b4`), so it is a repeat. The `xmin` reads (`:120-121`), the trigger and `LOCK TABLE` DDL, and the `pg_constraint` / `information_schema` queries (`:316-323`, `:355-358`) are in the allowed set | Raw SQL keeps spreading in test code; a column rename is no longer caught by `tsc` | Use the Prisma client: `database.db.appUser.count()`, `profile.count()`, `profile.findFirst({ where: { user: { email } }, select: { dateOfBirth: true } })` with `dateOfBirth.toISOString().slice(0, 10)` (as `seed-demo.test.ts` already does), `appUser.delete({ where: { email } })`. Keep raw SQL for `xmin` only (Prisma cannot read it) with a one-line comment saying so. Or have master/architect add "test-harness row-state assertions" as a fourth allowed case in §10 SQL. Do not hold the merge on this |
| STD-02 | Minor | `src/server/services/auth-service.ts:86-127` (`registerUser`, 42 lines, complexity 9); `src/components/auth/use-register-form.ts:43-107` (`useRegisterForm`, 65 lines); `src/app/(auth)/register/page.tsx:22-65` (`loadLabels`, 44 lines); `src/components/auth/register-form.tsx:12-91` (`RegisterForm`, 73 lines) | §1 (functions ≤ 40 lines, "justify exceptions inline") | Each grew in this diff and none carries a justification except `RegisterForm`, whose comment still says "a few lines over" and now describes 73 lines. `useRegisterForm` gained the `blocks` counter, `summaryId` and the under-age branch inside `onValid`. `registerUser` crossed 40 by two lines. `loadLabels` is a pure label mapping | The Dev Record ticks "coding standards followed"; the limit is now broken in four places with no note. Each further field makes it worse (S2 adds the consent checkbox to this form) | `registerUser`: move the last `try` block (sign-up inside `runAsAdultRegistration` plus the catch) into `createAccount(input, today)`; the function drops to about 28 lines. `useRegisterForm`: extract the under-age handling (`blocks`, `summaryId`, the `form.setError("dateOfBirth", { type: "block" })` call) into a small `useUnderageBlock(form)` hook, and lift the label map for `summaryItemsFor` into a `const`. `loadLabels` and `RegisterForm`: add one comment line "data mapping, no branches" (as `RegisterForm` already does) and correct "a few lines" to the real count, or drop the number |
| STD-03 | Minor | `src/actions/auth.test.ts` (402 lines, was 256); `tests/integration/seed-demo.test.ts` (509, was 370) | §1 (files ≤ 400 lines, justify exceptions inline); precedent: NUT-15 specs split at 400 (`a098592`) | This diff pushes two developer-owned test files over 400. The NUT-19 T5 `describe` block (from line 379 in `seed-demo.test.ts`) is self-contained. QA-owned files carried from NUT-17 and NUT-18 are also over 400 and each grew by 1 to 15 lines here (`tests/acceptance/nut-17/ac1-ac9-integration.test.ts` 826 to 841, `nut-18/ac1-ac6-login-logout.test.ts` 595 to 601, `e2e/nut-17-qa-journey.spec.ts` 604 to 607, `nut-17/ac2-ac3-ac4-rules.test.ts` 403 to 404); they already sit under NUT-17 STD-15 | Convention only, in test code. `tests/integration/age-gate.test.ts` is at 391, with no headroom | Move the T5 block to `tests/integration/seed-demo-profile.test.ts` and the age-gate cases of `auth.test.ts` to `src/actions/auth.age-gate.test.ts` (the repo already uses side-by-side test files). The QA-owned files stay with qa-engineer under NUT-17 STD-15 |
| STD-04 | Minor | `src/server/auth/registration.ts:45` (`allowUserCreate`); `e2e/support/auth.ts:111` (`ADULT_DATE_OF_BIRTH = (): string => ...`) and `tests/support/adult-registration.ts:8` (`ADULT_DATE_OF_BIRTH = "1990-01-01"`); `src/actions/auth.ts:60` (`underAge()`), `src/server/services/auth-service.ts:21` (`"underage"`), `src/components/auth/auth-outcome.ts:10` (`"underage"`), `en.json` / `RegisterFormLabels.underAge` | §2 (booleans read as predicates; functions are verbs; one casing convention) | (a) `allowUserCreate()` returns a boolean but reads as a command. (b) A function is named in SCREAMING_CASE, and the same identifier is a string constant in a second helper file. A reader cannot tell which one a spec imports. (c) The concept is spelled `underage` in the union literals and `underAge` in labels, message key and the action helper | Small readability cost; (b) is the one most likely to cause a wrong import | (a) rename to `isUserCreateAllowed` (or `isInsideRegistration`). (b) rename the function `adultDateOfBirth()` and keep the constant name for the string. (c) pick one spelling for the literals and the identifiers (`underAge` for identifiers, and either keep `"underage"` as the wire literal or use `"under_age"`, but say which in the type's comment) |
| STD-05 | Minor | `README.md:81-92` ("Seed and the demo accounts"); PR checklist "Docs / config updated" | §8 (README/config docs updated when behaviour or configuration changed); `CLAUDE.md` §3 documentation rule | The seed now also writes a `profile` row for each demo account (constant date `1990-01-01`, `skipDuplicates`, never overwritten, also back-filled for accounts seeded before the table existed). The README section still says only that the seed creates two accounts, and "A second run changes nothing" is now true only because of `skipDuplicates`. The Dev Record ticks the docs box | The next person running `db:seed` against a fresh database sees an extra table change that the README does not mention | Add one sentence to that section: "Each demo account also gets an adult `profile` row (date of birth 1990-01-01, synthetic); an existing profile is never changed." Route to the solution-architect: the §10 source tree names neither `lib/age.ts` nor `server/auth/registration.ts` (same gap as NUT-17 STD-07; `server/auth/` covers the second, `lib/` lists names selectively) |
| STD-06 | Info | `tests/integration/age-gate.test.ts:14`, `:88-90`; `e2e/nut-19-age-gate.spec.ts:21-51` (`indiaToday`, `yearsBefore`, `isLeap`, `nextDay`, literal `"Asia/Kolkata"`); `src/server/auth/registration.ts:75` and `prisma/seed/demo-accounts.ts:193` (`` new Date(`${day}T00:00:00.000Z`) ``) | §1 (DRY, rule of three); §10 TypeScript (no `as` cast except on validated data) | (a) The test copies the `GlobalWithDb` type and `globalThis as GlobalWithDb` cast that `tests/integration/auth-harness.ts:14,57` already has (about nine copies in the repo; `src/server/db.ts:23` explains the cast). (b) The e2e spec defines its own date helpers although `e2e/support/auth.ts` has `dateOfBirthYearsAgo`, and spells the zone instead of using `DEFAULT_TIME_ZONE`. (c) The "midnight UTC of a typed day" conversion is written twice | Two copies are below the rule of three; the casts are in test code and follow an established, explained pattern | Optional: a `disconnectAppDb()` helper in `auth-harness.ts`; move the spec's date helpers to `e2e/support/` when a second spec needs them; a `dateOnly(day)` helper in `src/lib/dates.ts` if a third use appears |
| STD-07 | Info | branch history (94 commits since the merge base; e.g. `59a7868 WIP: feat(profile)...`, `2351c7e WIP: test(e2e)...`, `ddf1117 merge: origin/master ...`) | §9 (branch name; Conventional Commits with story ID; one logical change per commit; no unrelated changes) | The branch name `feat/NUT-19-age-gate` and the PR title `NUT-19: ...` are correct, and the story commits are `type(scope): ... [NUT-19]`. Three subjects start with `WIP:` and the merge commits use `merge:`, neither a Conventional Commits type. The branch also carries the DEF-021 fix (`RegisterLoginLink`, `keepFocusOnPress`), NUT-17 test edits, and QA's `docs/07-qa/NUT-19-test-cases.md`; all are listed in the Dev Record, none is hidden | None, because the PR is squash-merged and only the title lands. A reader of the squash sees the DEF-021 change inside an age-gate commit | Keep the squash title as is. Optional: name DEF-021 (NUT-94) in the squash body so the history shows why `register-login-link.tsx` and `keep-focus-on-press.ts` arrived with this story |
| STD-08 | Info | `src/components/auth/auth-outcome.ts:77-94` and `use-register-form.ts:58-64` | §1 (readability, no magic values); cross-reference reviewer-quality | `outcomeOf(await settle(...), REGISTER_FIELDS, undefined, labels.underAge)` passes a positional `undefined` to reach the fourth parameter, and `refusalOutcome` recognises the block by comparing the first `dateOfBirth` message with the localised text. It works and is tested; the string comparison and the positional `undefined` are the readability cost | None now. A reworded message in `en.json` keeps working because both sides read the same file; a second 18+-like block message would not | Optional: `outcomeOf(settled, fields, { credentialsCode, underAge })` as an options object. Whether the block should be a typed code instead of text matching is a design question for reviewer-quality |
| STD-09 | Info (praise) | `src/server/auth/registration.ts`; `src/lib/age.ts`; `src/actions/auth.ts:75-102`; `prisma/migrations/20261213051221_profile/migration.sql`; `prisma/seed/demo-accounts.ts` | §3, §4, §5, §8, §10 | Good practice worth keeping: the registration context is an `AsyncLocalStorage`, so it cannot be reached from a request body, and the age rule is re-checked at three layers (action, service, `runAsAdultRegistration`) with the reason written down; `profile write failed` carries no cause and no message so a Prisma error cannot quote the date of birth; `age.ts` is pure, takes `today` as an argument, fails closed, and holds no message text; all strings are in `en.json`; `submittedDateOfBirth` uses `Reflect.get` instead of a cast; the migration follows §10 SQL naming (`profile`, `fk_profile_app_user`, `ON DELETE CASCADE`, nullable or defaulted columns, `DATE` for the birthday) and says why in the model comment; the seed is idempotent and never overwrites; no log call touches the date, and a source-scan test pins that. Comments explain why throughout | | |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`tests/integration/age-gate.test.ts:69-70`)
```ts
const rows = await database.db.$queryRaw<{ dob: string }[]>(
  Prisma.sql`SELECT p.date_of_birth::text AS dob FROM profile p JOIN app_user u ON u.id = p.user_id WHERE u.email = ${email}`,
);
```
**Suggested**
```ts
const row = await database.db.profile.findFirst({
  where: { user: { email } },
  select: { dateOfBirth: true },
});
const dob = row?.dateOfBirth.toISOString().slice(0, 10); // a `date` column comes back as UTC midnight
```
Row counts: `await Promise.all([database.db.appUser.count(), database.db.profile.count(), database.db.authAccount.count(), database.db.authSession.count(), database.db.authVerification.count()])`. Keep the `xmin` query raw with the comment `// xmin is not in the Prisma model`.

### STD-02
**Current** (`auth-service.ts`, the last block of `registerUser`)
```ts
try {
  await runAsAdultRegistration(input.dateOfBirth, today, () => getAuth().api.signUpEmail({ body: { ... } }));
  return { ok: true };
} catch (error) { ... }
```
**Suggested**: move this block, unchanged, into `async function createAccount(input: RegisterInput, today: string): Promise<RegisterOutcome>` and end `registerUser` with `return createAccount(input, today);`.

### STD-04
`allowUserCreate` is used once (`registration.ts:122`) and exported. Renaming to `isUserCreateAllowed` touches one call site.
</details>

## Previous Findings (re-review only)
Not applicable (round 1). The NUT-17 findings carried by the merge were checked where they touch this diff: STD-09 (raw SQL) is repeated here as STD-01; STD-14 (`RegisterForm` length) is the origin of the inline justification that STD-02 asks to correct; STD-15 (QA file size) is noted in STD-03.

## Issues for other roles
- **solution-architect:** §10 source tree does not name `lib/age.ts` or `server/auth/registration.ts` (STD-05). Decide whether §10 SQL gets a fourth allowed case for test row-state assertions (STD-01).
- **qa-engineer:** the one-line change to NUT-18 AC8-01 and the NUT-17 spec edits are in QA-owned files; file sizes in STD-03.
- **reviewer-quality:** text matching of the localised block message in `auth-outcome.ts` (STD-08). Security items here are hygiene only; the in-depth review is reviewer-security's.

## Hand-off
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 5, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-19/standards.md` (not committed; the orchestrator commits)
- Jira / GitHub updates: summary comment on PR #80; hand-off comment on Jira NUT-19
- Open questions: none
- Risks raised: none
- Recommended next agent: orchestrator, to consolidate with the quality, performance and security reviews and QA. The five Minor items are one cheap developer pass and none blocks the story gate
