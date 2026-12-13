# Review Report — NUT-17 (STORY-02.01) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-17-register` (PR #63; base `c979b6c`) |
| Commit reviewed | `a0380cd` |
| Date | 2026-12-12 |
| **Verdict** | **REQUEST CHANGES** (1 Major) |

## Summary
The change follows the architecture well: the layering is respected (page → action → service → `server/auth`), the action is thin and re-validates with the same schema, no `/api/auth/*` route is mounted, all strings come from `en.json`, new dependencies are exact-pinned and approved in architecture §11, and the new ESLint guards come with probes. Lint, Prettier and `tsc` are clean. The one finding that must be fixed before merge is the size and complexity of `RegisterForm` / `onValid` (Coding Standards §1). The other findings are Minor or Info and are mostly cheap: three copies of the username and password rules, a stale README env snippet, two unvalidated `as` casts, and a few size or comment issues.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 8 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint .` | 0 errors, 0 warnings |
| Format | `npx prettier --check .` | "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit --incremental false` | 0 errors |
| Size and complexity (not enforced by ESLint here) | read-only script over the changed `src`, `scripts` files, TypeScript AST, thresholds from §1 (40 lines, complexity 10, `??`/`||`/`&&`/ternary/catch counted) | 8 functions over a threshold; see STD-01 and STD-03 |
| File size | `wc -l` over changed `.ts/.tsx/.mjs` | 1 file over 400 lines (STD-04) |
| Dead code, debug, TODO, `any`, `eslint-disable` | grep over the diff | none, except the unused exports in STD-02 and a `console.log` in `scripts/check-build-trace.ts:92` (a CLI success line, acceptable) |
| Secrets / dependencies | read `package.json` diff, `.env.example`, `playwright.config.ts`, `tests/support/auth-secret.ts` | no real secret; `better-auth` 1.7.30 and `@node-rs/argon2` 2.2.2 are exact-pinned and approved (arch §11). `gitleaks` / Semgrep not run here (CI) |

