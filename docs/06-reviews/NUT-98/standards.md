# Review Report — NUT-98 (STORY-02.11) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...feat/NUT-98-preview-outbox-hardening` (PR #138, 8 commits, 52 files) |
| Commit reviewed | `92bc4ab` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (0 Blocker, 0 Critical, 0 Major, 5 Minor, 6 Info) |

## Summary
The change follows the standards and the architecture well. The `/dev/*` gate sits in `src/server/security/` (node:crypto stays out of `src/lib`, and no `src/lib` file changed), `src/proxy.ts` reads `APP_ENV` and the key only through `devPagesGateConfig` in `env-schema.ts`, the raw `::timestamptz` SQL is gone (Prisma query builder only), log lines are fixed strings with no address, key or subject, and the README documents `DEV_PAGES_KEY`, C45 and the SEC-05 rule. The findings are five Minor consistency points (shared logger, a misplaced comment, the architecture source tree, test-file size, one over-long comment line) and six Info notes. Clause (d): the code does **not** conflict with it (see STD-09).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 5 |
| Info | 6 |

## Checks Run
Read-only, in the story worktree (no file edited, no build, no e2e, no full lint).

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint --max-warnings=0 <every changed .ts/.tsx file>` (project config: layering zones, `jsx-a11y`, import/order) | exit 0, no output |
| Format | `npx prettier --check <changed non-JSON files>` and `src/messages/en.json` | "All matched files use Prettier code style!" (both runs) |
| Type-check | not re-run (heavy); the Dev Record reports `npx tsc --noEmit` exit 0 at `92bc4ab` in a locked run | not independently verified |
| CI | `gh pr checks 138` (run 50853312026) | quality, security, e2e chromium 1/2 and 2/2 all pass |
| Layering | `grep "node:" src/lib` (non-test) and `git diff --name-only -- src/lib` | no `node:*` import in `src/lib`; no `src/lib` file in the diff |
| Env access | `git grep APP_ENV -- src` (non-test) | `src/proxy.ts` has no direct `APP_ENV` read; all reads go through `getEnv()` or `devPagesGateConfig` |
| Raw SQL | `git grep queryRaw executeRaw -- src` | only `src/server/health.ts:67` `SELECT 1` (clause (b)) |
| Added-line scan (src, non-test) | `TODO`, `FIXME`, `console.log`, `debugger`, `eslint-disable`, `@ts-ignore`, `any`, `as`, `!` | none found |
| Secret scan | no gitleaks binary run locally; CI `security` job passes; test keys are labelled constants (`TEST_DEV_PAGES_KEY`, `E2E_DEV_PAGES_KEY`) | no real value seen in the diff I could read |
| Not reviewed | `.env.example` | read access was **denied by the permission system**; not worked around (STD-10) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `src/server/email/create-email-sender.ts:24`; `src/server/services/email.ts:28` | Coding Standards §4 (structured logs), §3 (use the shared cross-cutting module); NFR-13 | Two new log lines call `console.error("email: ...")` directly. The project has `logError` in `src/server/log/log-event.ts` (closed fields, JSON line), already used by `auth-service.ts`. The lines are PII-free and fixed, so there is no leak; they are plain text, not structured. | One log shape per concern: plain-text lines are not machine-parseable by the NFR-13 logger story and the alert rules. The email module already does the same (`outbox-adapter.ts:14,33`, `resend-adapter.ts:166,169`), so this is consistency debt, not a new pattern. | Use `logError("email_preview_recipient_refused", { reason: "recipient_not_synthetic" })` and `logError("email_outbox_purge_failed")`; move the four older lines in a follow-up so the module stays uniform. If the team keeps the module's convention on purpose, record it in architecture §8 "Logging". |
| STD-02 | Minor | `src/server/config/env-schema.ts:122-130` | Coding Standards §8 (comments explain *why*; a wrong comment is worse than none) | The two-line comment "Set by Vercel on every deployment ... They build the trusted origins" now sits directly above the new `DEV_PAGES_KEY` JSDoc and field. It describes `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL`, which follow below the new field. | A reader (or a later edit) can take `DEV_PAGES_KEY` for a Vercel-set variable. | Move the `DEV_PAGES_KEY` block above the "Set by Vercel" comment (after `RATE_LIMIT_HMAC_SECRET`), so the comment again sits on the three variables it describes. |
| STD-03 | Minor | `docs/04-architecture/architecture.md` §10 source tree (`server/` block, about lines 2353-2372) and §4 row C15 (line 126), on `master` | Coding Standards §3 (follow the source tree in the architecture); §8 (docs updated when structure changes) | The gate lives in the new folder `src/server/security/` (`dev-pages-gate.ts`, plus its test). The architecture tree lists no `security/` folder under `server/`, and the C15 row names only `src/proxy.ts` for the gate. The move was necessary (STD: no `node:*` in `src/lib`) and the Dev Record discloses it. | The tree and the code disagree until the architect records the folder; the next developer will not find the rule that put it there. | Issue for **solution-architect**: add `security/ (NUT-98: dev-pages-gate.ts, the pure decision half of the /dev/* key gate; node:crypto, so not in lib/)` to the §10 tree and to the C15 files column. No code change. |
| STD-04 | Minor | `tests/integration/email-outbox.test.ts` (388 to 605 lines); `src/server/config/env.test.ts` (311 to 402 lines) | Coding Standards §1 (files ≤ 400 lines, justify exceptions inline) | The change pushes two test files over the 400-line threshold with no inline justification. Other test files are already over (`db-outbox.test.ts` 633, `auth.test.ts` 508), so this is not new practice, but these two crossed the line here. | Large mixed-concern test files are slow to review and to maintain (retention, read filter, preview routing in one file). | Move the new C42/C45 cases into `tests/integration/email-outbox-preview.test.ts` (and the `DEV_PAGES_KEY` cases into `env-dev-pages-key.test.ts`), or add a one-line header comment stating why the file stays whole. |
| STD-05 | Minor | `src/server/services/auth-service.ts:104` | Coding Standards §11 (Prettier, `printWidth` 100); §8 | The edited doc comment was extended without re-wrapping: one line is 133 characters. Prettier does not reflow comments, so the check passes, but the paragraph is ragged. | Cosmetic; hurts reading of the ordering rule that this comment documents. | Re-wrap the "Order (...)" paragraph at 100 columns. |
| STD-06 | Info | `src/server/services/outbox.ts:13`; `src/server/repositories/email-outbox.ts:34` | Coding Standards §1 (DRY after the rule of three, no magic numbers) | `MS_PER_DAY = 86_400_000` is defined twice, and the 7-day cutoff is computed once in the repository (strictly older is deleted) and once in the service (exactly 7 days old is still listed). Two copies is below the rule of three, so this is not a violation. | A future change to retention could update one cutoff and not the other. | Optional: export one `retentionCutoff(now)` from the repository next to `OUTBOX_RETENTION_DAYS` and use it in both places. |
| STD-07 | Info | commit `de4926e` | Coding Standards §9 (Conventional Commits) | Subject is `merge: origin/master into feat/... [NUT-98]`; `merge` is not a Conventional Commits type. All other seven commits are correct (`feat`, `test`, `fix`, `chore`, with `[NUT-98]`), the branch name `feat/NUT-98-preview-outbox-hardening` and the PR title match `CLAUDE.md` §7.3. | None after the squash merge (the commit disappears); the squash title must carry `[NUT-98]`. | Rebase instead of merging next time, or use `chore(merge): ...`. |
| STD-08 | Info | `src/server/security/dev-pages-gate.ts:1` | Architecture §10 (`server/` files carry `import "server-only"`) | The file has no `import "server-only"`. The reason is sound (the proxy imports it, and it is pure), and `env-schema.ts` and `rate-limit/keys.ts` set the same precedent, but the file header does not say so, unlike `env-schema.ts:3-5`. | A later reader may add the import and break the proxy bundle, or assume the omission is an oversight. | Add one sentence to the header comment: why the file is not `server-only` (imported by `src/proxy.ts`; node:crypto keeps it out of any client bundle). |
| STD-09 | Info | `docs/standards/coding-standards.md` §10 "SQL (PostgreSQL via Prisma)", raw-SQL bullet; D-025 (2); architecture §5.1 (about line 404) | Coding Standards §10 SQL | **Clause (d), as asked.** The standards as written (on `master` and on this branch) list raw SQL exceptions (a) trigram search, (b) `SELECT 1` probe, (c) test-harness catalogue queries and DDL, and **no clause (d)**. The "exception (d)" that lapses when NUT-98 merges is **D-025 (2)** in `docs/00-governance/decision-log.md` and the architecture's outbox retention note ("The D-025 (2) exception (d) lapses when NUT-98 merges"), not a line of the standards. The code does not conflict with the standards or with that note: `deleteOutboxOlderThan` now uses `emailOutbox.deleteMany` and `src` has no raw SQL except `health.ts` `SELECT 1` (clause (b)). | There is nothing to delete in `coding-standards.md` §10; deleting a "clause (d)" there would remove nothing, or remove the wrong text. | Issue for **solution-architect / master**: close the D-025 (2) exception (d) in the decision log and the architecture raw-SQL allow-list note (allow-list becomes `src/server/health.ts` and `prisma/seed/preview.ts`). Correct the Dev Record line "Coding standards section 10, delete clause (d)" to name D-025 (2). |
| STD-10 | Info | `.env.example` (commit `3e107df`, user-authored) | Coding Standards §8 (config docs updated); §5 (no secrets committed) | Not reviewed: my read of the file diff was **denied by the permission system**, and I did not try another route. The Dev Record says the user committed it with `DEV_PAGES_KEY` and the SEC-05 line, and the commit subject `chore(env): document DEV_PAGES_KEY and SEC-05 preview rule [NUT-98]` fits. | The "config docs updated" check and the "no secret value in the example" check are unconfirmed for this file. | Whoever has read access (orchestrator or Santhosh): confirm `DEV_PAGES_KEY=` is blank or a clearly fake placeholder and that the SEC-05 comment names `RESEND_DEBUG` and `RESEND_BASE_URL`. |
| STD-11 | Info (praise) | `src/proxy.ts:41-46`; `src/server/security/dev-pages-gate.ts`; `src/server/config/env-schema.ts:25-42`; `README.md:72-91` | Coding Standards §3, §4, §5, §8, §10 | Good practice: the gate is split into a pure, fully unit-tested decision function and a thin proxy wrapper; env goes through `devPagesGateConfig` and fails closed on an unknown `APP_ENV`; digest compare with `timingSafeEqual`; the 401 body is empty and the key is never logged or echoed; the exhaustive `never` switch in `src/actions/auth.ts:68` covers the new failure; the user-visible strings are in `en.json` (NFR-10); test fixtures are labelled constants, never a real key; doc comments give reasons, not restatements; README covers purge, C45 rules, SEC-05 and `DEV_PAGES_KEY`. | n/a | none |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```ts
// create-email-sender.ts:24
console.error("email: preview recipient refused");
// services/email.ts:28
console.error("email: outbox purge failed");
```
**Suggested**
```ts
logError("email_preview_recipient_refused", { reason: "recipient_not_synthetic" });
logError("email_outbox_purge_failed");
```
`LogFields` allows only `code`, `reason`, `status` and `key_type`, so the address, the domain and the subject cannot be passed by mistake. Both files are in `src/server`, so the import is legal.

### STD-02
**Current** (`env-schema.ts:122-130`)
```ts
    // Set by Vercel on every deployment (host names without a scheme). They build the trusted origins
    // and the cookie scheme (src/server/auth/origins.ts); absent on a developer machine and in CI.
    /** The HTTP Basic password for every `/dev/*` route (C46). ... */
    DEV_PAGES_KEY: z.string().min(MIN_DEV_PAGES_KEY_LENGTH).optional(),
    VERCEL_URL: z.string().optional(),
```
**Suggested**
```ts
    /** The HTTP Basic password for every `/dev/*` route (C46). ... */
    DEV_PAGES_KEY: z.string().min(MIN_DEV_PAGES_KEY_LENGTH).optional(),
    // Set by Vercel on every deployment (host names without a scheme). They build the trusted origins
    // and the cookie scheme (src/server/auth/origins.ts); absent on a developer machine and in CI.
    VERCEL_URL: z.string().optional(),
```

### STD-09 (clause (d), detail)
Evidence: `git grep -n "(d)" origin/master -- docs/standards` returns nothing; `docs/standards/coding-standards.md` §10 raw-SQL bullet reads "(a) ... (b) ... (c) ..." and then the `Prisma.raw` allow-list sentence (D-018). The phrase "exception (d)" appears in `docs/04-architecture/architecture.md` (outbox retention, "The D-025 (2) exception (d) lapses when NUT-98 merges") and in D-025 of the decision log. With `92bc4ab`, the only raw-SQL call left in `src` is `src/server/health.ts:67` (`SELECT 1`, clause (b)). I judged the code against the standards as written: it conforms.
</details>

## Previous Findings (re-review only)
Not applicable (round 1).

## Issues for other roles
- **solution-architect:** STD-03 (add `src/server/security/` to the §10 tree and the C15 row); STD-09 (close D-025 (2) exception (d); clause (d) is not in the coding standards).
- **developer (optional, no gate impact):** STD-01, STD-02, STD-04, STD-05 can go in this PR or a follow-up; none blocks the merge.
- **orchestrator / Santhosh:** STD-10 (someone with read access confirms `.env.example`).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-98/standards.md`
- Verdict: APPROVE WITH COMMENTS — Blocker 0, Critical 0, Major 0, Minor 5, Info 6
