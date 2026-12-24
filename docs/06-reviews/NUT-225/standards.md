# Review Report — NUT-225 (DEF-044) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...fix/NUT-225-outbox-spec-isolation` (PR #152) |
| Commit reviewed | `61b607308ca238f911ab2e55c677898fadbf4f93` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
Test-only fix, three files (two NUT-98 QA specs, one new config test), one commit. It follows the repository's conventions: Conventional Commit with `[NUT-225]`, branch `fix/NUT-225-...` (Coding Standards §9), named exports, no `any`, no secrets, no `src/` change, Prettier clean. The fix stays inside D-067 (2): scope is `e2e/` and `tests/config/` only, no `expect(` line in either spec is changed (the only `expect(` additions are in the new guard test), and nothing is marked `skip`, `fixme` or `fail`. The guard test is good practice: an allow-list with a stated reason, and sensitivity cases that prove the pattern flags and spares what it should. Two Minor consistency items and two Info items; none blocks merge.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 2 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format | `prettier --check --stdin-filepath` on the three files as committed at `61b6073` | clean (3 of 3) |
| Lint (full ESLint) | not run locally (brief: no heavy ESLint) | CI `quality` job on the exact head (run 51124160365): pass; developer reports `npm run lint` exit 0 |
| Type-check | not run locally (needs a checkout of the head; read-only brief) | developer reports `npx tsc --noEmit` exit 0; CI `quality` pass. Static read: `recentUtc` is still used in both specs, `clearOutbox` / `seedOutbox` no longer referenced, `server.origin` uses unchanged, `toSorted` is valid under `lib: ES2023` |
| Secret / dependency scan | CI `security` job on the head | pass. No new dependency, no new import outside the repo |
| Scope vs D-067 (2)(a) | `git diff --stat` | `e2e/` (2 files) and `tests/config/` (1 file) only |
| Nothing weakened, D-067 (2)(b) | grep of the diff for `expect(`, `.skip`, `fixme`, `test.fail`, `TODO`, `console.` | no changed or removed `expect(` line in the specs; no skip / fixme / fail; no TODO or console |
| CI at review time | `gh pr checks 152` | `quality` pass, `security` pass, `e2e (chromium 1/2)` pass, `e2e (chromium 2/2)` pending. M1 (all jobs green on the exact head) is still open and is the orchestrator's gate |