Not run, by instruction: build and e2e.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `src/components/auth/register-form.tsx:46-184` (`RegisterForm`), `:76-104` (`onValid`) | Coding Standards §1 (functions ≤ 40 lines, complexity ≤ 10, "justify exceptions inline"); §3 (no logic in UI components) | `RegisterForm` is 139 lines. `onValid` has a cyclomatic complexity of about 14 (try/catch, `result === undefined \|\| result.ok`, `code === "VALIDATION" && fieldErrors !== undefined`, a loop with `\|\|`, `??=`, `??` chain, ternary). It maps a `Result` to RHF errors, summary state and focus in one function. No inline justification. | Hardest-to-read code in the story and the place AC-2, AC-5, AC-6 and AC-10 focus rules live. A change for NUT-18/19 (DOB field) or the S2 consent checkbox lands here. | Move the mapping out of the component: a pure `applyRefusal(result, { setError, setFocus }) → Summary` (or a `useRegisterForm` hook) in `register-form-state.ts`, with its own unit tests. Move the summary `Alert` into `RegisterErrorSummary` (a component). Target: `onValid` ≤ 10, each function ≤ 40 lines. See notes. |
| STD-02 | Minor | `src/lib/contracts/auth.ts:24`; `src/lib/contracts/auth-fields.ts:6-9`; `src/server/auth/auth.ts:18-23`; `src/lib/password-strength.ts:16` | §1 (no magic numbers; DRY at three copies), §2 (consistent names), §1 dead code | The username and password rules exist three times. (1) `auth-fields.ts` has `USERNAME_MIN_LENGTH`/`USERNAME_MAX_LENGTH` (3, 20). They are **never used**. (2) The Zod schema repeats the literal `{3,20}` in a regex. (3) `server/auth/auth.ts` defines `MIN_USERNAME_LENGTH`, `MAX_USERNAME_LENGTH`, `USERNAME_PATTERN`, `MIN_PASSWORD_LENGTH`, `MAX_PASSWORD_LENGTH` with the word order reversed (`MIN_USERNAME_…` vs `USERNAME_MIN_…`). The three exports in `auth.ts` are used only inside that file. `LENGTH_FAIR = 8` in `password-strength.ts` is a fourth copy of the password minimum. | The Better Auth config and the Zod contract can drift apart (for example if the User ID rule changes in S2). Dead exports mislead readers. | Keep one source: `auth-fields.ts` holds the lengths and `USERNAME_PATTERN`. Build the schema regex from them (`new RegExp(\`^[A-Za-z0-9_]{${MIN},${MAX}}$\`)` or `.min().max().regex(USERNAME_PATTERN)`), import them in `server/auth/auth.ts`, and remove the local copies and the unused exports. Let `LENGTH_FAIR` reuse `PASSWORD_MIN_LENGTH`. |
| STD-03 | Minor | `src/server/auth/auth.ts:25-116` (`createAuth`, 92 lines); `src/lib/safe-next.ts:20-31` (`safeNextPath`, complexity 11); `src/server/services/auth-service.ts:50-68` (`classifyFailure`, complexity 11) | §1 (size and complexity limits, "justify exceptions inline") | Three further functions are over the thresholds with no inline justification. `createAuth` is one declarative options object, so the length is defensible. The two complexity-11 functions are one condition over the limit. | Low: each reads well. The standard asks for the exception to be stated. | `createAuth`: add one comment line "declarative option object, exceeds the 40-line guideline by design" or split into `userOptions()`, `sessionOptions()`, `advancedOptions()`. `safeNextPath`: fold the two `startsWith` tests into one named predicate (`isSingleSlashPath`). `classifyFailure`: extract the `WRITE_FAILED_CODES` branch into `resolveWriteFailure(input)`. |
| STD-04 | Minor | `e2e/nut-17-register.spec.ts` (413 lines) | §1 (files ≤ 400 lines) | The new spec is 13 lines over. The NUT-15 specs were split earlier for the same reason (commit `a098592`). | Convention only. | Move the AC-10 keyboard/a11y block into `e2e/nut-17-register-a11y.spec.ts`. |
| STD-05 | Minor | `scripts/check-build-trace.ts:70`; `e2e/support/auth.ts:33-35` | §10 TypeScript ("no `as` casts except on validated data; validate external input with Zod") | `JSON.parse(...) as TraceFile` and `JSON.parse(...) as { cookies: ... }` cast unvalidated file content. The `as` in `zod-form-resolver.ts:66` is different: it has a justification comment and is acceptable. | A changed Next.js trace format or a corrupt auth-state file gives a confusing `undefined` error instead of a clear message. The check script is the guard for AC-3, so it should fail loudly. | Narrow with a small type guard (`isTraceFile(value: unknown): value is TraceFile`) and throw a message that names the file. The same for the auth state. Zod is allowed in scripts through `../src/lib/zod-config.ts`. |
| STD-06 | Minor | `README.md:27-33` | §8 (README/config docs updated when configuration changes) | The "Put these in `.env.local`" block lists the required variables but not `BETTER_AUTH_SECRET`, which is now required and checked at boot. A developer following the README gets a start-up failure. `.env.example` is correct. | Onboarding friction. | Add `BETTER_AUTH_SECRET=<32+ random chars, e.g. openssl rand -hex 32>` to the block, with the same note as `.env.example`. |
| STD-07 | Minor | `docs/04-architecture/architecture.md` §10 tree (about lines 944-1000); `README.md` Layout | §8, §3 (source tree is the reference) | New files are not in the §10 tree: `src/lib/safe-next.ts`, `src/lib/password-strength.ts` (named in §7 only), `src/lib/zod-surface.ts`, `src/config/traced-files.ts`, `scripts/check-build-trace.ts` (the `scripts/` line lists only `vercel-build.ts`), and the `x-pathname` request header in `proxy.ts`. v1.0.8 updated the tree only for `zod-form-resolver`. | The reference tree drifts from the code (the team fixed this class of drift in v1.0.7, STD-05). | Architect (the owner of the file) adds the lines; developer lists them in the PR. Cross-reference only, not a code change. |
| STD-08 | Minor | `tests/lint/vendor-imports.test.ts:9-10`; `eslint.config.mjs:49-51`; PR #63 Dev Record | §8 (comments explain why), §9 (accurate record) | (a) The header comment became "Guard for the single-entry-point imports (also zod, below) (architecture …): `sonner` only …, `cn` … only …". It is double-parenthesised and still does not state the zod rule. (b) The new `zod` paragraph in the `eslint.config.mjs` comment has two lines of about 150 characters. (c) The Dev Record says "Updated one existing probe in `tests/lint/vendor-imports.test.ts` (the alias no longer allowed in `src/components`; the case moved to `src/server`)". The diff shows no existing probe changed: only the header line was edited and a new `describe("zod single entry point …")` was added (its `src/server/probe.ts` case carries the comment). `origin/master` has no zod probe in `tests/lint`. | The record misleads the next reviewer who looks for the changed probe. | Rewrite the header as "Guard for the single-entry-point imports: `sonner` only through `ui/sonner.tsx`, `cn` and `cn/config` only through `lib/utils.ts`, `zod` only through `lib/zod-config.ts` (architecture sections 8 and 10; NUT-14 QLT-05, SEC-01; NUT-17)." Wrap the ESLint comment at 100 columns. Correct the Dev Record sentence ("added a zod probe"). |
| STD-09 | Minor | `tests/integration/auth-register.test.ts:44-46` (`SELECT *`), `:44-160` (raw SQL on `app_user`, `auth_session`, `auth_account`) | §10 SQL ("Prisma queries by default"; raw SQL only for trigram search, `SELECT 1`, or test-harness catalogue queries and DDL; "No `SELECT *`; explicit column lists") | The test reads application tables through `$queryRaw` and uses `SELECT *`. Every query is parameterised (`Prisma.sql`), so it is safe. It is not one of the three allowed raw-SQL cases. `tests/integration/seed.test.ts` and `migrations.test.ts` set the precedent, so the Minor severity. | Convention drift: raw SQL grows in test code. | Use `database.db.appUser.findUnique({ where: { email }, select: {...} })`, `authAccount.findMany`, and `appUser.count()`. Where a column outside the Prisma model is needed, list the columns. If the team accepts raw SQL for state assertions, add one line to §10 SQL (master/architect decision). |
| STD-10 | Info | `playwright.config.ts:11-15` (`E2E_AUTH_SECRET`), `tests/support/auth-secret.ts:5` (`TEST_AUTH_SECRET`) | §5 (secrets never committed), §1 (DRY) | Two near-identical, clearly labelled test-only values, one for e2e, one for Vitest. No real secret. CI generates its own masked value (good). Gitleaks' generic rule may match `…SECRET = "…"`. | None now. | Reuse one constant if the config can import it (`playwright.config.ts` already imports from `e2e/`). Confirm Gitleaks passes in CI, or add a path allow-list entry. In-depth secret review: reviewer-security. |
| STD-11 | Info | `src/server/log/log-event.ts:17-19` | §4 (structured logs with correlation/request IDs) | Good: `LogFields` allows only `code`, `reason`, `status`, so an email or password cannot be logged by mistake, and no PII is logged anywhere in the diff. A request ID is not in the line yet. | The logger story (NFR-13, STORY-01.08) is expected to add it. | Make sure STORY-01.08 swaps `logError` for the shared logger and keeps the closed `LogFields` shape. |
| STD-12 | Info | `git log origin/master..a0380cd` | §9 (Conventional Commits with story ID) | Commits use `type(scope): … [NUT-17]`, and the branch name is `feat/NUT-17-register`. Four subjects use the type `merge:` (`cd51705`, `76a6e9e`, `793131b`, `a921eed`), which is not a Conventional Commits type, and the NUT-15 commits inherited through merges carry `[NUT-15]`. | None: the PR is squash-merged, so only the PR title lands (`NUT-17: Register with password rules and strength meter`, correct). | Keep the squash title as is. |
| STD-13 | Info (praise) | `src/server/auth/auth.ts`, `src/actions/auth.ts`, `src/lib/zod-form-resolver.ts`, `eslint.config.mjs` + `tests/lint/client-zod-free.test.ts`, `src/server/auth/origins.ts` | §3, §5, §10 | Good practice worth keeping: the thin action with an exhaustive `never` switch; the body built field by field; `server-only` on every server module; `Reflect.get` instead of a cast on the error body; the fail-closed list loader with comments on the tracing trick; the closed-set `logError`; the lazy-schema resolver with the failure path documented; lint rules with probes for each architecture rule; `origins.ts` as a pure, unit-tested module that drops malformed hosts instead of repairing them. Comments explain *why* throughout. | — | — |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`register-form.tsx:76-104`, abridged)
```tsx
async function onValid(values: RegisterInput): Promise<void> {
  setSummary(null);
  let result: Result<never> | undefined;
  try { result = await registerAction(values); } catch { result = undefined; setSummary("internal"); }
  if (result === undefined || result.ok) return;
  const { code, fieldErrors } = result.error;
  if (code === "VALIDATION" && fieldErrors !== undefined) {
    let first: RegisterField | undefined;
    for (const [name, messages] of Object.entries(fieldErrors)) { /* setError, first ??= name */ }
    setSummary("fields");
    const firstInOrder = REGISTER_FIELDS.find((field) => fieldErrors[field] !== undefined);
    setFocus(firstInOrder ?? first ?? "username");
    return;
  }
  setSummary(code === "CONFLICT" ? "conflict" : "internal");
  if (code !== "CONFLICT") submitRef.current?.focus();
}
```
**Suggested**: split a pure part that decides, from the part that touches RHF:
```ts
// register-form-outcome.ts (pure, unit-tested without React)
export type Outcome =
  | { kind: "fields"; errors: ReadonlyArray<readonly [RegisterField, string]>; focus: RegisterField }
  | { kind: "conflict" }
  | { kind: "internal" };

export function outcomeOf(result: Result<never> | undefined): Outcome | undefined { /* ≤ 10 */ }
```
`onValid` then becomes: call the action, `outcomeOf`, apply (`setError` per entry, `setSummary`, one focus call). The `first ??=` bookkeeping (lines 90 and 95) is redundant: any key that passes `isRegisterField` is also found by `REGISTER_FIELDS.find` on line 98, so `firstInOrder ?? "username"` gives the same focus target. The `Alert` block (lines 123-143) becomes `<RegisterErrorSummary … />`.

