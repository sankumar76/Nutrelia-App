# Review Report — NUT-13 (STORY-01.03 Email transport config) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-13-email-transport` (PR #48) |
| Commit reviewed | `a1ae841` |
| Date | 2026-12-12 |
| **Verdict** | **REQUEST CHANGES** |

## Summary
The change follows the architecture layering (`server/email` port and adapters, repository behind a service, `components/dev` used only by the dev page), validates every boundary with Zod, never logs addresses, bodies or keys, and documents the new behaviour in the README. It also adds no dependency beyond the pre-approved, exact-pinned `resend`. Two rule-book violations should be fixed before merge, because both are cheap now and expensive later: the new index name breaks the `idx_<table>_<columns>` convention in a migration that can never be edited once merged, and this first repository sets the pattern of Prisma reads without an explicit `select`. The rest is Minor or Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 2 |
| Minor | 6 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| ESLint (whole worktree) | `npx eslint .` in `wt-nut13-dev` | 5 errors, **all in QA's untracked, uncommitted `tests/acceptance/nut-13/*`** (not in the PR diff). Zero errors in files of the PR. |
| ESLint, PR files only, with extra `complexity` (10) and `max-lines-per-function` (40) rules (read-only) | `npx eslint <files changed in PR>` | 0 errors. Complexity: no function above 10. One production function above 40 lines (STD-03). Longer functions are only test `describe` blocks (not flagged). |
| Prettier | `npx prettier --check .` and on PR files | PR files clean. The only warning is QA's untracked `tests/acceptance/nut-13/ac1-ac3-ac6-sender.test.ts`. |
| Type-check | `npx tsc --noEmit --incremental false` | 1 error, in QA's untracked `tests/acceptance/nut-13/ac7-ac9-env.test.ts(41,15)` (TS2783). No error in PR files. |
| CI on `a1ae841` | per Dev Record and orchestrator brief (run 48941884111) | green (quality, security, e2e). Not re-run by this reviewer. |
| Secret scan, dependency audit | not run locally | CI Gitleaks, `npm audit` and Semgrep are green per the security review; see the security report. |
| `.env.example` | not reviewed | `git diff` on this file is blocked by a deny rule in this environment. I did not work around it. README and the env tests were reviewed instead. The orchestrator should confirm it holds placeholders only (`RESEND_API_KEY` blank, `EMAIL_FROM` a sample address). |