## Findings
| ID | Severity | File:line | Rule | Issue | Impact | Suggested fix |
|----|----------|-----------|------|-------|--------|---------------|
| STD-01 | Minor | `e2e/nut-98-qa-dev-render.spec.ts:52` (same pattern, kept from DEF-041, at `e2e/nut-98-qa-dev-gate.spec.ts:48`) | Coding Standards §10 TypeScript (no `as` casts except on validated data); repo convention in `tests/support/files.ts` of a `// cast:` justification | The new `(server as VariantServer \| undefined)?.stop()` is a cast with no justification comment. The line above says why the server may be unset, but not why a cast is the way to express it. The change copies the gate spec's pattern into a second file, so the cast now exists twice. | Small. The cast is sound (it widens, not narrows), but the standard asks for a stated reason, and the next copy will lack one too. | Either add `// cast: the file skips on some engines, so beforeAll may not have run and server can be unset.` or declare `let server: VariantServer \| undefined;` and use `server?.stop()` (the test bodies use `server.origin`, so they would then need a narrowing helper; the comment is the cheaper fix). |
| STD-02 | Minor | `e2e/nut-98-qa-dev-gate.spec.ts:46`, `e2e/nut-98-qa-dev-render.spec.ts:50` (also the older `beforeAll` uses at gate `:25` and render `:22`) | Coding Standards §1 (no magic numbers) | `test.setTimeout(120_000)` is added to each `afterAll` and now appears four times across two files, with no name and no reason. | Low. The timeout now has to be changed in four places, and a reader cannot tell why `afterAll` needs 120 s (a scratch-database drop). | One named constant, e.g. `const HOOK_TIMEOUT_MS = 120_000;` with a one-line why (`createScratch` migrates a database, `drop` waits for the server to release it), used in all four places. The shared constant could also live in `e2e/support/qa-nut13.ts` next to `createScratch`. |
| STD-03 | Info | `tests/config/e2e-outbox-isolation-guard.test.ts:1-15` and `docs/04-architecture/architecture.md:1965` | Coding Standards §8 (docs updated when behaviour or convention changes) | The rule "an e2e spec that needs outbox rows owns a scratch database; the shared helpers are for the allow-list only" lives only in this test's header comment. The architecture's e2e paragraph mentions `fullyParallel: true` and the shared `outbox-db.ts` helper in the source tree (line 2446) but not this constraint. | A developer writing the next outbox spec finds the rule only after the guard fails. The failure message is a bare array diff. | At the next architecture touch (not this PR), add one sentence under the e2e/test-strategy paragraph: "Specs that write `email_outbox` use `createScratch()`; the shared-database helpers are limited to the list in `tests/config/e2e-outbox-isolation-guard.test.ts`." Optionally give the first `expect` a message: `expect(users.toSorted(), "specs using the shared outbox helpers").toEqual(...)`. Solution-architect's call; not required for this PR. |
| STD-04 | Info (good practice) | `tests/config/e2e-outbox-isolation-guard.test.ts:12-16, 38-69` | Coding Standards §6, §8 | The allow-list is a typed `Readonly<Record<string,string>>` with a reason per entry. The helper regex has positive and negative sensitivity cases. The pinned override assertions distinguish `DATABASE_URL:` from `DATABASE_URL_UNPOOLED:`. Comments explain why (DEF-044, `fullyParallel`) rather than what. The recursive `specFiles` walk covers `e2e/nfr/`. The guard is fail-safe: a mention of a helper name in a comment is flagged, never missed. Conventions match the sibling `c44-raw-sql-guard.test.ts` (same `ROOT` / `readText` helpers, `toSorted`). | none | none |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current**
```ts
test.afterAll(async () => {
  test.setTimeout(120_000);
  // Same guard as the gate spec: on a skipped engine nothing was started.
  (server as VariantServer | undefined)?.stop();
  await scratch?.drop();
});
```
**Suggested**
```ts
  // cast: on a skipped engine beforeAll never ran, so `server` is unset although typed as set.
  (server as VariantServer | undefined)?.stop();
```

### STD-02
**Suggested** (in `e2e/support/qa-nut13.ts`, imported by both specs)
```ts
/** Creating a migrated scratch database and starting a variant server both exceed the 30 s default. */
export const HOOK_TIMEOUT_MS = 120_000;
```
(Check the stated reason against the real timings before using it; the point is to name and explain the number once.)
</details>

## Reviewer-specific notes
- **Layering and structure:** helpers are used from the existing `e2e/support/` module (`createScratch`, `startVariantServer`); no new helper and no change to `outbox-db.ts`, so the shared-helper meaning stays "the one `DATABASE_URL`" (matches the PR's decision note). The guard sits in `tests/config/` with the other repository guards.
- **Error handling:** `afterAll` still tolerates a skipped engine (DEF-041 guard kept); the scratch is dropped even if `startVariantServer` throws, because `scratch` is set before it. The drop uses `WITH (FORCE)` (`tests/integration/setup.ts`), so the `stop()` that does not await the child cannot block it.
- **SQL (§10):** no new SQL. The scratch helper's existing `Prisma.sql` TRUNCATE and generate_series statements are test-harness DDL covered by the raw-SQL allow-list (D-018).
- **Security hygiene:** no secrets, no real data (`example.test` addresses, the existing `E2E_DEV_PAGES_KEY` test key). The scratch URL is passed through the process environment, not logged. `createMigratedDatabase()` refuses non-local hosts. Deeper review: reviewer-security.
- **Version control (§9):** branch `fix/NUT-225-outbox-spec-isolation`; commit `fix(e2e): ... [NUT-225]`, one logical change, body explains why; PR title `NUT-225: ...`; no generated files.
- **Dead code:** none. No commented-out code, no debug statements, no untracked TODOs.
- **Cross-references (not my lane):** whether `stop()` not being awaited can leave the old server alive during `drop()` and whether the allow-list reason-length test is a strong enough assertion belong to reviewer-quality.

## Previous Findings (re-review only)
n/a (round 1).