### STD-02
**Suggested**
```ts
// auth-fields.ts
export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;
// auth.ts (contract)
const username = z.string({ error: "usernameInvalid" })
  .min(USERNAME_MIN_LENGTH, { error: "usernameInvalid" })
  .max(USERNAME_MAX_LENGTH, { error: "usernameInvalid" })
  .regex(USERNAME_PATTERN, { error: "usernameInvalid" });
// server/auth/auth.ts
import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH, USERNAME_PATTERN, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/contracts/auth-fields";
```
(`auth-fields.ts` is Zod-free, so the server import costs nothing.) Keep a unit test that Better Auth's `minUsernameLength` equals the contract value.

</details>

## Previous Findings (re-review only)
n/a (round 1).

## Issues for other roles
- **solution-architect:** update the §10 tree and the `scripts/` line (STD-07).
- **reviewer-security (cross-reference):** secret-like test constants (STD-10); the cookie, origin and `reactMaxHeadersLength` details are theirs. I did not duplicate them.
- **qa-engineer:** the Firefox-only race in `e2e/nut-15-qa-no-sideways-scroll.spec.ts:125` named in the Dev Record follow-ups is a QA-owned spec; no standards finding.

## Hand-off
- Status: COMPLETE
- Verdict: REQUEST CHANGES — Blocker 0, Critical 0, Major 1, Minor 8, Info 4
- Artefacts written/updated: `docs/06-reviews/NUT-17/standards.md` (not committed, as instructed)
- Jira / GitHub updates: Jira NUT-17 hand-off comment (see the run summary); no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new (STD-01 is a maintainability risk on the form NUT-19 and the S2 consent story will extend)
- Recommended next agent: orchestrator — consolidate the four reports; developer fixes STD-01 and, in the same pass, the cheap Minor items (STD-02, 05, 06, 08)

