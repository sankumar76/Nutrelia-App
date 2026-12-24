# Review Report — NUT-225 (DEF-044) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `origin/master...origin/fix/NUT-225-outbox-spec-isolation` (PR #152) |
| Commit reviewed | `61b607308ca238f911ab2e55c677898fadbf4f93` |
| Date | 2026-12-22 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The fix works. Each worker of each NUT-98 QA spec now gets its own migrated database with a random name, from `createScratch()`. The variant server is pointed at that database. The `DATABASE_URL` and `DATABASE_URL_UNPOOLED` overrides are spread after `mainServerEnv()` (`e2e/support/variant-server.ts:42`), so they win. Seeding goes through the scratch client, and `afterAll` drops the database with `DROP DATABASE … WITH (FORCE)` (`tests/integration/setup.ts:118-128`). Nothing left in either spec touches the shared `email_outbox`.

The assertions are unchanged, and they still catch real defects. Each check that a row is hidden sits next to a check that a row is shown, on the same page. So if the server read the wrong database, the test would fail; it would not pass by accident.

The guard is meaningful. It fails on the pre-fix tree, and I reproduced that independently. It passes on the head.

There are no Blocker, Critical or Major findings. There are three Minor findings: the guard has gaps a future spec could slip through, one comment claims more than the evidence shows, and the hook timeout is tighter than the matching NUT-13 pattern.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Scope (D-067 (2)(a)) | `git diff --name-only origin/master...origin/fix/NUT-225-outbox-spec-isolation` filtered for anything outside `e2e/` and `tests/config/` | 3 files, all in scope; no `src/` change |
| Nothing weakened (D-067 (2)(b)) | added and removed lines in `e2e/` grepped for `expect(`, `test(`, `.skip`, `fixme`, `.fail`, `only` | no match: no `expect(` line was added, removed or changed, and no marker was added |
| Guard on the fix head | `npx vitest run tests/config/e2e-outbox-isolation-guard.test.ts` (worktree `wt-s2-fix225` at `61b6073`) | 1 file, **10 of 10 passed** |
| Guard on the pre-fix tree (independent repro) | guard regex and `it.each` checks run with a scratchpad node script over `git show origin/master:e2e/**/*.spec.ts` | users = `nut-13-dev-outbox`, `nut-98-qa-dev-gate`, `nut-98-qa-dev-render` (the allow-list has 1); both NUT-98 specs have no `createScratch()`, no `DATABASE_URL: scratch.url` and no `drop()`. **3 tests would fail**, which matches the PR's "3 failed, 7 passed" |
| Full unit suite | CI `quality` job on the exact head (run 51124160365: prettier, lint, tsc, `npm test`, build) | pass (3m25s). Not re-run locally: the change adds one Vitest file, and the developer's local timeouts came from machine load |
| e2e | not run (brief: no e2e or build). CI run 51124160365 | `chromium 1/2` pass; **`chromium 2/2` (the DEF-044 shard) still pending** when this report was written |

## AC Conformance (DEF-044 "Proposed fix" and D-067 (2) terms)
| AC / term | Implemented in | Tested by | Result |
|-----------|----------------|-----------|--------|
| DEF-044 1: a database per worker, the server on it, seeding through it | `e2e/nut-98-qa-dev-gate.spec.ts:29-43`, `e2e/nut-98-qa-dev-render.spec.ts:25-47` | the guard's `it.each` (`tests/config/e2e-outbox-isolation-guard.test.ts:43-54`); the developer's repeat-each run (130/130 twice) | Met |
| DEF-044 1: `afterAll` stops, then drops; DEF-041 skipped-engine guard kept | gate `:45-50`, render `:49-54` (render gains the same guard, which does no harm) | the guard checks for `scratch?.drop()` | Met |
| DEF-044 1 / D-067 (2)(b): every assertion kept | no `expect(` line in the diff | diff grep (above) | Met |
| DEF-044 2 / D-067 (2)(c): guard, red before and green after, allow-list holds only `nut-13-dev-outbox` | `tests/config/e2e-outbox-isolation-guard.test.ts:13-16, 32-35` | the guard itself, plus its sensitivity cases `:57-69` | Met (red before: reproduced; green after: run) |
| D-067 (2)(a): scope | 3 files | diff name check | Met |
| D-067 (2)(c): `follow-up` issue for the `nut-13-dev-outbox` race with registration rows | not opened (PR: "Follow-ups: none opened"); none found with `gh issue list --label follow-up` | — | **Open, owned by QA** (see Issues for other roles) |
| D-067 (2)(d) proof / (e) three engines / (g) CI | developer evidence in the PR; QA's three-engine run; CI | — | (d) evidence given by the developer, not re-run here; (e) belongs to QA; (g) `chromium 2/2` pending |