Note for the orchestrator: the five lint errors and the tsc error come from QA's work in progress in the shared worktree. They are not part of PR #48 at `a1ae841`, but they would fail `npm run lint` and `tsc` if QA commits them as they are.

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Major | `prisma/schema.prisma:27`; `prisma/migrations/20261211180000_create_email_outbox/migration.sql:13` | Coding Standards §10 SQL (naming: indexes `idx_<table>_<columns>`) | The index uses Prisma's default name `email_outbox_created_at_id_idx`, not `idx_email_outbox_created_at_id`. | A merged migration is never edited (§10 SQL), so the name stays wrong forever, or costs an extra rename migration later. | Add `map:` to the index and regenerate the migration before merge (branch not merged, so allowed). Re-run the drift check. See notes. |
| STD-02 | Major | `src/server/repositories/email-outbox.ts:29-35` and `:40-43` | Coding Standards §10 SQL ("No `SELECT *`; use explicit `select` in Prisma") | `create` and `findMany` give no `select`, so Prisma reads and returns every column. | This is the first repository in the code base and the pattern is copied by every later one (auth, food, diary). A later added column (for example a `deleted_at` or a blob) silently starts leaving the database. | `findMany({ select: { id: true, toAddress: true, subject: true, bodyText: true, createdAt: true }, orderBy, take })`. For `create`, add `select: { id: true }`. Share one `OUTBOX_SELECT` constant so `OutboxRecord` and the query cannot drift. |
| STD-03 | Minor | `src/server/email/resend-adapter.ts:86-139` | Coding Standards §1 (functions ≤ 40 lines; justify exceptions inline) | `createResendAdapter` is 51 code lines (lazy SDK loader plus the whole `send` flow). No inline justification. | Harder to read. The loader and the send flow are two concerns in one closure. | Extract `createClientLoader(options): () => Promise<ResendClient>` (lines 87-100), leaving `createResendAdapter` at about 35 lines. |
| STD-04 | Minor | `e2e/support/next-server.ts:11`, `e2e/support/outbox-db.ts:7` (also `playwright.config.ts:6`, `tests/integration/setup.ts:17`) | Coding Standards §1 (DRY, rule of three); §5 (credentials in code, local dummy) | The local database URL, with the local-only dummy password, is now written four times, two of them new in this PR. | One change of the local compose password or port needs four edits. Duplicated credential-shaped strings add noise for the secret scanner. | Put it in one e2e support module (for example `e2e/support/local-database.ts`) imported by both new helpers (and later by `playwright.config.ts`). Leave `tests/integration/setup.ts` for a separate cleanup. |
| STD-05 | Minor | `src/lib/format-utc-timestamp.ts:1,16`; `src/components/dev/outbox-table.tsx:45` | Coding Standards §10 Frontend ("All user-facing strings live in one resource file", NFR-10) | The text `UTC` is appended in code, and the column header in `en.json` (`Sent (UTC)`) already says it. The `en-GB` locale is also hard-coded. | The visible text is built outside `en.json`, so the zone name appears twice and cannot be translated or changed in one place. Dev-only page, so impact is small. | Return the date text without the suffix and let the header say UTC (adjust `format-utc-timestamp.test.ts` and the e2e text checks), or pass the suffix in through `labels`. |
| STD-06 | Minor | `src/server/email/email-policy.ts:1` | Architecture §10 (`server/` modules are server-only); consistency with the other files in the folder | `email-policy.ts` is the only non-test file in `src/server/email/` without `import "server-only"`. | If a client component imports it later, nothing fails at build time. It only reads env values today, so the risk is low. | Add `import "server-only";` as the first line. Vitest already stubs the module (`tests/stubs`). |
| STD-07 | Minor | `src/server/config/env-schema.ts:13-14` vs `src/server/email/email-sender.ts:26-27` | Coding Standards §8 (comments explain why) and §1 (no magic numbers) | Two constants cite the same RFC 5321 limit with different values (320 for `EMAIL_FROM`, 254 for `to`). The 320 comment says "Longest mailbox the SMTP standards allow", which is not what 320 is. | A reader cannot tell whether the two numbers should match. | State what 320 is (a `Name <address>` value, with room for a display name) and say that 254 in `email-sender.ts` is the address-only limit. Or derive `EMAIL_FROM`'s cap from the same named constant plus a display-name allowance. |
| STD-08 | Minor | `src/server/email/resend-adapter.ts:121-128` | Coding Standards §3 (shared modules are reused, not re-implemented) | The `RATE_LIMITED` Result is written out by hand (`{ ok: false, error: {...} }`) because `fail()` in `src/lib/result.ts:24` cannot carry `retryAfter`. | Two places now build the Result shape. A future change to `ResultError` must be applied twice. | Add an optional `retryAfter` argument (or a `failRateLimited(message, retryAfter)` helper) in `lib/result.ts` with a test, and use it here. Keep the change small. A separate story is acceptable if you prefer not to touch `lib/result` in this PR. |
| STD-09 | Info | `src/server/email/resend-adapter.ts:8-12` | Coding Standards §10 TypeScript ("Prefer `readonly`") | The payload type `{ from: string; to: string; subject: string; text: string }` has mutable properties. | None today. | `Readonly<{ ... }>`. Optional. |
| STD-10 | Info | `src/server/email/outbox-adapter.ts:14,33`; `src/server/email/resend-adapter.ts:119,132` | Coding Standards §4 (structured logs with request IDs); Dev Context (log code and static message only until STORY-01.08) | Four `console.error` calls with fixed text and no request ID. No address, subject, body, key or provider text is logged. | This is the agreed interim, the same as `api/health/route.ts:19`. | Good practice noted. When the redacting logger arrives, replace these four calls. Record this as part of that story's scope. |
| STD-11 | Info | commit `e938d56` | Coding Standards §9 ("One logical change per commit") | One commit holds the dependency, migration, adapters, page, shadcn table, tests and e2e helpers. | The PR is squash-merged, so no effect on `master`. Branch name, Conventional Commits and the `[NUT-13]` key are correct on all three commits. | None required. Smaller commits would help a future bisect on the branch. |
| STD-12 | Info | `package-lock.json` (new `fast-sha256` 1.3.0) | Coding Standards §5 (dependencies: licence check); §11 | `resend` 6.43.2 is MIT, exact-pinned and approved in architecture §11. The lock file adds four transitive packages: MIT, MIT-0, MIT and **Unlicense** (`fast-sha256`, public domain). | Unlicense is permissive. If the company licence allow-list names licences, confirm it covers it. | Architect or master to confirm the licence list. No code change. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```prisma
  @@index([createdAt(sort: Desc), id(sort: Desc)])
```
```sql
CREATE INDEX "email_outbox_created_at_id_idx" ON "email_outbox"("created_at" DESC, "id" DESC);
```
**Suggested**
```prisma
  @@index([createdAt(sort: Desc), id(sort: Desc)], map: "idx_email_outbox_created_at_id")
```
```sql
CREATE INDEX "idx_email_outbox_created_at_id" ON "email_outbox"("created_at" DESC, "id" DESC);
```
The primary-key name `email_outbox_pkey` is Prisma's default. §10 SQL gives no rule for primary keys, so it is not a finding. Update the integration test if it asserts the index name, and re-run the drift check from the Dev Record.