---

## Round 2 (8dcf9e3)

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta review) |
| Range reviewed | `a0380cd..8dcf9e3`: the developer's commits `c13726e`…`ba67c71`, `25553fa` (DEF-019), `e9d1154`, `8dcf9e3`; the NUT-13 merge only where the developer changed it (`env-schema.ts`, `email-sender.ts`, `resend-adapter.ts`, `zod-surface.ts`, `zod-config.test.ts`); QA merge content only for size and convention |
| Date | 2026-12-13 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major; 4 Minor, 5 Info) |

### Summary
The Major finding is cleared. `onValid` went from complexity about 14 to a 7-line function, the Result-to-form mapping is a pure, branch-tested module (`register-outcome.ts`), the alert is its own component, and every behaviour sits in `use-register-form.ts`. Of the other eight round 1 findings, six are verified fixed, one is partially fixed (STD-09: one raw `table::text` scan stays and its precedent is not the one cited), and one is the architecture tree (STD-07), routed to the architect as instructed and not held against the verdict. Two new Minor items came from the fixes themselves: `RegisterForm` is still 62 lines against the 40-line limit with no inline justification (and the Dev Record says all functions are under 40), and the merged QA suites are over the 400-line file limit. Lint, Prettier and `tsc` are clean on `8dcf9e3`.

