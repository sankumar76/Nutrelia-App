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