## Answers to the brief
- **Is the isolation real, with nothing shared left?** Yes, for both specs. The scratch name is random (`randomBytes(6)`, `tests/integration/setup.ts:98`), so each worker, project and repetition gets its own database. The ports were already separate per project and worker (`variant-server.ts:28-32`). The server now reads only the scratch database, and the seed writes only to it. The developer's NUT-98 spec (`e2e/nut-98-dev-gate.spec.ts`) reads `/dev/outbox` but never checks row contents, so the main database's rows do not affect it. One spec still uses the shared table by design: `nut-13-dev-outbox`, which is on the allow-list (QLT-02).
- **Is the scratch database cleaned up?** Yes, on every normal path. A failure partway through `beforeAll` still reaches `afterAll`, and both handles are optional, so whatever was created gets dropped. `WITH (FORCE)` ends the killed server's connections, which matters because `stop()` does not wait for the server to exit (QLT-04). If a worker process is killed outright, the database is left behind. That is the same as the existing NUT-13 QA pattern, and CI's container is thrown away after each run (QLT-06).
- **Is the guard meaningful and not brittle?** Meaningful: it fails on the pre-fix tree and checks that its own pattern is sensitive. It fails in the safe direction: a mention in a comment trips it. It can be bypassed in ways a future spec could hit by accident (QLT-01).
- **Do AC6-06 and the render assertions still catch real defects?** Yes. In AC6-06 (`gate :233-238`), the marker row exists only in the scratch database. The test fails if the gate breaks, if the list stops showing rows, or if the server ignores the database override. In AC3-11 (`render :84-102`), the two hidden-row checks (`HIDDEN_REAL`, `HIDDEN_OLD`) are anchored by `SHOWN` and `SHOWN_SINK` on the same page, so a wrong or empty database cannot make them pass. A broken 7-day window or recipient filter would still make AC3-11 fail. The database now starts empty, so the page shows exactly the seeded rows. That is a cleaner baseline than the shared table, which could also hold registration rows.