### Checks Run (on `8dcf9e3`)
| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint .` | exit 0, no output |
| Format | `npx prettier --check .` | "All matched files use Prettier code style!" |
| Type-check | `npx tsc --noEmit --incremental false` | 0 errors |
| Size and complexity | read-only TypeScript-AST script over the changed `src`, `scripts`, `e2e/support` files (40 lines, complexity 10; `??`, `\|\|`, `&&`, ternary, `catch`, `case` counted; `describe` callbacks in test files not counted, as in round 1) | `RegisterForm` 62 lines (cc 4); `createAuth` 92 lines (cc 1, justified inline); every other function within both limits. `safeNextPath`, `classifyFailure`, `registerUser`, `onValid`, `useRegisterForm` are now within limits |
| File size | `wc -l` over `.ts/.tsx/.mjs` changed since `a0380cd` | the two developer specs are 356 and 134 lines; three NUT-17 QA files and six NUT-13/NUT-14 acceptance/e2e files are over 400 (STD-15) |
| Dead code, debug, TODO, `any`, `eslint-disable`, `@ts-ignore` | grep over the added lines of `a0380cd..399f9e6` | none |
| Secrets / dependencies | read the diff of `env-schema.ts`, `e2e/support/next-server.ts`, `README.md` | only placeholders (`BETTER_AUTH_SECRET=` empty in the README); no new dependency since round 1. `gitleaks` / Semgrep not run here (CI) |

Not run, by instruction: build, e2e, unit tests.

### Previous Findings
| ID | Round 1 severity | Round 2 status | Evidence |
|----|------------------|----------------|----------|
| STD-01 | Major | **Fixed** (the Major cause); a size residual is tracked as STD-14 | `src/components/auth/use-register-form.ts:113-119` `onValid` is 7 lines with no branches; the mapping lives in `register-outcome.ts:65-82` (`refusalOutcome`, `outcomeOf`, each under 10 branches, pure, no React); the alert is `register-error-summary.tsx:27-50`; `showOutcome` (`use-register-form.ts:72-89`) is the only place that touches react-hook-form. `register-outcome.test.ts` (102 lines) covers every branch. The redundant `first ??=` bookkeeping is gone. The component is still 62 lines: see STD-14 |
| STD-02 | Minor | **Verified fixed** | One source: `src/lib/contracts/auth-fields.ts:8-13` (lengths, `USERNAME_PATTERN`). Read from it by `contracts/auth.ts:25-45` (`.min().max().regex(USERNAME_PATTERN)`), `server/auth/auth.ts:8-14,113-115` (`minUsernameLength`, `maxUsernameLength`, `usernameValidator`, `minPasswordLength`, `maxPasswordLength`) and `password-strength.ts:18` (`LENGTH_FAIR = PASSWORD_MIN_LENGTH`). The local `MIN_*`/`MAX_*` copies and the unused exports are gone (grep over `src scripts e2e tests`). `password-strength.ts` imports the Zod-free half, so the client-zod-free guard holds |
| STD-03 | Minor | **Verified fixed** | `auth-service.ts:50-63` `resolveWriteFailure` extracted, `classifyFailure` now within complexity 10; `safe-next.ts:18-21` `isSingleSlashPath` extracted, `safeNextPath` within limits; `server/auth/auth.ts:25-28` carries the inline justification for `createAuth` (one declarative option object; splitting would hide the inferred extra-field types behind casts). I accept it as the "justify exceptions inline" case of §1 |
| STD-04 | Minor | **Verified fixed** | `e2e/nut-17-register.spec.ts` 356 lines, new `e2e/nut-17-register-a11y.spec.ts` 134 lines, both under 400. Leftovers from the split are Info (STD-16) |
| STD-05 | Minor | **Verified fixed** | `scripts/check-build-trace.ts:13-30` `isTraceFile` type guard and `readTraceFile` that names the file in its error, used at `:89`; `e2e/support/auth.ts:28-40` `savedCookies()` checks the shape with `Reflect.get` and names `AUTH_STATE_PATH` in its error; both `as` casts are gone. `tests/scripts/check-build-trace.test.ts` (+29 lines) covers it |
| STD-06 | Minor | **Verified fixed** | `README.md:33-35` has `BETTER_AUTH_SECRET=` (empty, with "at least 32 random characters ... `openssl rand -hex 32` ... Never commit a real value") in the `.env.local` block |
| STD-07 | Minor | **Not fixed, routed to solution-architect (not held against the verdict)** | `docs/04-architecture/architecture.md` is unchanged since v1.0.8 (`5d404a7`). The §10 tree still lacks `src/lib/safe-next.ts`, `password-strength.ts`, `zod-surface.ts`, `src/config/traced-files.ts`, `scripts/check-build-trace.ts` and the `x-pathname` header; the round 1 refactor adds `components/auth/use-register-form.ts`, `register-outcome.ts`, `register-error-summary.tsx`. The NUT-13 files in `src/server/email/` should be checked in the same pass |
| STD-08 | Minor | **Verified fixed** | `tests/lint/vendor-imports.test.ts:9-11` header now lists all three single-entry points; `eslint.config.mjs:49-52` zod paragraph wrapped at 100 columns; the PR Dev Record now says "Added a zod probe ... and moved its `@/lib/zod-config` alias case from `src/components` to `src/server`". Against `origin/master` the whole zod `describe` is new (a `git diff c979b6c` shows it as an addition), so "moved" is branch-history wording, not a misstatement of the final diff |
| STD-09 | Minor | **Partially fixed** | `SELECT *` and the four raw state reads are gone: `tests/integration/auth-register.test.ts:26-59` reads through Prisma with a listed `USER_COLUMNS` (`findUnique`, `findFirst`, `findMany`, `count`). One raw query remains at `:123-129` (a `table::text LIKE` scan of four tables), now with a comment citing `seed.test.ts` and `migrations.test.ts` as precedent. Those two files use raw SQL for DDL and catalogue queries (§10 SQL case (c)); a row-content scan is not that case, so the cited precedent does not apply. Still `Prisma.sql`-parameterised, so safe. Residual Minor, cheap: see the fix below |
| STD-10 | Info | Unchanged | `e2e/support/next-server.ts:3,35` now reuses `E2E_AUTH_SECRET` from `playwright.config.ts`, so e2e has one constant; the Vitest `TEST_AUTH_SECRET` is a second. Both are labelled test-only. Confirm Gitleaks in CI |
| STD-11 | Info | Unchanged | Not in the scope of this fix list |
| STD-12 | Info | Unchanged, good | New developer commits are `type(scope): ... [NUT-17]`; merge commits keep the `merge:` prefix; squash title governs |
| STD-13 | Info (praise) | Still holds | See also the praise under "New findings" |

### New findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-14 | Minor | `src/components/auth/register-form.tsx:21-82` (`RegisterForm`, 62 lines, complexity 4); PR #63 Dev Record "Round 1 review fixes", A3 row | Coding Standards §1 (functions ≤ 40 lines, "justify exceptions inline"); §9 (the record must be accurate) | The refactor removed the complexity (the cause of STD-01), but `RegisterForm` is still 22 lines over the limit with no justification, and DEF-019 added the 19-line press handler comment inside it. The Dev Record says "`RegisterForm` is now 67 lines ... all functions under 40 lines"; the measured size is 62 lines, and the claim of all functions under 40 does not hold for this one. The body is declarative JSX, so the risk is low | The next field (date of birth, NUT-19; consent checkbox, S2) lands in this same function and pushes it further over | Extract the submit button with its DEF-019 comment into `RegisterSubmitButton({ busy, labels, buttonRef })` (about 30 lines); `RegisterForm` then drops to about 35 lines. Or add one comment line above it: "declarative form markup, over the 40-line guideline by design". Correct the Dev Record sentence either way |
| STD-15 | Minor | `e2e/nut-17-qa-journey.spec.ts` (604 lines); `tests/acceptance/nut-17/ac1-ac9-integration.test.ts` (826); `tests/acceptance/nut-17/ac2-ac3-ac4-rules.test.ts` (403). Also over 400 and merged from master: `e2e/nut-13-qa-gate.spec.ts` (449), `e2e/nut-13-qa-page.spec.ts` (469), `e2e/nut-14-qa-tokens-theme.spec.ts` (656), `tests/acceptance/nut-13/ac1-ac3-ac6-sender.test.ts` (614), `.../db-outbox.test.ts` (622), `tests/acceptance/nut-14/ac3-components.test.ts` (423) | §1 (files ≤ 400 lines, justify exceptions inline); precedent: the NUT-15 specs were split at 400 (`a098592`) and the developer split STD-04 for the same reason | QA-authored suites merged into the story branch exceed the file limit. The three NUT-17 files are new in this PR; the six others were already merged on master, so only the NUT-17 ones are in scope here | Convention only, in test code. QA owns the files, so the developer must not split them in this pass | qa-engineer: split by AC group (for example `ac1-ac9-integration` into `ac1-ac2-...` and `ac5-ac9-...`) in the next QA touch, or add a one-line header comment stating the exception. Not a merge condition. Master may record it as accepted |
| STD-16 | Info | `e2e/nut-17-register.spec.ts:16-18` (a 133-character comment line, ragged wrap left by the split); `:20-25` and `e2e/nut-17-register-a11y.spec.ts:16-23` (`t`, `DIARY_URL`, `submit` written twice) | §8 (comments), §1 (DRY: rule of three not reached) | The header comment of the split spec still names the a11y spec in the middle of a sentence, and runs past the 100-column width Prettier uses for code. Three small helpers are duplicated across the two specs | None | Re-wrap the comment at 100 columns. Optional: move `submit` and `DIARY_URL` into `e2e/support/auth.ts` when a third spec needs them |
| STD-17 | Info (praise) | `src/components/auth/register-outcome.ts`, `use-register-form.ts`, `register-error-summary.tsx`; `src/server/auth/auth.ts:25-28`; `register-form.tsx:62-66` | §1, §3, §8 | Good practice: a pure `Outcome` union with an exhaustive mapping and `settle()` so a rejection never escapes the submit handler; one hook with three small named helpers (`useRegisterResolver`, `useFocusAfterRefusal`, `showOutcome`) each with a "why" comment citing the UX or QLT reference; the `createAuth` exception justified in one place; the DEF-019 comment says what happened, why the fix works and what stays unchanged. The zod surface grew by exactly the three names (`looseObject`, `record`, `unknown`) that NUT-13's `resend-adapter.ts` uses, `zod-config.test.ts` pins the list, and the three NUT-13 files that imported `zod` directly now go through `@/lib/zod-config` as the lint rule requires | | |

### Suggested fix for STD-09 (residual)
Replace the raw scan with a Prisma read that serialises the rows, so the test needs no raw SQL and no precedent:
```ts
const rows = await Promise.all([
  database.db.appUser.findMany(),
  database.db.authAccount.findMany(),
  database.db.authSession.findMany(),
  database.db.authVerification.findMany(),
]);
expect(JSON.stringify(rows)).not.toContain(data.password);
```
(`JSON.stringify` of a `Date` is fine; there is no `BigInt` column.) If the team prefers to keep `table::text`, add one line to §10 SQL naming "test-harness row-content scans" as a fourth allowed case (master/architect decision) and fix the comment so it no longer cites the DDL files.

### Counts after round 2
| Severity | Open |
|----------|------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 4 (STD-07 routed, STD-09 residual, STD-14, STD-15 QA-owned) |
| Info | 5 (STD-10, STD-11, STD-12, STD-16, STD-17 praise; STD-13 praise carried) |

### Issues for other roles
- **solution-architect:** STD-07, now also the three `components/auth` files from the round 1 refactor and the NUT-13 `src/server/email/` files (confirm they are in the §10 tree).
- **qa-engineer:** STD-15 (file size of the three NUT-17 QA suites); STD-16 is a developer-owned comment.
- **master:** STD-15 may be recorded as accepted at the story gate; STD-14 and STD-09 are one-line changes the developer can take with any later push, but neither blocks.

### Hand-off (round 2)
- Status: COMPLETE
- Verdict: APPROVE WITH COMMENTS. Blocker 0, Critical 0, Major 0, Minor 4, Info 5
- Artefacts written/updated: `docs/06-reviews/NUT-17/standards.md` (Round 2 section appended)
- Jira / GitHub updates: Jira NUT-17 comment with the verdict; no GitHub post (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator, to fold this verdict into the round 2 consolidation and the story gate