### STD-02
**Suggested**
```ts
const OUTBOX_SELECT = {
  id: true,
  toAddress: true,
  subject: true,
  bodyText: true,
  createdAt: true,
} as const;

export async function listNewestOutboxMessages(limit: number): Promise<OutboxRecord[]> {
  return getDb().emailOutbox.findMany({
    select: OUTBOX_SELECT,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
}
```
`insertOutboxMessage` can use `select: { id: true }`. The e2e helper `e2e/support/outbox-db.ts` and the integration test use unselected reads and writes. That is test code and not a finding.

### STD-03
**Suggested** (shape only)
```ts
function createClientLoader(options: ResendAdapterOptions): () => Promise<ResendClient> {
  let loading: Promise<ResendClient> | undefined;
  return () => {
    if (options.client !== undefined) return Promise.resolve(options.client);
    loading ??= import("resend").then(/* same handlers as now */);
    return loading;
  };
}
```
</details>

## Good practice noted
- Layering is followed: `app/dev/outbox/page.tsx` goes through `server/email` and `server/services/outbox`, the repository is reached only from services, and `components/dev` has no server imports. `lib/linkify.ts` is pure.
- No `any`, no `!`, no `enum`. The few `as` casts sit on constants (`as const`) or on a commented test cast. There are no untracked TODOs, no debug statements and no commented-out code.
- The repository comment explains why there is no `userId` (rows are not user-owned, §10 SQL row-level rule). `deleteOutboxOlderThan` rejects bad arguments before touching the database and has an injectable clock.
- Env errors name variables only; `validateMessage` names fields only; the Resend key is never read outside the adapter options.
- Docs: README gained an Email section, `en.json` holds the new strings, and the architecture's source tree is respected (`components/dev`, `dev/outbox`). Test files sit next to the code, and `tests/integration` is used for real-Postgres tests as the architecture says. Test data is synthetic (`example.test`, `FAKE_KEY_NOT_REAL_*`).
- Test names start with the AC ID (`AC-6 maps 429 …`) rather than the `should_…` pattern shown in §6. This matches the existing NUT-11 and NUT-14 tests, so I treat it as the project convention (no finding).

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-nut13-dev/docs/06-reviews/NUT-13/standards.md` (uncommitted)
- Jira / GitHub updates: Jira NUT-13 hand-off comment (see the run summary). No GitHub post (`PR_REVIEW_STYLE = summary`).
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator — consolidate with quality, security, performance and QA, then send STD-01 and STD-02 (and the Minor items) to the developer in one pass

---

# Round 2 — delta re-review

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 |
| Delta | `git diff 9b41457..4acb885` (developer fix pass, 8 commits `41d14d2`..`4acb885`; 25 files) |
| **Head reviewed** | `4acb8850ac921c755347158abfe88bf76d23b63b` (`origin/feat/NUT-13-email-transport` has nothing newer at review time; no QA test-only push had landed) |
| Date | 2026-12-12 |
| **Verdict** | **APPROVE WITH COMMENTS** |

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 4 (new, STD-13..16) |

## Checks Run (round 2)
| Check | Command | Result |
|-------|---------|--------|
| ESLint | `npx eslint <all .ts/.tsx files in the delta>` | 0 errors |
| ESLint with `complexity` 10 and `max-lines-per-function` 40 (read-only, extra rules) | same file set | No production function breaks either limit. The only hits are test `describe` blocks (same as round 1, not flagged by the project config). |
| Prettier | `npx prettier --check` on the delta's `.ts`, `.tsx`, `.md`, `.json` files | clean. `.prisma` and `.sql` have no parser; they were read by eye. |
| Type-check | `npx tsc --noEmit --incremental false` | 0 errors. The worktree is clean (no QA work in progress now), so round 1's untracked-file noise is gone. |
| CI, build, e2e | not run (brief: no builds or e2e) | see the Dev Record |
| Secret and dependency scan | not run locally | no dependency change in the delta (no `package.json` or lock change) |

## Previous findings

| ID | Round 1 | Status | Evidence |
|----|---------|--------|----------|
| STD-01 | Major | **Fixed** | `prisma/schema.prisma:27` has `map: "idx_email_outbox_created_at_id"`. `migration.sql:13` creates `idx_email_outbox_created_at_id`. Same migration directory, so the history stays one migration (branch is unmerged, so editing is allowed). The integration test (`tests/integration/email-outbox.test.ts`, "AC-4 names the index ...") lists `pg_indexes` and expects exactly `email_outbox_pkey` and the new name. The Dev Record states the drift check is clean. |
| STD-02 | Major | **Fixed** | `src/server/repositories/email-outbox.ts:25-31` has one `OUTBOX_SELECT`; `listNewestOutboxMessages` uses it (`:52`); `insertOutboxMessage` uses `select: { id: true }` (`:45`). Its comment says why it is shared. |
| STD-03 | Minor | **Fixed** | `createResendAdapter` is now 16 lines (`resend-adapter.ts:157-172`). The work is split into `createClientLoader` (15), `callProvider` (32), `readOutcome` (21) and `retryAfterSeconds` (9). Each has one job and a doc comment. |
| STD-04 | Minor | **Fixed** | `e2e/support/local-database.ts` holds the one constant; `playwright.config.ts`, `e2e/support/next-server.ts` and `e2e/support/outbox-db.ts` import it. Two literals remain by agreement in round 1 (`tests/integration/setup.ts:17`, `tests/acceptance/nut-12/round2-reverify.test.ts:181`), both outside this PR's scope. |
| STD-05 | Minor | **Fixed** | The suffix comes from `Outbox.columns.utc` in `en.json` (new key, `messages` file), passed as `labels.utc` from `app/dev/outbox/page.tsx:65`. `formatUtcTimestamp` no longer appends text, and its tests are updated and still assert the 24-hour time and the TZ independence. See STD-14 for a residual Info. |
| STD-06 | Minor | **Fixed** | `email-policy.ts:1` is `import "server-only";`. |
| STD-07 | Minor | **Fixed** | `env-schema.ts:12-17` says 320 is the 254-character address plus a display name and brackets, and that it is not an SMTP limit. `email-sender.ts:32-35` says 254 is the bare-address limit (256-character path less brackets) and points to `env-schema.ts`. The two comments now agree. |
| STD-08 | Minor | **Fixed (accepted form)** | `rateLimited(retryAfter)` was added next to `sendFailed()` in `email-sender.ts:93-98`, and the adapter calls it (`resend-adapter.ts:165`). Consolidated B5 allowed this form. See STD-13. |
| STD-09..12 | Info | No action required | Unchanged. STD-10 (interim `console.error` lines) still applies: the delta keeps them fixed-text with the HTTP status only. |

### B7: the NUT-12 config test
`tests/config/nut-12-config.test.ts:236-241` previously asserted that `playwright.config.ts` contains the compose-derived URL. Now it asserts two things: `e2e/support/local-database.ts` contains the same compose-derived URL (`:240`), and `playwright.config.ts` imports from that module (`:241`). The URL is still built from `docker-compose.yml`'s user, password and database, and still checked against `tests/integration/setup.ts` on the line above. A change to the compose password or port still fails the test. The check **moved, not weakened**: the config can no longer drift from the constant (import pinned) and the constant can no longer drift from compose (content pinned). The comment names the finding. Accepted. A small optional gap is in STD-15.

## Delta review: new findings
No new Blocker, Critical, Major or Minor findings. The new code follows the rule book:
- Layering and naming are unchanged; the new `rateLimited`, `createClientLoader`, `callProvider`, `MAILBOX_ENVS`, `OUTBOX_SELECT` and `isoInstant` read clearly. Every new constant has a comment that states a reason (limits cite their source: 2,048 URL, 20,000 body, 256 key, 3,600 s retry cap, 10 s deadline).
- Error handling: `deleteOutboxOlderThan` raises `AppError("VALIDATION", ...)` with fixed messages before the database is touched; the adapter still never throws and logs only fixed text plus the HTTP status. No address, subject, body, key or provider text enters a log or an error.
- Security hygiene: the raw SQL uses `Prisma.sql` with the cutoff as a bound parameter (`email-outbox.ts:73-75`), not string concatenation. The idempotency key is limited to visible ASCII and 256 characters because it travels in a header (`email-sender.ts` regex has a comment). No new dependency. In-depth review stays with reviewer-security.
- Tests follow the AC-ID naming convention, sit next to the code or under `tests/integration`, and use synthetic data. Test names state the finding they came from (STD/QLT/PRF/DEF IDs), which helps a later reader.
- Version control: all eight commits are Conventional Commits with `[NUT-13]`. Each commit holds one logical change (the one-commit concern from STD-11 is gone).
- No dead code, debug statements, TODOs or commented-out code in the delta.

| ID | Severity | File:line | Rule | Observation | Suggested action |
|----|----------|-----------|------|-------------|------------------|
| STD-13 | Info | `src/server/email/email-sender.ts:93-98` | Coding Standards §3 (reuse shared modules) | `rateLimited()` still writes the `{ ok: false, error: {...} }` shape by hand because `fail()` in `src/lib/result.ts` has no `retryAfter` parameter. It is now one place, next to `sendFailed()`, which is the form consolidated B5 allowed. | When a second caller needs `retryAfter` (for example the login rate limit in EPIC-02), move it into `lib/result.ts` as `failRateLimited`. No change now. |
| STD-14 | Info | `src/components/dev/outbox-table.tsx:61`; `src/lib/format-utc-timestamp.ts:1` | Coding Standards §10 Frontend (user-facing strings in one resource file) | The visible text is still joined in code as `` `${date} ${labels.utc}` `` (the separating space is code, the zone name is from `en.json`). The `en-GB` locale in the formatter is also fixed. Dev-only page, so the effect is nil. | Accept for the dev page. If the formatter is reused on a user-facing page, give it a locale argument from the i18n layer and a message with a placeholder (`"{time} UTC"`). |
| STD-15 | Info | `tests/config/nut-12-config.test.ts:240-241` | Coding Standards §6 (tests protect the rule they name) | The test pins the import in `playwright.config.ts` only. `e2e/support/next-server.ts` and `e2e/support/outbox-db.ts` could grow a literal again without failing it. | Optional: loop over the three files and assert each imports `./local-database` (or `../local-database` for the config). Not needed for merge. |
| STD-16 | Info | `src/server/email/email-policy.ts:12-16`; `src/app/dev/components/page.tsx:21` | Coding Standards §1 (DRY, rule of three) | The allow-list `local`, `ci`, `preview` now exists twice (`MAILBOX_ENVS`, `GALLERY_ENVS`). The comment links them, which is right for two copies. | When a third dev-only page needs it, extract one `DEV_PAGE_ENVS` in `server/config/env-schema.ts` next to `APP_ENVS`. No change now. |

## Good practice noted (round 2)
- Every finding fixed in the form asked, with the finding ID in the commit's test or comment, so the trail from review to code is easy to follow.
- The A3 fix keeps the linear pass readable: parentheses counted once, a named cap with its reason, and a 50,000-character timing test with a plain failure threshold.
- B12 (DEF-016) was reported as not fixed with a clear reason and no leftover code, as the consolidated list asked. It is outside this review's lane; master rules it with #49.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `C:/Users/sanku/Documents/Nutrelia App-worktrees/wt-nut13-dev/docs/06-reviews/NUT-13/standards.md` (Round 2 section appended, uncommitted)
- Jira / GitHub updates: one short Jira comment on NUT-13. No GitHub post (`PR_REVIEW_STYLE = summary`).
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator — standards verdict is APPROVE WITH COMMENTS (Blocker 0, Critical 0, Major 0, Minor 0, Info 4); fold into the story gate with the other reviewers and QA, and take B12 / DEF-016 to master

---

# P2 delta (2026-12-12): P1 commit, merge resolution, developer fix

Reviewer: reviewer-standards · Scope: `ee941f2` (P1), the conflict resolution in `b016d92` (merge of `c979b6c`), and `d56f324`. Rule book: `docs/standards/coding-standards.md`.

**Tooling gates (run on the changed files, read-only):** `eslint` on the 7 changed code files: clean. `prettier --check` on the same files plus `docs/07-qa/test-plan.md`: clean. `tsc --noEmit --incremental false` on the whole project: no errors. No conflict markers remain anywhere in `docs/`, `e2e/`, `tests/`, `src/` or `playwright.config.ts`.

## Prior findings
None open. STD-13 to STD-16 (Info) from round 2 are unchanged and not touched by this delta.

## (a) P1 commit `ee941f2`: DEF-016 `test.fail` reason
`e2e/nut-13-qa-gate.spec.ts:183-186` now reads `test.fail(true, "DEF-016 / NUT-87: ...; deferred with #49 and DEF-011 to STORY-01.08 (C40)")`. Same form as `e2e/nut-14-qa-toast.spec.ts:339` (`test.fail(true, "DEF-005: ...")`). The reason names the defect, the Jira key, the deferral and the decision, and the test title and the comment above it still carry `DEF-016`. Matches the test-plan rule "pinned with the defect ID, never `skip`" (§11). Coding Standards §6 satisfied. No finding.

## (b) Merge resolution `b016d92`
- **`docs/07-qa/test-plan.md`**: union of both sides, no text lost. NUT-15 stays §10 (it landed on master first), NUT-13 becomes §11; the version row now reads "NUT-15 and NUT-13 additions". The NUT-13 text is unchanged apart from the heading number. No other document refers to a test-plan section number (searched `docs/`), so the renumbering breaks no link. Coding Standards §8 satisfied.
- **`playwright.config.ts:2,7-9`**: one copy of the literal, in `e2e/support/local-database.ts`; the config imports it and uses it at `:39-40`. Searched `*.ts`: the only other definition is gone, so the single-source goal of the earlier STD finding holds. `tests/config/nut-12-config.test.ts:241` still passes (`from "./e2e/support/local-database"` is present). The re-export itself is raised as STD-17.
- **`tests/acceptance/nut-14/ac3-components.test.ts:92-95`**: `table` and `sidebar` both in the allow-list, each with a comment that names the story that added it. Union is correct; the test title ("base components and the shell components") still fits.

## (c) Developer fix `d56f324`
- `src/app/dev/outbox/page.tsx:3,23-25`: a closed gate now returns `getNotFoundMetadata()` (`src/components/app-shell/not-found-content.tsx:9`), the same helper the unknown-URL page uses, so the title cannot drift from the real not-found page. Reuse of the shared helper is the right call (§3, §1 DRY). The import goes `app` to `components`, which is the allowed direction. The comment was updated and states the reason; the second `notFound()` is still avoided, as the comment says. Named export and async signature unchanged.
- `src/app/dev/outbox/page.test.tsx:70-71`: expectation updated with a comment that matches the code. See STD-18 for the hard-coded string.
- `e2e/nut-13-dev-outbox.spec.ts:93-94`: `page.getByRole("table").getByRole("link")` with a comment that gives the reason (the shell has its own links). Role-based locator, as the e2e conventions ask; still asserts count 2 and the `rel` and `href` of both links, so the check is not weakened.

## New findings

| ID | Severity | File:line | Rule | What is wrong / why it matters | Suggested fix |
|----|----------|-----------|------|--------------------------------|---------------|
| STD-17 | Minor | `playwright.config.ts:7-9`; `e2e/nut-15-app-shell-preview.spec.ts:3` | Coding Standards §3 (dependency direction; no indirection to keep an old import alive) | The config re-exports `LOCAL_DATABASE_URL` only so the NUT-15 spec can keep `import { LOCAL_DATABASE_URL } from "../playwright.config"`. A spec importing the config module makes the config load inside the test worker, and the re-export is a second public path to the one constant. The three other consumers (`next-server.ts`, `outbox-db.ts`, the config itself) import from `e2e/support/local-database.ts`. | One-line change in the spec: `import { LOCAL_DATABASE_URL } from "./support/local-database";`, then delete the `export { LOCAL_DATABASE_URL };` and its comment from the config. `tests/config/nut-12-config.test.ts:241` is unaffected. Fine as a follow-up if the NUT-15 file should stay untouched in this PR. |
| STD-18 | Minor | `src/app/dev/outbox/page.test.tsx:71` | Coding Standards §6 / §10 Frontend (user-facing strings come from the resource file; tests follow the source of truth) | The expected title is the literal `"Page not found"`. The same file already imports `messages` from `@/messages/en.json` and builds its translator from it, and `src/app/error.test.tsx:63-67` compares against the message file. If the copy changes, this test fails for a reason unrelated to the gate. | `await expect(generateMetadata()).resolves.toEqual({ title: messages.NotFound.documentTitle });` |
| STD-19 | Info | merge commit `b016d92` subject | Coding Standards §9 (Conventional Commits with story ID) | "Merge origin/master (NUT-15, c979b6c) into ..." has no type prefix. It carries `[NUT-13]` and the body lists each conflict and how it was resolved, which is good. The PR is squash-merged, so the subject never reaches `master`. | None. |

## Good practice noted (P2 delta)
- The merge body states each conflict and its resolution, which made this review a direct comparison instead of a hunt.
- Comments at every changed spot state the reason (shell links, same title as an unknown URL, which story added each shadcn file).
- The fix reuses the existing not-found helper instead of copying the title string.

## Verdict (P2 delta): APPROVE WITH COMMENTS
Blocker 0 · Critical 0 · Major 0 · Minor 2 (STD-17, STD-18) · Info 1 (STD-19). No standards finding blocks merge.