## Findings
| ID | Severity | File:line | Rule / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------|-------|--------|---------------|
| QLT-01 | Minor | `tests/config/e2e-outbox-isolation-guard.test.ts:19-29, 32-35` | DEF-044 2 (stop it coming back) | The guard looks only for three helper names, and only in `*.spec.ts`. It misses (a) a new `e2e/support/*.ts` module that wraps `clearOutbox` or `seedOutbox`, which a spec then imports under another name, and (b) a spec that opens its own `PrismaClient` on `process.env.DATABASE_URL` and writes `emailOutbox` or `email_outbox` directly. | A later spec could bring back the same cross-worker race without the guard noticing. `master` would go red again, and the cause would be just as hard to find. | Also scan `e2e/support/**/*.ts`, except `outbox-db.ts` and `qa-nut13.ts`, for the three helper names. In specs, flag `emailOutbox`/`email_outbox` writes (`\.emailOutbox\.(?:create|delete|update)|(?:INSERT INTO|TRUNCATE|DELETE FROM)\s+(?:TABLE\s+)?email_outbox`) unless the file uses `createScratch()`. Add a sensitivity case for each new pattern. |
| QLT-02 | Minor | `tests/config/e2e-outbox-isolation-guard.test.ts:10-11, 14-15` | D-067 (2)(c) | The header comment says a listed spec gives "the reason it cannot race". DEF-044 ("Suspected Area") and D-067 (2)(c) record that `nut-13-dev-outbox` **can** still race across files with registration rows on the main database. The listed reason (serial inside the file, Chromium only) does not stop that race. The `follow-up` issue that D-067 asks for does not exist yet. | A future reader takes the allow-list as proof that the spec is safe, and the known leftover race has no tracking. | Rewrite the comment as "…only if it is on this list, with the reason it must use the shared database". Add the follow-up issue number to the entry, e.g. `"…default web server; cross-file race with registration rows tracked in #NNN"`. |
| QLT-03 | Minor | `e2e/nut-98-qa-dev-gate.spec.ts:25`, `e2e/nut-98-qa-dev-render.spec.ts:22` | robustness | Both hooks keep the 120 s limit, but they now do more work: they create and migrate a database (`prisma migrate deploy` through `spawnSync`) and then allow up to 90 s for the server to boot (`variant-server.ts:9`). The NUT-13 QA specs do the same two steps with a 180 s limit (`e2e/nut-13-qa-page.spec.ts:21`, `e2e/nut-13-qa-gate.spec.ts:25`). | On a loaded runner, the hook can time out before the boot deadline. The run then fails with a plain hook timeout instead of the clearer "did not start in time" message. This is a new way to flake, but it was not seen in 260 runs. | Use `test.setTimeout(180_000)` in both `beforeAll` hooks, to match the scratch-database pattern. |
| QLT-04 | Info | `e2e/nut-98-qa-dev-gate.spec.ts:48-49`, `e2e/nut-98-qa-dev-render.spec.ts:52-53`; cause in `e2e/support/variant-server.ts:60` | — | `stop()` is `child.kill()` and does not wait for exit, so a server can still be shutting down when its database is dropped. The forced drop handles the database side correctly. A dying server on a reused port could, in theory, answer the next `beforeAll`'s `/api/live` probe. The new `createScratch()` step (several seconds of migration) now runs before the next boot, which makes that less likely. The issue predates this change. | Very low. Nothing to do now. | If it ever appears, make `VariantServer.stop()` return a promise that resolves when the child exits, as `qa-nut13.ts:85-90` does for `startServer`. |
| QLT-05 | Info | `tests/config/e2e-outbox-isolation-guard.test.ts:19, 37-41` | — | The pattern also matches in comments (it fails safe: a spec that only mentions `clearOutbox` would trip it). The "reason length > 20" check is a weak stand-in for a real reason. | None now. | Leave as is, or check the `import` line instead of the whole text. |
| QLT-06 | Info | `e2e/support/qa-nut13.ts:6-8, 48` | maintainability (praise and a note) | Reusing `createScratch()` instead of adding a `db` argument to `outbox-db.ts` is the right call. It keeps "shared database" as one named concept that the guard can enforce, and it reuses a proven helper. But the NUT-98 specs now import from a module named after NUT-13 QA, and its header still says it is for the NUT-13 specs. A worker killed outright leaves its `nutrelia_test_*` database behind (same as the existing pattern). | It is harder to find, as more specs come to rely on it. | Later, as tech debt: move the scratch helpers to something like `e2e/support/scratch-db.ts` and update the header. Out of scope for this fix. |

## Issues for other roles
- **qa-engineer:** D-067 (2)(c) requires a `follow-up` GitHub issue for the race between `nut-13-dev-outbox` and registration rows. None exists. Add its number to the allow-list entry if the developer takes up QLT-02.
- **orchestrator:** `e2e (chromium 2/2)` on run 51124160365 was still pending at review time. It is the shard that failed in DEF-044, and D-067 (2)(g) M1 needs it green on `61b6073` before merge.

## Previous Findings (re-review only)
Not applicable (round 1).
