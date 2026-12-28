# Test Cases: NUT-226 / STORY-13.03 Daily encrypted backup job and restore tooling (enabler)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.3 (2026-12-22, design only: no code, no suite, build or e2e was run; every case is a plan). **v0.3** closes OQ-10 (PO ruling, consistency-report §8.20.11, Jira 15732) and OQ-11 (architect ruling, architecture v1.0.34 at 6a985d0, Jira 15733): the guard-scope boundaries become assertions and the AC-7 precondition is the exact value `Asia/Kolkata`. v0.2 (38d7f18) revised the file for AC-1, AC-4, AC-7 and AC-9 (architecture v1.0.32); v0.1 (a27a030, 25606f1) before that. Superseded cases are marked in place, never deleted (§0) |
| Story | NUT-226, ACs AC-1..AC-9 (Jira is the source; AC-7 and AC-8 are the C41 additions, AC-9 is the GitHub #106 guard), Sprint 3 (sprint 72), 3 points, enabler, no FR, no screen. First developer slot Fri 1 Jan, on `master` by Tue 5 Jan. Sub-tasks NUT-227..NUT-231 and NUT-254 (T6, AC-9) |
| Based on | Jira NUT-226 (description, Dev Context, PO comment 15678); `docs/05-backlog/epics/EPIC-13-release-readiness.md` (AC-1..AC-6 origin, EAC-1, EAC-6); `docs/05-backlog/pending-story-notes.md` (C41 additions); `docs/04-architecture/architecture.md` §9.7 (design), §9.2 (Actions budget, pinned actions, RISK-014), §9.3 (no secret in any log), §5.3 "Database time zone" rule 3; **v0.2 additions:** Jira comments 15710, 15714, 15718, 15722, 15723; architecture §9.7 "NUT-226 rulings" (OQ-5 snapshot, OQ-8 pooled host, OQ-9 server-default poison) and §16 v1.0.32; §5.3 rule 2 "Guard scope and allow-list" and "Root config inputs join"; **v0.3 additions:** Jira comments 15732 (PO, OQ-10) and 15733 (architect, OQ-11), architecture v1.0.34 (§9.7 OQ-9 points 3 and 5, the OQ-11 block, §5.3 rule 2 widened list, §16 v1.0.34), consistency-report §8.20.11; `tests/config/session-zone-guard.test.ts` as on `master` (read only); `docs/07-qa/test-plan.md` v0.3 |
| Template | `docs/templates/` has none for test cases; the layout follows `docs/07-qa/NUT-19-test-cases.md` |
| Next step | Execution phase (after the developer's G5): automate exactly these cases, add what the code reveals, run the full regression, write `docs/07-qa/NUT-226-test-report.md` |

Note: the code does not exist yet. File names, flags and variable names come from architecture §9.7 and the Dev Context
(`BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`, `BACKUP_ENABLED`, `restore.sh --key <file> --target-url <url> [--clean]`,
`restore-drill.sh --key <file>`, and since v1.0.32 the shared `ops/backup/lib.sh` with `refuse_pooled_url <VARIABLE NAME>`).
Wherever a case says "every `ops/backup/*.sh`" or "the scripts", `lib.sh` is included. Anything the story does not fix (output folder, `verify.sh` arguments, manifest layout,
timestamp format) is confirmed from `ops/backup/README.md` at execution; the cases assert behaviour, not a layout.

## 0. Revision history, supersession and trace of the revised ACs

### 0.1 What v0.2 changes

| Change | Where |
|--------|-------|
| AC-1 now says the manifest counts and latest migration are read in the dump's snapshot (`pg_dump --snapshot`) | new AC1-18..AC1-31; AC1-12 superseded |
| AC-4 now says a pooled `BACKUP_DATABASE_URL` (`-pooler.`) fails before any connection, naming the variable and never the value; the architect's ruling also covers `restore.sh --target-url` | new AC4-15..AC4-24; AC3-13 superseded |
| AC-7 now says the `selftest` service container starts with `TZ: Asia/Kolkata` and two zone preconditions run before `restore.sh` | new AC7-15..AC7-23; AC7-12 superseded; drill side AC5-19..AC5-21, AC5-15 superseded in part |
| AC-9 (the GitHub #106 guard, new since v0.1): guard scans `ops/backup/` and the root config inputs; `restore.sh` is the second and last allow-list entry; `TZ` clean, `PGTZ` flagged | new §10a, AC9-01..AC9-16; AC7-14 superseded |
| 3 points, sub-task NUT-254 (T6) | header, §13 |
| The scratch server for S cases is poisoned the way the selftest is (`-e TZ=Asia/Kolkata`, initdb default), not with `-c timezone` | §1 Levels |
| OQ-1, OQ-2, OQ-3, OQ-4, OQ-5, OQ-8 closed by rulings; OQ-10, OQ-11 opened (both closed in v0.3, §0.4) | §16 |

### 0.2 Superseded cases (kept in place, marked in the ID cell)

| Case | Superseded by | Why |
|------|---------------|-----|
| AC1-12 (50 ms inserter, "design question to the architect") | AC1-20..AC1-23, AC1-28 | The snapshot rule is decided (OQ-5). A pass is now the expected result, and a deterministic write between export and dump replaces timing luck |
| AC3-13 ("if `backup.sh` has a guard ... if it has none, record it") | AC4-15..AC4-24 | The guard is required (OQ-8), it is part of AC-4, and the cases are P1 negatives |
| AC5-15 (poison the drill container with a "test image option") | AC5-19..AC5-21 | The drill's own scratch container now starts with `TZ=Asia/Kolkata` and checks that it is not UTC (§9.7 OQ-9 point 5) |
| AC7-12 (poison by `ALTER DATABASE ... SET timezone`, or "a server started with a non-UTC default") | AC7-15..AC7-20, AC7-23 | Only the server default through the service container's `TZ` is allowed. A statement would be a third guard entry, which is ruled out |
| AC7-14 (guard extension "conditional", OQ-4) | §10a AC9-01..AC9-16 | The extension is AC-9, not conditional |
| §1 Levels: "started with `postgres -c timezone=Asia/Kolkata`" | §1 Levels v0.2 text | Same mechanism as the selftest, so the S cases test the real thing |

### 0.3 Trace: every revised AC element to its cases

| AC | Element of the AC text | Cases |
|----|------------------------|-------|
| AC-1 | `selftest` restores a synthetic dump, `verify.sh` passes; fails on any row-count or latest-migration mismatch | unchanged: AC1-01..AC1-11, AC1-13..AC1-17 |
| AC-1 | counts and latest migration read **in the same snapshot as the dump** (`pg_dump --snapshot`) | AC1-18 (flag), AC1-19 (session shape), AC1-27 (one definition in `lib.sh`) |
| AC-1 | rows written while the backup runs never cause a mismatch | AC1-20 (deterministic write), AC1-21 (control: detector can go red), AC1-28 (soak) |
| AC-1 | the session stays open until `pg_dump` exits 0 | AC1-22, AC1-23, AC1-25 |
| AC-1 / ruling | fallback (count the dump) only if Neon refuses the import | AC1-24 (refusal fails closed), AC1-29 (conditional cases), AC1-30 (first hosted run) |
| AC-4 | pooled `BACKUP_DATABASE_URL` (`-pooler.`) refused, **before any connection** | AC4-15, AC4-16 (boundaries), AC4-17 (no connection) |
| AC-4 | message **names the variable, never its value** | AC4-15, AC4-18 |
| AC-4 | job fails, failure mail to the account that last changed the schedule | AC4-15 (exit code), AC4-13 (mail half, unchanged), AC4-24 (owner path) |
| AC-4 / ruling | same refusal for `restore.sh --target-url`; `restore-drill.sh` never calls it | AC4-20, AC4-21, AC4-22 (the AC text names `backup.sh`; this half is in Dev Context and §9.7, so QA traces it there) |
| AC-4 / ruling | one implementation in `lib.sh` | AC4-23 |
| AC-7 | `restore.sh` sets the target zone to UTC before `pg_restore` | unchanged: AC7-01..AC7-11, AC7-13 |
| AC-7 | service container starts with `TZ: Asia/Kolkata` | AC7-15, AC7-18, AC7-19 |
| AC-7 | before `restore.sh`, source returns `UTC` and the second database returns **exactly `Asia/Kolkata`** (v0.3; v0.2 said "something else"), else the job fails; `GMT` and `Etc/UTC` fail | AC7-16, AC7-17, AC7-19, AC7-20 (P-5) |
| AC-7 | non-vacuous | AC7-17 (all four states), AC7-20 (P-5), AC7-21 (P-3 unchanged in intent) |
| AC-7 / ruling | poison is not a statement, not in `tests/`, adds no guard entry | AC7-15, AC7-23, AC9-04 |
| AC-5 (design inside) | drill's scratch container same `TZ` and the exact `Asia/Kolkata` check before `restore.sh` (v0.3; v0.2 said not-UTC) | AC5-19, AC5-20, AC5-21 |
| AC-9(a) | `ops/backup/` scanned; `restore.sh` second and last allow-list entry on path and content; other `ops/backup` files and `backup.yml` clean | AC9-01, AC9-02, AC9-03, AC9-04 |
| AC-9(b) | values of `package.json` scripts, root configs `{ts,mts,cts,js,mjs,cjs}`, root Compose files `{docker-,}compose*.{yml,yaml}`, `.env.example`, `docker/postgres-init/`, `vercel.json` and every non-Markdown file under `.github/` scanned; JSON configs other than `vercel.json` and `.github/`, configs below the root, `*.bak`, Markdown, lockfiles, `node_modules`, `.next` not (v0.3 list, architecture v1.0.34) | AC9-01, AC9-06, AC9-07, AC9-08 |
| AC-9(c) | one flagged fixture per new input kind, red before and green after; floor counts the new inputs; `TZ` clean, `PGTZ` flagged | AC9-05, AC9-09 |
| AC-9(d) | a pattern in any new input or a changed `restore.sh` statement fails and names the file | AC9-03, AC9-10 |
| AC-9 | test-only, no app code, no weakening | AC9-13 |

### 0.4 What v0.3 changes (OQ-10 and OQ-11 closed; rows revised in place keep their v0.2 wording in brackets)

| Ruling | Change | Cases |
|--------|--------|-------|
| OQ-10, PO §8.20.11 (Jira 15732): AC-6 is about the **secret**. `secrets.*` only in `jobs.backup`; the `selftest` may set the name `BACKUP_DATABASE_URL` to its loopback literal | The clarification becomes the rule and the "asks the PO to confirm" wording goes. The selftest value is asserted to be a loopback literal (plus service-port or `env.*` expressions), never a `secrets.`/`vars.` expression | AC1-03, AC6-03 |
| OQ-11 (a), architect v1.0.34: guard covers every non-Markdown file under `.github/` (recursive, any type), root Compose files `{docker-,}compose*.{yml,yaml}`, root `*.config.{ts,mts,cts,js,mjs,cjs}`; not scanned: JSON configs other than `vercel.json` and `.github/`, configs below the root, `*.bak` | The v0.2 "recorded boundaries" are now assertions: flagged and clean fixtures are fixed by the list. Kinds K3, K5, K8 are redefined and the "scan floor" kinds follow | AC9-01, AC9-07, AC9-08, AC9-09, EX-6 |
| OQ-11 (b): the second database must report **exactly `Asia/Kolkata`**; `GMT`, `Etc/UTC` and any other value fail; the drill and the README use the same exact compare | S2 of the four-state run covers `UTC`, `GMT`, `Etc/UTC` and an alias, all non-zero. The `TZ` value is the exact string and the expected string in the check is the same literal | AC7-15, AC7-16, AC7-17, AC7-22, AC5-20 |
| OQ-11 (c): AC7-18 stays the pre-build image check; if it fails raise the Sev-2 to the architect before T3. An alias reported by `SHOW TIME ZONE` is not a failure: the developer uses the reported name in both places and tells the architect. AC1-31 is accepted as an observation with no fail | AC7-18 gains the alias branch and the escalation rule; AC1-31 records the acceptance | AC7-18, AC1-31 |

## 1. Approach
- **What this story is.** Bash scripts plus one workflow. No app code, no UI, so no accessibility or browser checks. The risk
  is a backup that looks green and is useless (empty, truncated, unreadable, wrong time zone), a secret that leaks into a log
  or artifact, and a job that costs minutes or sends mail when it should not. Priority follows that: P1 = AC-3 (no plaintext,
  no secret), AC-4 (every bad dump fails), AC-7/AC-8 (UTC), AC-1 (the self-test really detects a mismatch), AC-2 (silent when
  off). P2 = AC-5, AC-6. **v0.2:** AC-9 is P1 as well (a guard that stops scanning, or a third allow-list entry, lets a zone change reach the database silently, DEF-015), and within AC-1 the snapshot cases and within AC-4 the pooled-host refusal are P1. P3 = wording and cosmetics.
- **Levels.**
  - **A** = static acceptance in Vitest (`tests/acceptance/nut-226/`): parse `backup.yml` with `yaml`, scan `ops/backup/**`,
    check line endings and modes with `git ls-files --eol -s`. Runs inside `npm test` everywhere, no Docker. v0.2 adds the
    guard checks of §10a: the static ones run in `npm test`, the ones that copy a minimal tree and run the guard on it are
    opt-in with `QA_SLOW=true` (about 25 short Vitest runs).
  - **S** = scripted run of the real scripts against a **QA-owned throwaway PostgreSQL 17 container** (no volume, random
    loopback port, random password, removed at the end), run in `postgres:17-bookworm` with `age` installed, because Docker and
    `gh` are the only tools the owner's machine has (Dev Context). Written as Vitest files under
    `tests/acceptance/nut-226/dynamic/`, opt-in with `QA_DOCKER=true` so the default `npm test` and CI do not spend minutes on
    them (RISK-014); the report states how many ran locally. **v0.2:** the throwaway server is started the way the `selftest`
    service container is, with `-e TZ=Asia/Kolkata` (initdb writes that zone as the cluster default, architecture §9.7 OQ-9
    point 1), so a database created with `createdb` visibly reports `Asia/Kolkata` and one without the C41 setting would too.
    Without this the UTC cases would pass vacuously, because the stock image already starts in UTC. (v0.1 used
    `postgres -c timezone=Asia/Kolkata`; that is a startup flag, not the mechanism the selftest uses, and is kept only for
    the case variants in AC7-18.) QA's own harness lives in `tests/`, where a zoned session is allowed on purpose and the
    guard does not scan; the **selftest** may not use that route (AC7-15).
  - **C** = one confirmation run on the project's Compose container `nutrelia-db` (Dev Context: "Docker Compose self-test
    run"), using only scratch databases named `qa226_<random>`, dropped at the end. Never the data in `nutrelia`.
  - **H** = hosted GitHub Actions evidence from the PR (`selftest` job, path filter, skipped `backup` job) and from throwaway
    probe PRs (test-plan §2 "CI probes": branch from the story head, one injected defect, closed and deleted at once).
  - **N** = needs Neon, therefore only after H6a (Wed 6 Jan). Agents hold no Neon credentials (D-002), so these are read from
    GitHub (run list, logs, artifact listing) or confirmed by Santhosh.
- **Independent oracle.** `tests/acceptance/nut-226/oracle.ts` imports nothing from `ops/`. It holds QA's own SQL: exact
  `count(*)` per table (not `pg_class` estimates), instants compared as `extract(epoch from col)` of every `timestamptz`
  column, the latest applied migration, and `SHOW TIME ZONE` on a fresh connection. Expected pass or fail for the zone cases is
  derived from what `SHOW TIME ZONE` returns, so the oracle does not depend on the developer's string handling.
- **Mutation by injection (test the tests).** For AC-1, AC-7 and AC-8 a case also proves that the check can go red: a row
  deleted, a manifest edited, the `ALTER DATABASE` line removed. Local (S) first; once on the hosted self-test (H, §13).
- **Shims for faults.** A directory placed first on `PATH` holds fake `pg_dump` (empty, truncated, exits non-zero after output)
  and fake `gh` (serves a chosen run list and a local artifact). Built at execution after reading how the scripts call the
  real tools; the shim is then checked against the real `gh` in the H6c drill (§12).
- **Data.** Synthetic only (D-005). Scratch databases `qa226_<random>`; rows are `qa226` literals; the dummy secrets are
  non-live sentinels such as `qa226-pw-SENTINEL-<random>` made at run time; keys come from `age-keygen` in a temp folder that
  is deleted. No real key, no connection string of a real host, nothing from `.env*`.
- **Windows.** Execution runs in Git Bash with `core.autocrlf=true` (test-plan §4), from a path that contains a space (this
  repository and the QA worktrees do), with `MSYS_NO_PATHCONV=1` where the scripts need it.

## 2. Gating table (AC-2; every cell is a case, level A for the expression, H for the observed runs)

`jobs.<id>.if` expressions are evaluated by a small QA evaluator for `==`, `!=`, `&&`, `||`, `!`, `github.event_name` and
`vars.X` with GitHub's rule that string comparison ignores case. It fails closed on any syntax it does not know, so a changed
condition forces QA to update the oracle instead of passing silently.

| Event | `BACKUP_ENABLED` | `selftest` | `backup` | Why it matters |
|---|---|---|---|---|
| `pull_request` (path matches) | unset / `true` | runs | **skipped** | the secret and the schedule job never run for a PR, forks included |
| `schedule` | unset | **skipped** | skipped | AC-2: no mail, no minutes; a `selftest` that runs here costs about 3 min twice a day |
| `schedule` | `false`, `` (empty), `1`, `yes`, `ttrue`, `true ` (trailing space) | skipped | skipped | only the word `true` enables |
| `schedule` | `true` | skipped | **runs** | the only on-state |
| `workflow_dispatch` | unset | skipped | skipped | a manual run before H6a is also silent |
| `workflow_dispatch` | `true` | skipped | **runs** | AC-3 run |
| `schedule` | `TRUE` / `True` | skipped | runs | expression comparison is case-insensitive by GitHub's rule; record it as an observation, not a defect (the README should say "set `true`") |

## 3. AC-1 Self-test round trip on synthetic data (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-01 | **Trigger and paths.** `on.pull_request.paths` contains exactly `ops/backup/**` and `.github/workflows/backup.yml`; a PR that touches only `docs/` does not start the workflow (observed on the next docs-only PR after merge) | A + H | YAML scan, PR check list |
| AC1-02 | **Happy path on the PR.** `selftest` is green: Postgres 17 service container, `prisma migrate deploy` plus the synthetic seed, `age-keygen` throwaway key, `backup.sh`, `restore.sh` into a **second** database (different name from the source), `verify.sh` | H | run URL, job and step list |
| AC1-03 | **No secret.** `selftest` references no `secrets.*`, no `vars.*`, and no real connection string. Per the PO ruling (§8.20.11, OQ-10 closed): AC-6 is about the secret, and `backup.sh` reads the variable `BACKUP_DATABASE_URL`, so the selftest sets that **name** as an `env:` key to its own service container's loopback literal (host `localhost`, `127.0.0.1` or `::1`; the only expressions allowed in the value are `job.services.*` ports and `env.*`); that is not a secret and is allowed, a `secrets.BACKUP_DATABASE_URL` is not. [v0.2 wording: "v0.2 clarification, see OQ-10 ...", now the rule.] The private key is created in the job, lives in `RUNNER_TEMP` or similar, and `AGE-SECRET-KEY-` appears in neither the log nor any artifact | A + H | YAML scan; grep of the downloaded job log |
| AC1-04 | **Same tools as the real job.** The manifest's `pg_dump --version` line starts `pg_dump (PostgreSQL) 17` in the self-test, as in the `backup` job's `container: postgres:17-bookworm` (a runner's default client 16 cannot dump a 17 server, and a different client would test another path) | H + S | manifest line in log or file |
| AC1-05 | **Row-count mismatch fails (mutation).** After `restore.sh`, delete one row from one table in the target, run `verify.sh`: non-zero exit; message names the table, never a connection string | S | exit code, message |
| AC1-06 | **Extra rows fail.** Add one row to the target instead of deleting: fails (any mismatch, both directions) | S | exit code |
| AC1-07 | **Latest-migration mismatch fails.** Edit the manifest's migration name, or delete the newest `_prisma_migrations` row in the target: fails | S | exit code |
| AC1-08 | **Every table is compared, data-driven.** Create `qa226_extra(id int)` with 3 rows in the source before the backup: it is in the manifest with 3; delete a row from the restored copy: `verify.sh` fails. A later migration's tables are therefore covered with no edit | S | manifest, exit code |
| AC1-09 | **A table in the target that the manifest lacks** fails (row-count mismatch of an unknown table). If the developer decides it passes, record it as an observation and ask the architect; the AC says "any mismatch" | S | exit code |
| AC1-10 | **Excluded table does not false-fail.** Source has 3 rows in `email_outbox` (QA literal `qa226-outbox-sentinel@example.test`): the manifest lists the table as "data excluded"; the target has 0 rows; `verify.sh` passes. The decrypted dump contains none of the sentinel text (`pg_restore -f -` then grep), but the table structure is restored (C42) | S | manifest line, grep count 0, `\d email_outbox` |
| AC1-11 | **Exact counts, not estimates.** Insert 137 rows into a scratch table and back up at once, with autovacuum unable to have run: manifest says 137 | S | manifest |
| AC1-12 **SUPERSEDED v0.2** (by AC1-20..AC1-23, AC1-28) | **[Superseded: the architect decided the rule (OQ-5), so a pass is now the expected result and there is no design question. Kept for history.]** **Row counts agree with the dump under concurrent writes.** A second connection inserts one row every 50 ms while `backup.sh` runs (repeat 5 times): after restore `verify.sh` passes each time. If counts are read outside the dump's snapshot, a live Neon database false-fails, or worse, hides a gap. Design question to the architect if it fails; severity decided then (Sev-2 if it fails in 1 of 5) | S | 5 runs listed |
| AC1-13 | **Latest applied migration means applied.** A row in `_prisma_migrations` with `finished_at` null (failed migration, P3009 case in §5.3) is not taken as "latest"; the manifest and `verify.sh` agree on the last finished migration | S | manifest |
| AC1-14 | **Restored database is usable.** Schema equal in kind: same table, index and constraint names (QA reads `pg_indexes`, `pg_constraint`), `pg_trgm` extension and its trigram index present; `prisma migrate status` against the restored scratch database reports no pending migration and no drift (command as defined in `package.json` / `prisma.config.ts`) | S | query output |
| AC1-15 | **Instants survive.** For every `timestamptz` column, `extract(epoch from col)` of every row is equal between source and target (QA oracle), with the client run under `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles` | S | diff empty |
| AC1-16 | **Mutation on the hosted job (probe P-1).** Throwaway branch from the story head with one line added to the self-test that deletes a row before `verify.sh`: the job is red. Probe P-2: edit the expected migration: red. Close and delete both at once | H | red run URLs |
| AC1-17 | **Budget.** The self-test finishes in about 3 min (architecture §9.7; flag above 5 min to reviewer-performance); `timeout-minutes` is set | H + A | job duration |

### 3a. AC-1 v0.2: manifest counts and latest migration read in the dump's snapshot (P1)

Rule under test (architecture §9.7 OQ-5): one `psql` session (`-X -q -A -t -v ON_ERROR_STOP=1`) runs
`BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`, then `SELECT pg_export_snapshot()`, reads the table list, `count(*)` per
table (`format('... %I ...')` with `\gexec`) and the latest migration, and stays open while `pg_dump --snapshot=<id>` runs. It
commits only after `pg_dump` exits 0. Counting before and after with a retry is rejected, and so is deriving counts from the dump.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC1-18 | **`--snapshot` is passed.** Every `pg_dump` call under `ops/backup/` (scripts, and each README command in the S run of the README) carries `--snapshot=` with the value of a variable, not a literal. The other flags stay: `--format=custom --no-owner --no-privileges` and `--exclude-table-data=` from the `lib.sh` list. Mutation: a copy of `backup.sh` without `--snapshot` makes the scan red | A | scan result, red mutation |
| AC1-19 | **Shape of the count session.** In file order: `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` (any case and whitespace) precedes `pg_export_snapshot()`, which precedes the counts; the `COMMIT` comes after the `pg_dump` line. No `READ COMMITTED`, no `SERIALIZABLE`, no `SET TRANSACTION` that changes the level. Counts use `format(... %I ...)` and `\gexec`; no shell loop that takes table names from a `psql` result and builds `count(*)` text. No `sleep` and no retry or compare-and-repeat loop (`until`, `retry`, `attempt`) around the counts (rejected by the architect, point 4). Anything else is a finding, not an automatic fail, because the AC fixes the effect (AC1-20) and the architect fixes the means | A | scan, finding list |
| AC1-20 | **A write between the snapshot export and the dump start never mismatches (deterministic).** A shim `pg_dump` first writes through a second connection, then runs the **real** `pg_dump` with the arguments it received. Variants, each followed by restore and `verify.sh`: INSERT 1 row into a counted table; DELETE 1 row; UPDATE a `timestamptz` of one row; INSERT a new row into `_prisma_migrations` (a newer "latest migration" appears after the snapshot); INSERT into `email_outbox` (excluded). Expected: the manifest holds the **pre-write** count and migration, the restored table holds the same, `verify.sh` passes, exit 0. A table created after the export is neither in the dump nor in the manifest, and `verify.sh` passes | S | manifest vs restored counts per variant |
| AC1-21 | **Control: the detector can go red (test the test).** Same shim, but it drops the `--snapshot=<id>` argument so `pg_dump` takes its own, later snapshot. `verify.sh` must **fail** on the table the shim wrote to, with the table name in the message. If it passes, the harness is broken (test defect, not a product pass). Run once per variant of AC1-20 | S | red result per variant |
| AC1-22 | **The session stays open and commits after `pg_dump`.** While `pg_dump` runs, `pg_stat_activity` shows one session of the backup role in state `idle in transaction`, `xact_start` earlier than `pg_dump`'s own session, `backend_xmin` not null. The id given to `pg_dump` matches `^[0-9A-F]{8}-[0-9A-F]{8}-[0-9]+$`. The scratch server runs with `log_statement=all`, `log_connections=on`, `log_disconnections=on`, `log_line_prefix='%m [%p] %a '`: on success the exporting session's `COMMIT` is logged **after** `pg_dump`'s disconnection. After `backup.sh` exits, zero sessions of that role remain within 5 s, for success, for a `pg_dump` that exits 1 after output, for SIGTERM and for SIGINT sent to `backup.sh` | S | activity rows, server log excerpt, exit codes |
| AC1-23 | **The exporting session ends early.** The shim terminates it with `pg_terminate_backend` just before `pg_dump` starts: `pg_dump` fails (invalid snapshot), `backup.sh` exits non-zero in under 30 s (no hang on the coprocess or pipe), one-line reason, no manifest, nothing a later step could upload. Also: the shim makes `pg_dump` exit 1 after writing 1 KB: the job fails and the session is gone | S | exit codes, time, folder listing |
| AC1-24 | **Snapshot refused fails closed.** A server or shim that makes `pg_export_snapshot()` error, and a `pg_dump` that prints `invalid snapshot identifier` and exits 1 (the Neon-refusal shapes): non-zero exit, a one-line message that names the snapshot step, **no** manifest, no silent fall-back to unsnapshotted counts or to the count-the-dump method. (The decided fallback is a later change after the first hosted run, AC1-29; before it exists, refusal must be an error, never a quiet downgrade) | S | exit, message, folder |
| AC1-25 | **No leftovers.** SIGTERM `backup.sh` mid-dump: no `psql` process, no named pipe or temp file in the output folder or `TMPDIR`, no plaintext dump (AC3-01 holds), exit non-zero. Two `backup.sh` runs in parallel into different folders: two sessions, two different snapshot ids, both succeed and both restore to the counts they recorded | S | `ps` in the container, listing |
| AC1-26 | **The read-only role can do all of it.** With `nutrelia_backup` made by the README role script (run verbatim, owner role named `neondb_owner`): `pg_export_snapshot()`, the counts of every table including one the owner created afterwards (default privileges), and `pg_dump --snapshot` work. A table without `SELECT` makes the count fail with a permission error and the job fail (extends AC4-10: the count session now fails first, with no partial manifest) | S | outputs |
| AC1-27 | **One definition of the shared parts.** The latest-migration query (`finished_at IS NOT NULL AND rolled_back_at IS NULL`, highest `migration_name`) and the excluded-table list exist once, in `lib.sh`, and `backup.sh`, `verify.sh` use them (scan: the query text occurs once in `ops/backup/`; the string `email_outbox` occurs only in `lib.sh` among the `.sh` files, README aside). Mutation in a temp copy: add `qa226_x` to the `lib.sh` list: `pg_dump` excludes its data, the manifest marks it "data excluded", the restored copy has 0 rows and `verify.sh` passes (no false failure from a list that lives in two places) | A + S | scan, mutation result |
| AC1-28 | **Soak with live writes (the old AC1-12 loop, now secondary).** A second connection inserts one row every 50 ms into a counted table while `backup.sh` runs; 5 runs on a table set of at least 20,000 rows so the dump lasts a second or more; each restores and passes `verify.sh`. Any failure is **Sev-2** with the run list, because the AC says "never cause a mismatch" | S | 5 runs listed |
| AC1-29 | **Fallback cases, written now, run only if the developer switches to count-the-dump after Neon refuses the import (§9.7 OQ-5 point 4).** FB-1 the manifest count of every table equals QA's own count of the `COPY` rows in `pg_restore --data-only -f -`; FB-2 the AC1-20 shim run still passes; FB-3 the README states the switch and why; FB-4 the weakness the architect accepted is recorded: this method cannot see a table whose data a wrong `--exclude-table-data` pattern dropped, so AC1-10 and AC1-27 (the excluded list is exactly `email_outbox`, in the manifest and in `lib.sh`) are the compensating checks and must still pass | S (conditional) | per case |
| AC1-30 | **First hosted run after H6a: does Neon accept the snapshot import for `nutrelia_backup`?** Green run = yes, record the run URL. A red run whose log shows a snapshot error (`pg_export_snapshot`, `invalid snapshot identifier`, permission) is **the decided trigger for the fallback, not a product defect**: QA records the run URL and message, tells the developer and architect, and re-runs AC1-29 after the switch. Any other red cause is triaged normally | N | run URL, log line |
| AC1-31 | **Observation (no pass or fail; accepted by the architect in v1.0.34, point (c)).** The exporting transaction reads every table, so it holds `AccessShareLock` on all of them for the dump's length. `pg_dump` takes the same `ACCESS SHARE` locks with or without the exported snapshot, so the OQ-5 rule adds only the count session's few seconds. A concurrent `ALTER TABLE` (for example `prisma migrate deploy` on a preview deploy during one of the two daily backups, 02:47 and 14:47 IST) waits until the backup ends. QA measures the wait on the synthetic set from `pg_locks` and passes the number to reviewer-performance; no fail | S | seconds, `pg_locks` rows |

## 4. AC-2 Silent when switched off (negative, P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC2-01 | The §2 table: every row evaluates as shown, including the "only `true`" values and no `needs:` link from `backup` to `selftest` (a `needs` would also skip `backup` on schedule even when on) | A | oracle table |
| AC2-02 | `backup` has `if: vars.BACKUP_ENABLED == 'true' && github.event_name != 'pull_request'` or an equivalent that gives the same table; the condition sits on the **job** (a step-level condition would still start the container, install packages and use minutes) | A | YAML scan |
| AC2-03 | On the story PR the `backup` job shows **skipped**, `selftest` runs (BACKUP_ENABLED is unset until H6a) | H | check list |
| AC2-04 | After merge and before H6a, the scheduled runs (09:17 and 21:17 UTC) show no failed job and no billed step: `gh run list --workflow backup.yml` conclusions are `skipped` or `success`, never `failure`; `gh run view <id> --json jobs` shows `backup` skipped and no `selftest` | H (after merge) | list for the days 5 to 6 Jan |
| AC2-05 | No failure mail: no Actions failure mail reaches Santhosh for any run in AC2-04 (he confirms at the H6a request, one line) | N-owner | his answer |
| AC2-06 | `schedule` is exactly `17 9,21 * * *`; two fires a day, 12 h apart, minute 17, so the largest planned gap is 12 h (RPO 24 h has 12 h of slack). Any comment on the line that converts to IST agrees: 09:17 UTC is 14:47 IST and 21:17 UTC is 02:47 IST | A | cron parse |

## 5. AC-3 Artifact content and secrecy (P1)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC3-01 | **Only two files.** After `backup.sh` the output folder (and the `upload-artifact` `path`) holds the encrypted dump and `manifest.txt` and nothing else: no `*.dump`, no `*.sql`, no `.tmp`, no key. Scan: no file starts with the custom-format magic `PGDMP` and none contains `PGDMP` after the first bytes | S | folder listing, magic scan |
| AC3-02 | **Encrypted for real.** The dump file starts with the age header (`age-encryption.org/v1`), `pg_restore --list` on it fails, `age -d` with a different throwaway key fails and leaves no output file, `age -d` with the right key gives a file that starts `PGDMP` | S | outputs |
| AC3-03 | **Plaintext removed on failure too.** With an invalid recipient (`BACKUP_AGE_RECIPIENT` empty, garbage, or a sentinel that looks like `AGE-SECRET-KEY-1QA226SENTINEL`), `backup.sh` fails and the output folder holds no plaintext dump. The sentinel does **not** appear in stdout or stderr (an identity mistaken for a recipient must not be echoed) | S | exit code, grep 0 |
| AC3-04 | **Upload step.** `actions/upload-artifact` has `name: backup-<UTC timestamp>`, `retention-days: 35`, `if-no-files-found: error`, an explicit `path` list (not a folder glob that could add a stray file), no `overwrite`, and the pinned SHA of AC-6 | A | YAML scan |
| AC3-05 | **Name is legal and UTC.** The artifact name contains none of `" : < > | * ? \ /`, CR or LF (a colon from ISO-8601 time makes the upload fail), starts `backup-`, parses as a UTC instant within 2 min of the run, and equals the manifest time to the minute. Format is not fixed by the AC; QA asserts these properties. Run under `TZ=Asia/Kolkata`, `TZ=America/Los_Angeles`, `TZ=Pacific/Kiritimati`: the name is the same UTC instant, never local time | S | names for 3 zones |
| AC3-06 | **Manifest content.** Plaintext, contains the UTC time (marked UTC or `Z`), `pg_dump --version`, the latest applied migration and one exact row count per table, `email_outbox` marked "data excluded". It contains no `://`, no `@host`, no role name, no password, no database host, no personal data; only table names and numbers | S | grep list, content review |
| AC3-07 | **Secret-sentinel run.** The scratch role has a sentinel password `qa226-pw-SENTINEL-<random>` and the URL carries it. Full stdout, stderr and the output folder, for a success run **and** for each AC-4 failure run, contain neither the whole URL, the password, nor the user:host pair. Scripts contain no `set -x`, `bash -x`, `pg_dump -v`/`--verbose`, `env`, `printenv`, `declare -p`, `echo "$BACKUP_DATABASE_URL"` or `curl` | S + A | grep count 0 per run |
| AC3-08 | **Hostile characters in the URL.** A password with `$ ' " ; & % ! backtick`, space-free but shell-active (percent-encoded in the URL), and a URL that contains `;touch <flag file>`: the dump works for the legal one; for the hostile one no file is created (no `eval`, no unquoted expansion) | S | flag file absent |
| AC3-09 | **Missing settings.** `BACKUP_DATABASE_URL` or `BACKUP_AGE_RECIPIENT` unset or empty: non-zero exit, a message that names the variable (not its value), no empty artifact. `set -u` stops it before any `pg_dump` | S | exit code, message |
| AC3-10 | **Size warning.** Encrypted file well under 5 MB: no warning. Well over (about 6 MB of incompressible scratch rows): a warning line appears, exit is 0, the artifact is still produced. The AC does not fix whether 5 MB is 5,000,000 or 5,242,880 bytes, so QA tests only below 4.9 MB and above 5.3 MB | S | exit codes, lines |
| AC3-11 | **Concurrency and timeout.** `concurrency: backup` without `cancel-in-progress: true` (a second run waits, a running one is never cancelled); `timeout-minutes: 10` | A | YAML scan |
| AC3-12 | **Hosted run with the real secret (after H6a).** A dispatched run uploads `backup-<UTC>`; listing the downloaded artifact shows exactly two files; `gh api` shows `expires_at` about 35 days after `created_at`; the job log has no `postgres://`, `postgresql://`, `@ep-`, `neon.tech`, `npg_`, password or key text (grep of the log); the masked `***` appears where the secret was used | N | run URL, `unzip -l`, grep count 0 |
| AC3-13 **SUPERSEDED v0.2** (by AC4-15..AC4-24) | **[Superseded: the guard is required by the architect (OQ-8) and is part of AC-4.]** **The URL is the direct one.** `BACKUP_DATABASE_URL` must not be the pooled address (host containing `-pooler`; architecture says direct, non-pooled). Local: README tells the owner which one; if `backup.sh` has a guard, a URL with `-pooler` in the host fails with a clear message; if it has none, record it and add it to the owner's H6a check | S + N-owner | message or README line |

## 6. AC-4 Bad dumps fail the job (negative, P1)

All run with `backup.sh` end to end. Pass criterion for each: **non-zero exit, a one-line reason on stderr, no artifact
folder content that a later step could upload** (with `if-no-files-found: error` this also stops the upload), no secret in
the output (AC3-07 applies to every run here).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-01 | **Empty dump:** fake `pg_dump` writes 0 bytes and exits 0 | S | exit, message |
| AC4-02 | **No `_prisma_migrations`:** a valid dump of a database that has no such table (a fresh scratch database): the `pg_restore --list` check refuses it | S | exit, message names the table |
| AC4-03 | **Truncated, exit 0:** fake `pg_dump` cuts the stream at 0 B, 10 B, 1 KB, 50 % and size minus 1 byte, and exits 0. Each must fail. If a cut that `pg_restore --list` cannot see (data area) passes, AC-4 is not met for "truncated": defect to the developer, Sev-2, with the cut offsets as evidence (the fix is theirs) | S | one result per offset |
| AC4-04 | **`pg_dump` dies mid-stream:** a second session runs `pg_terminate_backend` on the dumping session after it has started: `pg_dump` exits non-zero, `pipefail` carries it, job fails, no half file left | S | exit, folder empty of dumps |
| AC4-05 | **Unreachable, refused:** URL to a loopback port with nothing listening | S | exit, time under 30 s |
| AC4-06 | **Unreachable, name does not resolve** (a `.invalid` host) | S | exit |
| AC4-07 | **Wrong password, role without CONNECT, database that does not exist** | S | three exits, no password in output |
| AC4-08 | **Blackholed address** (an address from the documentation range, no answer): the script may wait; the job must still end within `timeout-minutes: 10`. QA records how long the script itself waits; with no connect timeout it is the workflow limit that ends it, which is acceptable for AC-4 but goes in the report | S + A | seconds, YAML limit |
| AC4-09 | **Malformed URL** (`postgres//x`, empty host, unmatched bracket): fails, and libpq's own message does not echo the URL | S | grep 0 |
| AC4-10 | **Read-only role missing a grant:** the `nutrelia_backup` role without `SELECT` on one table: `pg_dump` fails, the job fails (a partial backup is worse than none) | S | exit |
| AC4-11 | **Fail closed on encryption:** `age` missing from `PATH`, or exits non-zero: job fails; no plaintext left (AC3-03) | S | exit |
| AC4-12 | **Disk or write failure:** output folder not writable or full (a size-limited tmpfs in the container): fails, does not report success | S | exit |
| AC4-13 | **Mail target (the mail half).** `schedule` line changed last by `sankumar76`; mail reaches that account. GitHub sends a scheduled run's failure mail to the user who last changed the cron line, and a manual run's to the user who triggered it, so a deliberate failing **dispatch** only proves that Santhosh's Actions notification settings deliver mail, not that the scheduled path does. Recorded as a residual risk (§11); owner check O-4 | N-owner | his confirmation |
| AC4-14 | **No fake green.** In the PR, a `continue-on-error`, `|| true`, `set +e` or a `if: always()` upload step anywhere in `backup.sh`, `restore.sh`, `verify.sh`, `restore-drill.sh`, `lib.sh` or the `backup` job is a finding (v0.2: `lib.sh` is sourced, so a `set +e` there would silently switch off `set -e` in its callers; `set -euo pipefail` stays the first statement of each executed script and `lib.sh` must not weaken it). `set -euo pipefail` is the first statement of every `ops/backup/*.sh` | A | scan |

### 6a. AC-4 v0.2: the pooled address is refused before any connection (P1)

Rule under test (architecture §9.7 OQ-8): `lib.sh` defines `refuse_pooled_url <VARIABLE NAME>`, which lower-cases the value and
fails if it contains `-pooler.` anywhere, before any connection, with a message that names the variable and never prints the
value. `backup.sh` calls it for `BACKUP_DATABASE_URL`, `restore.sh` for `--target-url`, `restore-drill.sh` never. A password
that contains `-pooler.` is refused too (fails closed) and the message tells the owner why. Sentinels in the cases below are
random tokens made at run time (`qa226-host-<random>`, `qa226-user-<random>`, `qa226-pw-<random>`, `qa226-db-<random>`).

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC4-15 | **Every pooled form is refused by `backup.sh`** (data-driven list, each run separately): (1) `postgres://<user>:<pw>@ep-<sentinel>-pooler.us-east-2.aws.neon.tech/<db>?sslmode=require`; (2) the same with `-POOLER.`; (3) mixed case `-Pooler.`; (4) key-value form `host=ep-<sentinel>-pooler.region.aws.neon.tech dbname=<db> user=<u> password=<pw>`; (5) `postgresql://` scheme; (6) **a working URL to the throwaway server with `&application_name=qa226-pooler.x` appended**, which would succeed if the guard were missing (this is what makes the negative non-vacuous); (7) `-pooler.` inside the **password**; (8) `-pooler.` inside the database name. Expected for each: non-zero exit, exactly one stderr line that contains `BACKUP_DATABASE_URL` and tells the owner to use the direct (unpooled) connection string, no output folder content, no manifest. For (7) the line also says why the value was refused | S | exit, stderr per form |
| AC4-16 | **Boundaries, not refused.** The rule is the substring `-pooler.` only. These are **not** refused by the guard and go on to their normal outcome: a direct Neon-style host `ep-<sentinel>.us-east-2.aws.neon.tech` (the run then fails at connect with libpq's message, not the refusal), `qa226pooler.example` (no hyphen), `ep-x-pooler:5432` and `ep-x-pooler-db` and `ep-x-pooler/db` (no dot after), `-pooled.`, and a working loopback URL with `application_name=qa226`, which must succeed end to end. Records the exact rule for the README | S | per form: outcome and message |
| AC4-17 | **Before any connection.** (a) With shims for `psql`, `pg_dump`, `pg_restore`, `pg_isready`, `age`, `gh`, `curl` and `nc` first on `PATH`, each appending its name to a log and exiting 0, a pooled-URL run leaves the log **empty**: the refusal precedes every external command. (b) With form (6) the scratch server's connection log (`log_connections=on`) gains **zero** lines during the run. (c) With a host that cannot resolve (`ep-<sentinel>-pooler.invalid`) the message is the refusal, not a name-resolution error, and it appears in under 2 s (no connect timeout waited) | S | empty shim log, zero log lines, time |
| AC4-18 | **The message names the variable and never the value.** For every form in AC4-15, stdout and stderr contain none of: the whole value, the host, the user, the password, the database name (each sentinel counted, expected 0), and `-pooler.` appears at most once, as the rule text, never as part of the value's neighbouring characters. The same holds with `bash -x` **not** set (the scripts have no `set -x`, AC3-07) and for the unset and empty cases: an unset or empty `BACKUP_DATABASE_URL` still gets the AC3-09 "missing" message, never a pooled message and never bash's `unbound variable` text with a value | S | grep counts |
| AC4-19 | **Order against the other checks.** Pooled URL plus an unset or invalid `BACKUP_AGE_RECIPIENT`, and pooled URL plus `age` missing: the job fails either way and still opens no connection. QA records which message comes first (observation); neither message contains a part of the value | S | exit, messages |
| AC4-20 | **`restore.sh --target-url` refuses a pooled address the same way.** Forms (1), (2), (4), (6), (7) of AC4-15 as the target. Expected: non-zero exit, a message that names `--target-url` (not the value), empty shim log, zero server connection lines. The target is **untouched**: a populated target database keeps its rows and its zone setting (`pg_db_role_setting` unchanged, no `ALTER` ran), with and without `--clean` (nothing dropped, counts equal to before). The key file and the dump are not changed | S | exit, message, before and after counts |
| AC4-21 | **No false refusal in `restore.sh`.** With a pooled `BACKUP_DATABASE_URL` in the environment and a valid direct `--target-url`, `restore.sh` restores and passes `verify.sh` (it never reads the variable, AC7-09). A direct `--target-url` with `?sslmode=disable`, a port and a percent-encoded password is accepted | S | exit 0 |
| AC4-22 | **`restore-drill.sh` does not call the guard.** Run with a pooled `BACKUP_DATABASE_URL` in the environment: the drill still passes, because it restores into its own local container and never reads that variable. Static: `refuse_pooled_url` does not occur in `restore-drill.sh` (if it does, harmless, observation) and the scratch container's name and connection string contain no `-pooler.` | S + A | exit, scan |
| AC4-23 | **One implementation (static).** `refuse_pooled_url` is defined exactly once, in `lib.sh`; `backup.sh` and `restore.sh` source `lib.sh` from the script's own directory (the cases run from another working directory and from a path with a space); the literal `-pooler.` appears in no `.sh` file other than `lib.sh`; each call passes the variable or flag **name**; the value is lower-cased for the match, never `eval`ed and never echoed; the call comes before the first `psql`, `pg_dump`, `pg_restore` or `pg_isready` line in file order. `lib.sh` has no side effect when sourced (no output, no `exit`, no `cd`), is LF, and is covered by AC5-14 and AC3-07 | A | scan |
| AC4-24 | **Owner path (after H6a).** The README H6a step tells the owner to use the direct string and check for no `-pooler` and `sslmode=require` (O-5). If Santhosh ever pastes the pooled one, the first dispatched run fails in seconds with the variable-name message and no Neon connection (the run log shows no `pg_dump` line); the failure mail goes to `sankumar76` (AC4-13). QA reads the first run's log for this if a pooled paste happens; otherwise the owner check is the evidence | N-owner | O-5 answer |

## 7. AC-5 Restore drill (P2)

The drill cannot download a real backup before H6a. Pre-H6a cases use the fake `gh` (serves a run list and a local
artifact made by `backup.sh` with a throwaway key). The real `gh` calls (list, download, `--json` field names, artifact name
pattern) are proven in the first hosted run after H6a (AC5-18) and in H6c.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC5-01 | **Happy path, Git Bash, from a path with a space:** `restore-drill.sh --key <file>` downloads the latest successful run's artifact into `.claude/tmp/restore-drill/` (gitignored), starts a scratch `postgres:17-bookworm`, decrypts and restores inside it, runs `verify.sh`, writes the report, exits 0 on PASS | S | report, exit code |
| AC5-02 | **Only Docker and `gh`.** Run with a `PATH` that has no `psql`, `pg_dump`, `pg_restore`, `age`, `jq`, `python`, `node`: it still works; every tool it needs is inside the container or part of Git Bash | S | run log |
| AC5-03 | **Report fields.** Backup time (UTC), backup age at drill start, the gaps between the last 14 successful runs with the largest marked, the duration of each step, and PASS or FAIL. No connection string, no container password, no key text | S | report |
| AC5-04 | **Latest successful, not latest.** Fake list newest-first: failed, skipped (BACKUP_ENABLED off), success A, success B: the drill uses A. A success run with no artifact (a skipped `backup` job, or an artifact past the 35 days) is not chosen or fails with a named reason; it never ends in a false PASS | S | chosen run id |
| AC5-05 | **No successful backup at all** (empty list, only failures, only skipped): FAIL report or clear message, non-zero exit, no container left, no download attempted | S | exit, `docker ps -a` |
| AC5-06 | **Gap arithmetic, boundaries** on synthetic run lists: 14 runs 12 h apart (largest 12 h); one gap of exactly 24 h 00 min; 24 h 01 min; the last 14 only when 20 exist (13 gaps, older ones ignored); fewer than 14 (10 runs: 9 gaps, the report says "10 of 14 runs"); 2 runs (1 gap); 1 run (no gap, no divide-by-zero or blank); list out of order | S | table of inputs and outputs |
| AC5-07 | **The 14 are 14 successful runs.** Interleave failed and skipped runs among the successes: the gap list still covers 14 successes (a `--limit 14` taken before filtering would show fewer) | S | count in report |
| AC5-08 | **Time zones.** Run under `TZ=Asia/Kolkata`, `TZ=America/Los_Angeles` and `TZ=UTC`: same gaps, same ages (to the second given a fixed "now"), report times labelled UTC. A pair of runs `2027-03-13T21:17:00Z` and `2027-03-14T09:17:00Z` (the Los Angeles clock change falls between them) must give 12 h, not 11 or 13 | S | three reports equal |
| AC5-09 | **Scratch container.** Random password differs between two runs; no published port (`docker inspect` shows empty port bindings); no volume left (`docker volume ls -f dangling=true` unchanged, the image's anonymous data volume is removed with the container); name unique per run; the key file mounted **read-only** (`docker inspect` Mounts `RW=false`) | S | inspect output |
| AC5-10 | **Cleanup on success.** After exit: container gone (`docker ps -a`), no file that starts `PGDMP` anywhere under the drill folder or the OS temp folder, no decrypted copy, no password in a leftover file | S | scan |
| AC5-11 | **Cleanup on failure and on interrupt.** Wrong key, corrupt artifact, `verify.sh` failing (target poisoned), `docker` stopped midway, SIGINT and SIGTERM sent to the script during restore: container removed and decrypted data removed in every case; exit non-zero; report says FAIL where a report can be written | S | per-case listing |
| AC5-12 | **Bad invocation.** No `--key`; key file missing, empty or unreadable; key file that is the public key; unknown flag: usage message, non-zero, nothing downloaded, no container. Key path with spaces and a parenthesis works | S | exit, message |
| AC5-13 | **Prerequisites missing.** `docker` not running; `gh` not signed in; no network: one clear line each, non-zero, no stack of shell errors | S | messages |
| AC5-14 | **Line endings and mode.** `git ls-files --eol ops/backup` shows `w/lf` for every `.sh` (`.gitattributes` has `*.sh text eol=lf`); a copy checked out with `autocrlf=true` still runs; shebang `#!/usr/bin/env bash`; mode 100755 if the workflow or README runs a script directly | A | git output |
| AC5-15 **SUPERSEDED IN PART v0.2** (poisoning is now done by the drill itself, AC5-19..AC5-21; the "`verify.sh` runs inside the container" half stays) | **Drill step on the restored database.** The drill ends with `verify.sh` inside the container, so the AC-7 and AC-8 checks apply to the drill path as well: poison the container's server zone (`-c timezone=Asia/Kolkata` via a test image option) and the drill still reports PASS only because `restore.sh` set UTC | S | report |
| AC5-16 | **Duration.** Step durations are real (non-zero, ordered, sum within a few percent of wall time) and RTO evidence is plausible: a small synthetic backup drills in minutes (RTO 8 h) | S | report |
| AC5-17 | **No side effects on the shared database.** During every S case no connection is made to `nutrelia-db` unless the case is a C case; the drill never reads `.env*` or `DATABASE_URL` | S | `pg_stat_activity` of the Compose db unchanged |
| AC5-18 | **Real `gh` (after the first hosted backup, or in H6c).** The first run of `restore-drill.sh` with the real `gh` finds the run by `gh run list --workflow backup.yml`, downloads the artifact, restores and passes. If the real field names or the artifact name differ from the shim, that is a defect against AC-5 and the shim is fixed | N | drill report from Santhosh or from QA with his key file |
| AC5-19 | **The drill's scratch container starts with `TZ=Asia/Kolkata`** (design inside AC-5, §9.7 OQ-9 point 5). `docker inspect` Config.Env shows `TZ=Asia/Kolkata`, and no `PGTZ`, no `PGOPTIONS`, no `timezone` startup argument, on the container or in any `docker exec`. A `createdb`-made target on it reports `Asia/Kolkata` | S | inspect output, `SHOW TIME ZONE` |
| AC5-20 | **Exact `Asia/Kolkata` check before `restore.sh`, non-vacuous (v0.3; v0.2 said "not-UTC").** A `docker` shim on `PATH` strips the `-e TZ=...` argument, so the scratch server starts in UTC; a second shim variant replaces it with `-e TZ=GMT` and a third with `-e TZ=Etc/UTC`. In every variant the drill must end **FAIL** with a named reason (the new database reports `<value>`, expected `Asia/Kolkata`, so the C41 check would be vacuous), exit non-zero, container and decrypted data removed, never PASS. The check compares exactly: `GMT` and `Etc/UTC` are not accepted as "not UTC" | S | report, exit, `docker ps -a` |
| AC5-21 | **The drill proves C41 on restored data.** On the normal path the report or the run output states the observed zone before restore (not UTC) and after (`UTC`). Mutation: run the drill from a temp copy of `ops/backup/` whose `restore.sh` has no `ALTER`: the drill ends **FAIL** (`verify.sh` reads `Asia/Kolkata`), not PASS | S | output lines, mutation result |

Wording for the product-owner (open question OQ-2, **closed v0.2**: PO ruling in Jira 15710 and AC-5 text: a largest gap above 24 h makes the report FAIL, 24 h 00 min passes, 24 h 01 min fails, fewer than 14 runs is not a FAIL by itself, fewer than 2 runs is a FAIL. AC5-06 gets the verdict expectations in §7 note below): v0.1 text, kept: AC-5 says the report ends in "PASS or FAIL" but does not say whether a
gap above 24 h makes it FAIL, or whether fewer than 14 runs can PASS. QA tests the stated report fields and the arithmetic
either way; the verdict rule is asked, not assumed.

**v0.2 verdict expectations for AC5-06 and AC5-07 (from the PO ruling in the AC-5 text):** PASS needs restore ok, `verify.sh`
ok, at least 2 successful runs and a largest gap of at most 24 h 00 min. Cases: gap exactly 24 h 00 min with everything else ok
is PASS; 24 h 01 min is FAIL naming "gap over 24 h"; 10 runs 12 h apart is PASS and the report says "10 of 14"; 2 runs is PASS
if the gap is within 24 h; 1 run is FAIL naming "fewer than 2 runs", with no divide-by-zero or blank; a failed restore or a
failed `verify.sh` is FAIL whatever the gaps are, and the reason names the restore or the verify step first.

## 8. AC-6 Workflow security (P2; read by reviewer-security, QA adds an automated equivalent)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | Top-level `permissions: contents: read` and nothing broader at any level (`write-all`, `contents: write`, `id-token`, `actions: write` fail); no job re-declares a wider block | A | YAML scan |
| AC6-02 | Every `uses:` is a 40-hex commit SHA with the version in a comment (as in `ci.yml`); no tag, branch or `@main`; a data-driven scan over every `uses:` in the file | A | scan |
| AC6-03 | `secrets.BACKUP_DATABASE_URL` (and any other `secrets.*`) occurs **only** under `jobs.backup` (PO ruling §8.20.11, OQ-10 closed; AC-6 reads this way in Jira since 15732): not in top-level `env`, `defaults`, `selftest`, a reusable `with`, nor `secrets: inherit`; it is passed through a step's `env:`, never inlined into a `run:` text (`${{ secrets.X }}` inside a script is expanded before the shell and is an injection and masking risk). The bare **name** `BACKUP_DATABASE_URL` as an `env:` key in `selftest` is allowed when its value is the loopback literal of AC1-03 (fixtures: a `selftest` with `${{ secrets.BACKUP_DATABASE_URL }}` fails; one with a loopback literal passes; one with a non-loopback host literal fails). No step prints it. [v0.2 wording asked the product-owner to confirm; confirmed.] | A | scan |
| AC6-04 | No step prints it: no `echo`/`printf`/`cat` of the variable, no `set -x`, no `ACTIONS_STEP_DEBUG` or `ACTIONS_RUNNER_DEBUG` set, no `env`/`printenv`, no `--verbose` that echoes a URL; `$GITHUB_STEP_SUMMARY` and `$GITHUB_OUTPUT` are not written with it | A | scan |
| AC6-05 | No `pull_request_target` and no `workflow_run` trigger; `backup` cannot run for a pull request (AC-2 table) | A | scan |
| AC6-06 | `container:` image is `postgres:17-bookworm` (major 17, a tag, not a digest). Recorded for reviewer-security as an observation: the AC pins actions, not images, and `apt-get install age` is unpinned. Not a QA fail | A | note |
| AC6-07 | A real workflow linter run (for example the public `actionlint` image, one-off `docker run`, nothing added to the project) reports no error; optional, used for exploratory depth | S | output |
| AC6-08 | Existing scans that enumerate `.github/workflows/*.yml` and `git ls-files` (NUT-11, NUT-12 acceptance, Gitleaks job, session-zone guard) stay green with the new files | A | `npm test`, CI |

## 9. AC-7 `restore.sh` sets the database zone to UTC before `pg_restore` (P1)

All AC-7 and AC-8 cases are provable **before H6a**: they need only a PostgreSQL server and a database the script can alter.
Neon adds only the owner role and the `GMT` default (§10, N column).

Target states used (poison): **T0** fresh `CREATE DATABASE` on a server whose default is `Asia/Kolkata` (v0.2: the server is started with `-e TZ=Asia/Kolkata`, as the selftest does); **T1** target with
`ALTER DATABASE … SET timezone TO 'America/Los_Angeles'`; **T2** `'Pacific/Kiritimati'` (+14, local date ahead); **T3** `'GMT'`
(Neon's default; looks like UTC, is not the string `UTC`); **T4** already `'UTC'`.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-01 | T0, T1, T2, T3: after `restore.sh` succeeds, a **fresh** connection to the target says `SHOW TIME ZONE` = `UTC` and `pg_db_role_setting` has `timezone=UTC` for that database (the setting row, not just the output: a server that already defaults to UTC would also show `UTC`) | S | query output per state |
| AC7-02 | T4: idempotent, same result, no error; second run with `--clean` into the same database also passes | S | exit codes |
| AC7-03 | **Order: before `pg_restore`.** Feed a corrupt dump so `pg_restore` fails: `restore.sh` exits non-zero **and** the setting is already `UTC` (the `ALTER` ran first). A scan that only compares line order in the file is not enough; this proves the runtime order. A recording shim for `psql` and `pg_restore` (log of invocations with timestamps) is the second evidence | S | exit, query output, shim log |
| AC7-04 | **Only the target changes.** `pg_db_role_setting` rows before and after differ in exactly one row (the target); the source database, `postgres`, `template1` and any role-level setting are untouched | S | before/after diff |
| AC7-05 | **Database names that need quoting.** Targets named `qa226 Target-DB`, `QA226_Mixed`, and `qa226"quote` (a double quote): the statement is built with identifier quoting, no SQL error, no injection (a database named `x'; DROP …` is not creatable here, so the case uses a name that contains `'`) | S | exit, setting present |
| AC7-06 | **Name comes from the connection, not from text parsing.** Target URL forms: with and without a port, percent-encoded user and password, `?sslmode=disable`, a trailing slash, `postgresql://` and `postgres://`, a `host=` key-value string if accepted: the `ALTER` always hits the database the data went to | S | setting on the right database |
| AC7-07 | **Privilege.** A role that can create objects but does not own the database (the A-ARCH-14 case): `restore.sh` fails **before** `pg_restore`, non-zero, one clear line (owner needed, see architecture §5.3 runbook), no data restored, no leaked URL. It does not continue with a warning | S | exit, table count 0 |
| AC7-08 | **No collateral.** Wrong key, missing key file, missing `--target-url`, `--target-url` equal to nothing: none of them changes any database setting (the `ALTER` is not run on an argument error) | S | `pg_db_role_setting` unchanged |
| AC7-09 | **Never defaults to the source.** With only `BACKUP_DATABASE_URL` in the environment and no `--target-url`, `restore.sh` refuses with usage and touches nothing; no fallback to `BACKUP_DATABASE_URL` or `DATABASE_URL*` anywhere in the file (a restore pointed at the production-like source with `--clean` would be destructive) | S + A | exit, scan |
| AC7-10 | **`--clean` path.** Restore with `--clean` into a populated database whose rows were edited: rows return to the dump values, zone is `UTC`, `verify.sh` passes; without `--clean` into a populated database `pg_restore --exit-on-error` stops, exit non-zero, no partial success reported | S | counts |
| AC7-11 | **Instants and local days survive the restore** (links AC1-15): after T0 restore, `to_char(col AT TIME ZONE 'UTC', …)` of every `timestamptz` equals the source's, and a `lt` filter at a boundary instant keeps and drops the same rows in source and target (the DEF-015 failure shape) | S | equal output |
| AC7-12 **SUPERSEDED v0.2** (by AC7-15..AC7-20, AC7-23) | **[Superseded: the poison route is decided (OQ-9 option iii): the service container's `TZ`, never an `ALTER DATABASE`, never a file in `tests/`. P-3 stays, see AC7-21.]** **The selftest covers it, non-vacuously.** In the workflow, the second database is poisoned (for example `ALTER DATABASE <target> SET timezone TO 'Asia/Kolkata'`, or created on a server started with a non-UTC default) **before** `restore.sh`; otherwise the stock Postgres container is already UTC and the self-test would pass without the `ALTER`. Probe P-3 (hosted): throwaway branch removes the `ALTER` line from `restore.sh`: `selftest` must go **red**. If it stays green, "the `selftest` job covers it" is not true and AC-7 fails (Sev-2) | A + H | YAML scan; red run URL |
| AC7-13 | **The statement.** `restore.sh` contains one `ALTER DATABASE … SET timezone TO 'UTC'` (any quoting form; QA asserts the effect in AC7-01..11 and only scans for the words) and no other `SET`/`RESET`/`PGTZ`/`PGOPTIONS`/`TimeZone=` (architecture §5.3 rule 4) | A | scan |
| AC7-14 **SUPERSEDED v0.2** (by §10a AC9-01..AC9-16; no longer conditional) | **[Superseded: the guard extension is AC-9.]** **Session-zone guard (see §12 and OQ-4).** Once the guard scans `ops/backup/` and the root inputs, `restore.sh`'s `ALTER` is the second path-and-content allow-list entry, `backup.sh`, `verify.sh`, `restore-drill.sh`, the README code blocks and `backup.yml` carry no pattern, and each new input kind has a flagged fixture | A | `tests/config/session-zone-guard.test.ts` |

### 9a. AC-7 v0.2: the selftest poisons through the service container's `TZ` and checks both zones before `restore.sh` (P1)

Rule under test (architecture §9.7 OQ-9, option iii): the `selftest` Postgres 17 service container has `env: TZ: Asia/Kolkata`;
initdb makes that the cluster default; the migrated source database is `UTC` (rule 1); a `createdb` database inherits
`Asia/Kolkata`; a job step before `restore.sh` fails unless a fresh `SHOW TIME ZONE` returns `UTC` for the source and
exactly `Asia/Kolkata` for the second database (v1.0.34; v1.0.32 said "something else", which a zero-offset `GMT` would pass) ("AC-7 would be vacuous"). No statement, no third guard entry, nothing in `tests/`.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC7-15 | **`TZ` is set on the right thing, with the exact value.** `jobs.selftest.services.<id>.env.TZ` exists and equals `Asia/Kolkata` exactly (read from the YAML; if AC7-18 shows that the image reports an alias, the value is that reported name, per the architect, and the report says so); the image is Postgres major 17. A `TZ` only at `jobs.selftest.env` or in a step `env` is **not** enough and fails (it poisons the runner's shell, not the server; fixture for this). Fixtures that fail: `TZ: GMT`, `TZ: UTC`, `TZ: Etc/UTC`, `TZ: Europe/London` (zero offset in winter), a missing `TZ`. [v0.2 rule "non-zero offset in both January and July" is replaced by the exact value, which implies it.] **Cross-check:** the string the precondition step compares the second database with is the same literal as the service `TZ` (a drift between the two would make the check pass or fail for the wrong reason). `selftest` contains no `PGTZ`, `PGOPTIONS`, `-c timezone`, `ALTER ... SET timezone`, `SET`/`RESET` of the zone, and no `psql -f` or `-f` of any file under `tests/` | A | scan, fixtures |
| AC7-16 | **Shape and order of the preconditions.** In `jobs.selftest.steps` order: migrate and seed, create the second database, the precondition step(s), `restore.sh`, `verify.sh`. The precondition step index is lower than the `restore.sh` step index. Two **separate** connections, one `SHOW TIME ZONE` each, one on the source database and one on the second (the two database names differ and are the ones `restore.sh` uses). The source check compares exactly with `UTC`; the second compares exactly with `Asia/Kolkata` (v0.3; v0.2: "exactly `UTC`" for both read as a not-equal check on the second). Each fails the job with a message that names which database and the value seen, and the second one's message says AC-7 would be vacuous (architect wording: "the second database reports <value>, expected Asia/Kolkata: AC-7 would be vacuous"). No `continue-on-error`, no `|| true`, no `if: always()` on these steps. `SHOW TIME ZONE` only, no `SET` | A | scan |
| AC7-17 | **The precondition script behaves, in five states (v0.3; v0.2 had four and recorded `GMT` and `Etc/UTC` without asserting them).** QA extracts the precondition step's `run:` text (substituting only simple `${{ env.NAME }}`/service-port expressions and failing closed on any other), and runs it against the scratch server (`-e TZ=Asia/Kolkata`): (S1) source `UTC`, second `Asia/Kolkata`: exit 0. (S2) source `UTC`, second set to each of `UTC`, `GMT`, `Etc/UTC` (and one more non-matching name such as `Europe/London`): **each exits non-zero**, message names the second database and the value seen, and says "vacuous". (S2b) second reports an alias of the same zone (`Asia/Calcutta`, set explicitly): exits non-zero, because the compare is exact; this is the reason the developer must use whatever name AC7-18 shows. (S3) source `Asia/Kolkata` (rule 1 not applied), second `Asia/Kolkata`: exit non-zero, names the source. (S4) source `Asia/Kolkata`, second `UTC`: exit non-zero. Expected outputs fixed by the architect (v1.0.34, OQ-11 (b)); no open observation remains | S | exit and message per state |
| AC7-18 | **The poison works in the real image (the pre-build check; stays first).** `postgres:17-bookworm` started with `-e TZ=Asia/Kolkata` and no `-c timezone`: a `createdb` database reports `SHOW TIME ZONE` = `Asia/Kolkata`, and `prisma migrate deploy` (the C41 migration `database_timezone_utc`) makes the migrated one report `UTC`, with a `timezone=UTC` row in `pg_db_role_setting` for it. **Record the exact string `SHOW TIME ZONE` prints.** If it is an alias such as `Asia/Calcutta`, that is not a failure: the developer uses the reported name in both the `TZ` value and the check and tells the architect (v1.0.34); QA updates AC7-15, AC7-17 and AC5-20 to that name. Variants: `-e TZ=UTC` and no `TZ`: the `createdb` database reports `UTC` (this is the vacuous case the second precondition must catch, AC7-17 S2). If the image ignores `TZ`, the architect's mechanism does not work: QA raises a **Sev-2 design defect to the architect before T3 starts** (v1.0.34), not after the build. The older `-c timezone` start is run once as a comparison | S | `SHOW` output per start mode |
| AC7-19 | **Hosted: the preconditions run and are green on the story PR.** The `selftest` log shows the precondition step before the `restore.sh` step, with the source value `UTC` and the second database value `Asia/Kolkata` (if the step does not print the values, record that as an observation: the evidence is then the step list and the P-5 result) | H | run URL, step list |
| AC7-20 | **Hosted probe P-5: the poison cannot silently go missing.** Throwaway branch from the story head with the service container's `TZ` line deleted (variant P-5b: set to `UTC`): `selftest` goes **red at the precondition step**, with the "vacuous" message, and the `restore.sh` and `verify.sh` steps do not run. Close and delete the branch at once | H | red run URL, step statuses |
| AC7-21 | **Hosted probe P-3 (kept from v0.1, intent unchanged, one detail added).** Throwaway branch that removes the `ALTER` line from `restore.sh`: `selftest` goes red at **`verify.sh`** (zone `Asia/Kolkata`), and the step list shows the preconditions and `restore.sh` **green** before it. That order proves AC-7 is covered by the poison and the check, not by the preconditions alone | H | red run URL, step statuses |
| AC7-22 | **Local self-test command (OQ-7).** The README's local command starts its container with `-e TZ=Asia/Kolkata` and runs the same two checks, the second one an exact compare with `Asia/Kolkata` (v1.0.34), then the same round trip. QA runs the README command verbatim once on Compose (C level) and once in the throwaway container (S); with `-e TZ=GMT` substituted, the command must fail at the second check | S + C | output |
| AC7-23 | **The poison is not a statement and adds no allow-list entry.** No `ALTER DATABASE ... SET timezone` (or `SET`, or `RESET`) in `backup.yml`, `backup.sh`, `lib.sh`, `verify.sh`, `restore-drill.sh`, and exactly one in `restore.sh`. A fixture workflow that poisons by statement is flagged by the guard (links AC9-04) | A | scan |

## 10. AC-8 `verify.sh` fails unless a fresh session reports `UTC` (negative, P1)

Pass or fail is checked against the oracle: **`verify.sh` passes if and only if a fresh QA connection returns exactly
`UTC` for `SHOW TIME ZONE` and the counts and migration match.** QA records the string PostgreSQL returns for each setting
(`Etc/UTC`, `GMT`, `utc`, `Zulu`, `UCT` and the zones below) and derives the expectation from it, so QA does not guess how the
server spells an alias.

| ID | Condition (all start from a correctly restored database, counts equal) | Lvl | Expected |
|----|-----------|-----|----------|
| AC8-01 | Database setting `UTC` | S | pass |
| AC8-02 | Server default `Asia/Kolkata`, database without a setting (T0, no `restore.sh` `ALTER`) | S | **fail**, exit non-zero |
| AC8-03 | Database setting `Asia/Kolkata`, `America/Los_Angeles`, `Pacific/Kiritimati` | S | fail each |
| AC8-04 | Database setting `GMT` (Neon's default for a new project; same offset, not the word `UTC`) | S | **fail** (the AC says "unless the result is `UTC`"); recorded as intended strictness. After H6a a Neon database that has the migration shows `UTC`, one that lacks it shows `GMT` and fails verify with a message that points to the runbook |
| AC8-05 | Aliases `Etc/UTC`, `UCT`, `Zulu`, `utc` | S | per oracle (expected fail unless `SHOW` prints exactly `UTC`) |
| AC8-06 | **Fresh connection, not the session that restored.** Restore with `restore.sh` (zone `UTC`), then alter the database to `Asia/Kolkata`, then run `verify.sh` alone: fails. Reverse: set `UTC` after a poisoned restore, run `verify.sh` alone: passes. A script that read the zone in the restoring session, or cached it in a file, gets one of these wrong | S | both results |
| AC8-07 | Role-level setting (`ALTER ROLE … SET timezone TO 'Asia/Kolkata'`) with the database set to `UTC`: result follows `SHOW` on a fresh connection (QA records which setting wins) | S | per oracle |
| AC8-08 | URL option `options=-c%20timezone%3DAsia%2FKolkata` on the URL given to `verify.sh` | S | fail (the session is not UTC) |
| AC8-09 | Client environment `PGTZ=Asia/Kolkata` and `PGOPTIONS=-c timezone=Asia/Kolkata` set for `verify.sh`: `SHOW TIME ZONE` is not UTC, so it fails. Observation only, because the drill and the self-test never set these; QA records the behaviour and that the message names the value it saw | S | per oracle |
| AC8-10 | **Does not change the zone itself.** `verify.sh` has no `SET`, `SET LOCAL`, `set_config`, `RESET`, `AT TIME ZONE`-based workaround, `PGTZ` or `PGOPTIONS` (a verifier that forces UTC then reads it can never fail) | A | scan |
| AC8-11 | **Both problems at once** (a row missing and zone not UTC): fails; the message reports both, or at least does not hide the zone failure behind the count failure | S | message |
| AC8-12 | **Message and exit code.** Non-zero exit (1 or the documented code), message names `UTC` and the observed value, no connection string; the same text ends up in the drill report as FAIL | S | stderr, report |
| AC8-13 | **Whole path.** Self-test on the hosted runner: `verify.sh` with the target at `UTC` passes (AC1-02); mutation probe P-4: `verify.sh` with the zone check removed is caught only by the S-level negative (AC8-02), not by the hosted self-test, which is expected because the self-test is a positive path. QA reports that split so nobody assumes the self-test covers AC-8 | S + H | note |

## 10a. AC-9 Session-zone guard extension (guard, GitHub #106; P1)

AC-9 changes only `tests/config/session-zone-guard.test.ts` (T6, NUT-254). QA does not re-write the guard. It checks the
developer's guard three ways: (1) it is green on the real story tree; (2) **mutation in a throwaway copy**, never in the real
tree: QA copies the guard test, `tests/support/files.ts` and the inventory files into `.claude/tmp/qa226-guard/<case>/`,
injects one defect, runs the copied guard with Vitest and reads the failure; (3) **differential**: QA's own pattern table,
transcribed from architecture §5.3 rule 2 and importing nothing from the guard, gives the expected verdict per corpus string.
How the guard resolves its root is read from `tests/support/files.ts` at execution (A-5). QA never opens a real `.env*` file;
for the `.env.example` kind the copied tree holds a synthetic file.

Known state on 2026-12-22 (read-only grep, extended in v0.3 to the five non-Markdown files under `.github/` (`dependabot.yml`, `lighthouserc.json`, `lighthouserc.signed-in.json`, `ci.yml`, `nfr.yml`) on `docker-compose.yml`, `docker/postgres-init/`, `vercel.json`, the six root
`*.config.*` files, the two existing workflows and the `package.json` scripts values; no `.env*` opened): **none of them contains
a session-zone pattern today**, so "green after" is expected on the first run and every "red before" is a fixture.

Inventory of input kinds (the "8 kinds", v0.3 list from architecture v1.0.34 §5.3 rule 2): K1 `ops/backup/` (all files,
README excepted as Markdown), K2 `package.json` `scripts` values, K3 root `*.config.{ts,mts,cts,js,mjs,cjs}`, K4
`.env.example`, K5 the root Compose files `{docker-,}compose*.{yml,yaml}` (overrides included), K6 `docker/postgres-init/`,
K7 `vercel.json`, K8 every non-Markdown file under `.github/` (recursive, any type: workflows `.yml` and `.yaml`,
subfolders, `lighthouserc*.json`, `dependabot.yml`, a later composite action; includes `backup.yml`). Not scanned, on
purpose: JSON configs other than `vercel.json` and the files under `.github/`; a config below the root; `*.bak`; Markdown;
lockfiles; `node_modules`; `.next`. The architect names the new kinds "`.github/` file" and "Compose file", so K5 and K8 each
need their own flagged fixture.

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC9-01 | **(a)(b) Every inventory file is really scanned (differential per file).** From `git ls-files` QA builds its own inventory of K1..K8 (today K3 has `eslint.config.mjs`, `next.config.ts`, `playwright.config.ts`, `postcss.config.mjs`, `prisma.config.ts`, `vitest.config.ts`; K5 has `docker-compose.yml`; K6 has `01-shadow-database.sql`; K8 has the five non-Markdown files `dependabot.yml`, `lighthouserc.json`, `lighthouserc.signed-in.json`, `workflows/ci.yml`, `workflows/nfr.yml`, plus `workflows/backup.yml` once built, and the architect expects 6 in total; `pull_request_template.md` is Markdown and out; K1 has `backup.sh`, `restore.sh`, `verify.sh`, `restore-drill.sh`, `lib.sh`). For each file, in a copy of the tree, QA appends one line `PGTZ=UTC` (in the file's own syntax, outside a comment where the syntax allows; for the two `lighthouserc*.json` files inside the `startServerCommand` string) and runs the copied guard: it must go **red and name that file**. Data-driven, about 22 files. For `package.json` the line is added to a `scripts` value. A file that exists in the real tree and is not in the guard's scan is a finding for the developer | A (temp tree, `QA_SLOW`) | table: file, red or green, message |
| AC9-02 | **Green on the real tree, with `TZ` in it.** The guard on the story branch is green with the real `backup.yml` (service `TZ: Asia/Kolkata`, AC7-15) and the real `restore-drill.sh` (`-e TZ=Asia/Kolkata`, AC5-19) in place, i.e. `TZ` is clean in practice and not only in a fixture. The scan floor counts the files that exist (`ops/backup` has at least 5 scripts) | A | `npm test` output |
| AC9-03 | **(a)(d) `restore.sh` is the second and last allow-list entry, on path and content.** In copies: (i) the real `restore.sh` passes. (ii) Each of these fails and **names `ops/backup/restore.sh`**: the statement text edited (`'UTC'` replaced by `'Asia/Kolkata'`, by `'utc'`, `TO` replaced by `=`, `SET` replaced by `SET LOCAL`); a second matching statement added anywhere in the file; a `RESET timezone` line; the statement placed in a block comment; the statement removed (a missing entry must fail, never widen, as the migration entry does; if the guard passes with it removed, record an observation, since AC7-01 and AC8 still catch it dynamically). (iii) The exact statement copied into `lib.sh`, `verify.sh`, `backup.sh`, `restore-drill.sh`, `backup.yml`, `ops/backup/sub/restore.sh` and `ops/backup/restore.sh.bak` fails and names that file (the entry is bound to one path). (iv) The migration entry still passes in the same run, so the list is exactly two entries | A (temp tree, `QA_SLOW`) | result per mutation |
| AC9-04 | **No third entry (OQ-9 point 6).** A fixture `backup.yml` whose step poisons by statement (`psql -c "ALTER DATABASE x SET timezone TO 'Asia/Kolkata'"`), the same with `'UTC'`, and a `run:` that does `psql -f tests/qa/poison.sql` are all handled as follows: the first two are flagged and name `.github/workflows/backup.yml`; the third is not a guard matter (no pattern in the YAML) and is caught by AC7-15 (no `-f` of a file under `tests/`) | A | result per fixture |
| AC9-05 | **(c) `TZ` clean, `PGTZ` flagged, on the workflow kind (K8, `.github/` file).** Fixtures in `.github/workflows/`: clean: `env:` block with `TZ: Asia/Kolkata`; `TZ: 'Asia/Kolkata'`; a service `env: { TZ: Asia/Kolkata }`; `run: export TZ=Asia/Kolkata`; `docker run -e TZ=Asia/Kolkata`. Flagged: `PGTZ: Asia/Kolkata`; `pgtz: x` (case); `-e PGTZ=UTC`; `PGOPTIONS: -c statement_timeout=5s` (any `PGOPTIONS`, whole word); `PGOPTIONS="-c timezone=UTC"`. Boundaries recorded: `NOPGTZ`, `PGTZ_X` (word boundary, expected clean for both, because `_` is a word character) | A | verdict per fixture |
| AC9-06 | **(b) Values only, and the exclusions.** `package.json`: a `scripts` **value** `PGTZ=UTC next dev` flagged; the same words as a `scripts` **key**, as `name`, `description`, or a `devDependencies` key (`pgtz-helper`) clean (parsed as JSON, dependency names are not scanned). Not scanned, so clean: the same line in `node_modules/x/y.js`, `.next/x.js`, `package-lock.json`, `README.md`, `ops/backup/README.md`, `docs/x.md`. The README may therefore document `PGTZ` without failing the guard | A (temp tree, `QA_SLOW`) | verdict per fixture |
| AC9-07 | **(b) Root config glob, as assertions (v0.3; v0.2 recorded the last four as boundaries, OQ-11 closed).** Flagged, one fixture each: root `a.config.ts`, `a.config.mts`, `a.config.cts`, `a.config.js`, `a.config.mjs`, `a.config.cjs`. Clean: `a.config.json` (a JSON config cannot run a command or set an environment), `sub/a.config.ts` (a config below the root; a `--config` pointing there appears in a `scripts` value, which is scanned, so add one fixture: `scripts` value `vitest --config sub/a.config.ts PGTZ=UTC` is flagged through K2), `a.config.ts.bak`. `vercel.json` stays flagged (named exception to the JSON rule) | A (temp tree, `QA_SLOW`) | verdict per fixture |
| AC9-08 | **(b) Folder and file kinds, as assertions (v0.3; v0.2 recorded the `.yaml`, Compose and subfolder cases as boundaries, OQ-11 closed).** Flagged: `docker/postgres-init/x.sql`, `x.sh`, `sub/x.sql` (recursive, type-blind); `vercel.json`; **`.github/` recursive and type-blind, Markdown excepted:** `.github/workflows/x.yml`, `.github/workflows/x.yaml`, `.github/workflows/sub/x.yml`, `.github/lighthouserc.json` (and the signed-in variant), `.github/dependabot.yml`, a composite action `.github/actions/x/action.yml`, `.github/x.sh`; **root Compose glob `{docker-,}compose*.{yml,yaml}`:** `docker-compose.yml`, `docker-compose.override.yml`, `docker-compose.ci.yml`, `docker-compose.yaml`, `compose.yml`, `compose.yaml`, `compose.override.yaml`. Clean: `.github/x.md` and `.github/pull_request_template.md` with the text `PGTZ=UTC` (Markdown), `docker-compose.yml.bak` (not a Compose file by the glob), `compose.json`, `sub/docker-compose.yml` (below the root and not in a scanned folder). The failure for each flagged file names its path (AC9-10) | A (temp tree, `QA_SLOW`) | verdict per fixture |
| AC9-09 | **(c) One flagged fixture per new kind; the floor counts them.** Static: the developer's test file has, for each of K1..K8, a case whose title or data names the kind and that expects a **flagged** result, and a paired assertion that the real file of that kind is clean; plus the `TZ`/`PGTZ` pair of AC9-05. The architect names the new kinds "`.github/` file" and "Compose file" (K8, K5): those two must each have a fixture, and the `TZ`/`PGTZ` pair counts for the K8 workflow fixture or sits next to it. QA lists test titles per kind (at least 8 plus the pair). **Floor mutation** in copies: delete every `ops/backup` script; empty `docker/postgres-init/`; delete `vercel.json`; delete every root Compose file; remove all root `*.config.*`; blank the `package.json` scripts object; remove every non-Markdown file under `.github/`. Each must make the guard red with a message that names the missing kind, not only the old 50-file floor (a missing input kind must not pass silently) | A (static) + A (temp tree, `QA_SLOW`) | title list; floor table |
| AC9-10 | **(d) Failures name the file.** For every mutation in AC9-01, AC9-03, AC9-04 and AC9-09, the failing assertion's text contains the repository-relative path of the offending file (for example `ops/backup/lib.sh`, `.github/workflows/backup.yml`, `vercel.json`), not only a pattern name or a count. Any failure that names only a pattern is a finding (the AC says "names the file") | A (temp tree, `QA_SLOW`) | message excerpt per mutation |
| AC9-11 | **Differential oracle.** QA's own table (SET TIME ZONE, SET timezone, RESET, `set_config(`, `options=` and `-c TimeZone=`, `TimeZone=` DSN key, `PGTZ`/`PGOPTIONS`, with the whitespace and block-comment gaps) over a corpus of about 40 strings: each positive documented pattern; the documented negatives (`AT TIME ZONE`, `Intl` `timeZone`, the `time_zone` column, other `SET` statements, prose "offset time zone"); and the new shell and YAML shapes (`TZ:`, `-e TZ=`, multi-line `run: |` with the statement split over lines, a YAML flow mapping, a comment that quotes a pattern). The copied guard is driven by one file per string (if `sessionZoneViolations` stays unexported). Expected: same verdict as the oracle. A disagreement is a finding for the developer if the guard is weaker than §5.3 rule 2, or for the architect if the rule text is ambiguous | A (temp tree, `QA_SLOW`) | disagreement list (expected empty) |
| AC9-12 | **Traps in the real new files (so the guard stays green).** The guard is a text scan: a **comment** that quotes a pattern fails it (existing behaviour). In `ops/backup/*.sh`, `lib.sh` and `backup.yml` QA looks for: a comment such as "sets SET timezone"; `PGOPTIONS` used for a timeout; a URL carrying `?options=` or `&options=`; the text `set_config(`; `TimeZone=`; an `ALTER ... SET timezone` outside `restore.sh`. Any hit is a finding for the developer with the offending line (the guard is right, the file must change). README text is exempt (Markdown) | A | scan |
| AC9-13 | **Test-only and not weakened.** The AC-9 diff touches only `tests/**` (the guard test, and `tests/support/` if a helper is needed): no change under `src/`, `prisma/`, `package.json`, no new dependency. Test integrity against `master`: every existing `it(` and `describe(` title in `session-zone-guard.test.ts` still exists, the pattern table has at least as many entries, `MINIMUM_SCANNED_FILES` is not lowered, no `skip`, `todo`, `only` or `.fails` is added | A | `git diff --stat`, title diff |
| AC9-14 | **`restore.sh` statement is the whole entry.** The matched statement is the one `ALTER DATABASE ... SET timezone TO 'UTC'` the AC names, once, built with identifier quoting (links AC7-05). A `PGOPTIONS`, `PGTZ`, `-c timezone` or `options=` anywhere in `restore.sh` fails the guard even though the file holds the allow-listed statement (the entry exempts that statement, not the file) | A (temp tree, `QA_SLOW`) | result per mutation |
| AC9-15 | **Hosted.** The `test` job of `ci.yml` runs the extended guard and is green on the story PR; a PR that changes only `tests/config/session-zone-guard.test.ts` does not start the `backup` workflow (its path filter does not match, AC1-01) | H | check list |
| AC9-16 | **#106 closes with the story.** The PR body names GitHub #106 for closing, and after the merge `gh issue view 106` shows closed. Orchestrator step; QA records the state in the report (read only) | H (after merge) | issue state |

## 11. Neon-only: what only H6a unlocks, and what stands in for it before

Source: architecture §9.7 "Testable before H6", NUT-226 Testing Notes, PO comment 15678. The story gate (G7) rests on the
self-test and the Compose and throwaway-container runs. These ACs are **not fully proven before H6a** and are therefore
**conditions carried to the first hosted run, not to the story gate**:

| AC / item | Why Neon is needed | What must prove it before H6a | After H6a (owner or QA from GitHub) |
|-----------|--------------------|-------------------------------|-------------------------------------|
| AC-3, secret in the hosted log | a real `BACKUP_DATABASE_URL` is masked by GitHub; the real host, user and password pieces are not individually masked | AC3-07, AC3-08 sentinel runs on all outputs; AC6-03/04 static scans | AC3-12: grep of the first dispatched run's log, artifact listing, `expires_at` |
| AC-3, artifact upload and 35-day retention | `upload-artifact` runs only in the `backup` job | AC3-04 and AC3-05 static scan and name rules | AC3-12 |
| AC-4, unreachable and mail half | the mail goes to the person who last changed the cron line, and only a scheduled run with `BACKUP_ENABLED=true` can fail for real | AC4-05..09 (script exit codes), AC4-11, AC4-14 | O-4: Santhosh confirms mail settings; the first natural failure is the true proof |
| AC-4, grants | `nutrelia_backup` on Neon, default privileges `FOR ROLE neondb_owner` | the README role script run verbatim in a throwaway container: owner role named `neondb_owner`, a scratch database, the script's SQL, then as `nutrelia_backup`: `pg_dump` works, `INSERT`/`DROP` are refused, and a table created afterwards by the owner is readable without a new grant (S, **AC4-10 extended**) | first hosted run succeeds (a missing grant fails at once) |
| AC-5, real `gh` | needs a real successful backup run to list and download | fake `gh` (AC5-01..16) | AC5-18 and H6c |
| `pg_dump` 17 against Neon's server version, SSL, cold start of a suspended compute, direct vs pooled host | only Neon shows them | AC1-04, AC3-13, README text | first hosted run; owner check O-5 |
| EAC-1 (RPO from 14 runs) | needs about 10 to 14 scheduled backups | AC5-06..08 arithmetic | H6c on 12 or 13 Jan, drill record in STORY-13.02; PO ruling (15710): a drill on N of 14 is EAC-1 evidence when N is at least 8 |
| AC-1, snapshot import by `nutrelia_backup` (v0.2) | only Neon shows whether it accepts `pg_dump --snapshot` from a second connection | AC1-18..AC1-28 on a real PostgreSQL 17 server; AC1-24 proves a refusal fails closed | AC1-30 on the first hosted run. A red run with a snapshot error triggers the decided fallback (AC1-29); it is not a defect |
| AC-4, a pooled string pasted by the owner (v0.2) | the real pooled host is Neon's | AC4-15..AC4-23 with sentinel hosts and a working URL carrying `-pooler.` | AC4-24 and O-5 |
| Drill zone check on real data (v0.2) | needs a real backup | AC5-19..AC5-21 with the fake `gh` | H6c |

AC-7 and AC-8 are **not** in this table: they are fully provable pre-H6a (§9, §10). Only the owner role and the `GMT` default
differ on Neon (AC7-07, AC8-04), and both are covered by the stand-in cases.

### Owner checks (Santhosh, plain language, for the review package; none needs a build from QA)
- O-1 (H6a): after the role script, the secret and the two variables are set, run the workflow by hand once. You should see a
  green run and an artifact named `backup-<date and time>`; downloading it shows two files, one ending `.age` and
  `manifest.txt`.
- O-2: open the run log and search for `postgres` and `neon`. You should find nothing, only `***`.
- O-3: before H6a, you should have received **no** failure mail for the scheduled runs since the merge.
- O-4: tell QA whether GitHub's Actions notification setting for failed workflows is on for your account (the mail half of AC-4).
- O-5: the `BACKUP_DATABASE_URL` host has no `-pooler` in it and ends with `sslmode=require`. (v0.2: the job now refuses a pooled address in seconds. If your first run is red and its message names `BACKUP_DATABASE_URL`, you pasted the pooled string: use the direct one from the Neon console.)
- O-6 (v0.2, H6a): tell QA whether the first hosted run was green. If it is red and the log mentions a snapshot, send the run link. That is the case the architect decided in advance (a fallback), not a failure on your side.

## 12. Cross-cutting, regression and exploratory

- **Regression (execution phase):** `npm test`, `npm run lint` (ESLint and Prettier cover `backup.yml` and the README),
  `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` with `--retries=0` on all three engines (test-plan §10); the story
  touches no app code, so the expectation is no change in any existing result. Run once on an LF checkout. The session-zone
  guard, the NUT-12 config scans and Gitleaks must stay green with the new files. No build or e2e is run in this design phase.
- **Scope guard (A):** the story's diff touches only `.github/workflows/backup.yml`, `ops/backup/**` and tests/docs, plus
  `tests/config/session-zone-guard.test.ts` (and `tests/support/` if a helper is needed) for AC-9; any change under `src/`,
  `prisma/` or `package.json` is a finding (the epic says "app code is never touched"). v0.2: a new file under `tests/` that
  `backup.yml` loads (`psql -f tests/...`) is a finding too (OQ-9: the poison is never in `tests/`).
- **Gitleaks and secrets (A + H):** no `AGE-SECRET-KEY-`, no connection string with a password, no real recipient key in the
  repo; the README placeholder `<strong password…>` stays a placeholder; `BACKUP_AGE_RECIPIENT` (public key) is a variable and
  is not secret, but the **private** key is never in the repository, the workflow or the logs.
- **README (A + review):** contains the role script exactly as in §9.7, the H6a switch-on, the H6c drill, the real-recovery
  runbook **linking** to architecture §5.3 for the A-ARCH-14 fallback (no copy), the `BACKUP_ENABLED=true` wording, the direct
  URL rule, and the two-copies-of-the-private-key rule (RISK-008). v0.2: the pooled-host rule and why (`-pooler.`), the snapshot method and, if it is used, the fallback note, and `-e TZ=Asia/Kolkata` plus the two zone checks in the local self-test command (AC7-22). Every command in it is copied and run once in an S case.
- **Exploratory charters (time-boxed 30 min each, report findings):**
  - **EX-1 Leak hunt:** try to make any script or the workflow print the URL, password, key or recipient: odd URL forms, bad flags, killed processes, error paths of `pg_dump`, `age`, `gh` and `docker`.
  - **EX-2 Interrupted and repeated runs:** SIGTERM `backup.sh` mid-dump, run it twice in the same minute, run `restore.sh` twice, run the drill twice in parallel (name and folder collisions), run it with a stale `.claude/tmp/restore-drill/` from a failed earlier run.
  - **EX-3 Odd data:** an empty table, a table with 100,000 small rows, a very long row, a table with a quoted or mixed-case name, a sequence at a high value, a database with an extra schema or extension; the dump, restore and verify stay consistent.
  - **EX-4 Windows:** Git Bash with `autocrlf=true`, path with spaces and parentheses, a key file on another drive, Docker Desktop mount of that path, `MSYS_NO_PATHCONV` unset by the caller.
  - **EX-5 App on the restored data** (local, synthetic): start the app against the restored scratch database and sign in as a seeded demo account; the Diary opens. Local only, and only if the execution phase has the lock for a build.
  - **EX-6 Guard hunt (v0.3 revision; v0.2 listed a `.yaml` workflow, a `compose.yaml`, a `*.config.cjs` and a workflow in a subfolder, which are now asserted in AC9-07 and AC9-08):** try to get a session-zone change past the extended guard in a copy of the tree, with shapes the list does not name: a statement split over lines in a `run: |` block, a YAML anchor or flow mapping, a value built by string concatenation in a script, `PGTZ` through `docker run --env-file` or a Compose `env_file:` pointing at a file the guard does not scan, a base64 string decoded in the step, a `lighthouserc` `startServerCommand` that sources a script, a `package.json` `scripts` value that calls a shell script outside the scanned folders, a `scripts/` file called through `npx`. Findings go to the architect as guard-scope observations, not as story defects, unless the AC text is breached.
- **Reviewer risk signals to map once `docs/06-reviews/NUT-226/consolidated.md` exists** (it does not yet): any finding on secrets, pinning, mail or `--clean` safety gets one more case here.

## 13. Planned automation map (execution phase)

| File (under `tests/acceptance/nut-226/`) | Cases | Level |
|---|---|---|
| `oracle.ts`, `harness.ts` | oracle SQL, `if:` evaluator, container lifecycle, shims, secret-sentinel scan helper | support |
| `workflow-static.test.ts` | AC1-01, AC1-03, AC2-01, AC2-02, AC2-06, AC3-04, AC3-11, AC4-14, AC6-01..06, AC6-08, AC7-15, AC7-16, AC7-23 | A |
| `scripts-static.test.ts` | AC1-18, AC1-19, AC1-27 (scan half), AC3-07 (scan half), AC4-22 (scan half), AC4-23, AC5-14, AC7-09 (scan), AC7-13, AC8-10, AC9-12, AC9-13, scope guard | A |
| `dynamic/ac1-roundtrip.test.ts` | AC1-04..11, AC1-13..15 (AC1-12 superseded) | S |
| `dynamic/ac1-snapshot.test.ts` | AC1-20..AC1-26, AC1-27 (mutation half), AC1-28, AC1-31 (AC1-29 only if the fallback is built) | S |
| `dynamic/ac3-artifact-secrecy.test.ts` | AC3-01..03, AC3-05..10 (AC3-13 superseded) | S |
| `dynamic/ac4-bad-dumps.test.ts` | AC4-01..12 | S |
| `dynamic/ac4-pooled.test.ts` | AC4-15..AC4-22 | S |
| `dynamic/ac5-drill.test.ts` | AC5-01..14, AC5-15 (second half), AC5-16, AC5-17, AC5-19..21 (fake `gh`) | S |
| `dynamic/ac7-restore-zone.test.ts` | AC7-01..11 | S |
| `dynamic/ac7-selftest-poison.test.ts` | AC7-17, AC7-18, AC7-22 (S and C) | S / C |
| `guard/guard-static.test.ts` | AC9-02, AC9-09 (title list) | A |
| `guard/guard-mutation.test.ts` (opt-in `QA_SLOW=true`, temp tree under `.claude/tmp/qa226-guard/`) | AC9-01, AC9-03..AC9-08, AC9-09 (floor), AC9-10, AC9-11, AC9-14 | A |
| `dynamic/ac8-verify-zone.test.ts` | AC8-01..13 | S |
| `dynamic/role-grants.test.ts` | README role script, AC4-10 extended | S |
| Hosted, not files | AC1-02, AC1-16/17, AC1-30, AC2-03/04, AC7-19..21 (P-3, P-5), AC9-15, AC9-16, probes P-1..P-5, AC3-12, AC4-24, AC5-18 | H / N |

Probes P-1..P-5 are throwaway draft PRs from the story head (never merged, closed and branch deleted at once): P-1 a deleted
row, P-2 a changed migration, P-3 the `ALTER` removed from `restore.sh` (red at `verify.sh`, after green preconditions, AC7-21),
P-4 the zone check removed from `verify.sh` (expected **green** on the self-test, see AC8-13), **P-5 (v0.2) the service
container's `TZ` line deleted** (red at the precondition step, `restore.sh` not run, AC7-20; P-5b sets it to `UTC`). One probe
at a time, because each spends about 3 Actions minutes (about 15 minutes for the five, under 1% of the monthly 2,000).

## 14. Evidence expected in the test report

AC verification matrix (AC ID, test IDs, Pass/Fail, evidence); the list of hosted run URLs (story PR run, P-1..P-4);
`QA_DOCKER` run counts; the observed `SHOW TIME ZONE` string per alias (AC8-05); the table of cut offsets (AC4-03); the
before/after `pg_db_role_setting` diff (AC7-04); drill reports from the fake-`gh` runs; the carried conditions of §11 with
their owner and date (H6a Wed 6 Jan, H6c 12 or 13 Jan); Sev-1/2 count must be 0 for ACCEPT. **v0.2 adds:** the `pg_stat_activity` and server-log excerpt (AC1-22); the AC1-20 results next to the AC1-21 control for each variant; the first-hosted-run snapshot result (AC1-30); the pooled-form table with sentinel counts (AC4-15..AC4-18); the four-state precondition table and the `SHOW TIME ZONE` per start mode (AC7-17, AC7-18); the guard mutation table: file mutated, test that went red, path in the message (AC9-01..AC9-10); the differential disagreement list (AC9-11).

## 15. Test data and environment

Windows 11 Git Bash (autocrlf true) and `ubuntu-latest`. Docker Desktop. Containers: `postgres:17-bookworm` (scripts, scratch
server started with `-e TZ=Asia/Kolkata`, and for AC1-22 with `log_statement=all`, `log_connections=on`, `log_disconnections=on`; a second start with `-c timezone=Asia/Kolkata` only for the AC7-18 comparison), the project Compose db for the C run. The guard mutation runs need Node and Vitest only, in `.claude/tmp/qa226-guard/`. Tools inside the script container:
`age` from the Debian package (installed at run time, needs network once). No shared or production environment, no Neon.

## 16. Open questions and assumptions

### 16.1 Open (non-blocking; QA proceeds with the stated default)
| ID | Question | Owner | Default used |
|----|----------|-------|--------------|
| OQ-1 **CLOSED v0.2** (PO AC-7 text, Jira 15722; architect OQ-9 option iii) | The self-test must poison the second database's zone so AC-7 is not vacuous (AC7-12). Not stated in AC-7, only "the `selftest` job covers it" | developer (via PR note); product-owner if AC text should say so | QA treats a non-poisoned self-test as AC-7 not met |
| OQ-2 **CLOSED v0.2** (PO ruling, Jira 15710, AC-5 text) | AC-5: does a largest gap above 24 h make the report FAIL, and may fewer than 14 runs pass? | product-owner | QA tests the fields and arithmetic only; verdict rule not asserted |
| OQ-3 **CLOSED v0.2** (PO ruling, Jira 15710: N of 14 is EAC-1 evidence when N is at least 8) | Architecture says "the last 14 successful runs"; about 10 exist at the start of S8. Is a drill on 10 acceptable evidence for EAC-1? | product-owner | report states "N of 14" |
| OQ-4 **CLOSED v0.2** (PO ruling 15710: it is AC-9, NUT-254) | The session-zone guard extension (architecture §5.3 rule 2: `ops/backup/` joins the scan, `restore.sh`'s `ALTER` becomes a second allow-list entry, root inputs including `.github/workflows/*.yml` join, GitHub #106 is open) says "STORY-13.03 at the latest". It is in none of AC-1..AC-8 or sub-tasks NUT-227..231 | product-owner (add an AC and a task, or record that #106 moves) | AC7-14 is written as conditional; QA checks it if the developer builds it |
| OQ-5 **CLOSED v0.2** (architecture §9.7 OQ-5, AC-1 text) | Row counts and the dump must come from one snapshot (AC1-12); is the developer using one? | solution-architect / developer | tested as stated; severity decided at execution |
| OQ-6 | Is "5 MB" 5,000,000 or 5,242,880 bytes? | developer | tested only outside both |
| OQ-7 | How does the owner run the self-test locally (Dev Context: Compose)? Script, container image and `age` source. (v0.2: the architect fixed one part, the command starts with `-e TZ=Asia/Kolkata` and runs the two zone checks, OQ-9 point 5) | developer README | QA uses its own throwaway container and a run once on Compose |
| OQ-8 **CLOSED v0.2** (architecture §9.7 OQ-8, AC-4 text) | Should `backup.sh` refuse a pooled host (AC3-13)? | architect | observation if no guard |
| OQ-10 **CLOSED v0.3** (PO ruling, consistency-report §8.20.11, Jira 15732) | AC-6 says `BACKUP_DATABASE_URL` is referenced only in the `backup` job, but `backup.sh` reads that variable, so the `selftest` must set that name to its own loopback URL. Is the intent the secret `secrets.BACKUP_DATABASE_URL`? | product-owner | **Ruling:** AC-6 is about the secret; `secrets.*` only in `jobs.backup`; the selftest may set the name to its loopback literal. Applied in AC1-03 and AC6-03 as written |
| OQ-11 **CLOSED v0.3** (architect ruling, architecture v1.0.34 at 6a985d0, Jira 15733) | Guard scope (§5.3 rule 2): the AC lists `.github/workflows/*.yml`, `docker-compose.yml` and root `*.config.{ts,mts,mjs,js}`. GitHub also runs `*.yaml` workflows, Compose also reads `compose.yaml` and `docker-compose.override.yml`, and `*.config.cjs` is not listed. Also, the AC-7 precondition says "a value other than `UTC`", so a zero-offset `GMT` or `Etc/UTC` second database would pass it. Intended? | solution-architect | **Ruling:** (a) the guard is widened to `.github/` recursive and type-blind, the root Compose glob and `*.config.{ts,mts,cts,js,mjs,cjs}`; (b) the precondition is exactly `Asia/Kolkata`; (c) AC7-18 stays the pre-build check, AC1-31 is an observation. Applied in AC9-01, AC9-07, AC9-08, AC9-09, AC7-15..17, AC7-22, AC5-20, EX-6 |

### 16.2 Assumptions (labelled, not inventions)
- ASSUMPTION A-1: script interfaces follow architecture §9.7; names that the architecture does not give (output folder, `verify.sh` arguments, manifest layout, timestamp format) are read from the README at execution.
- ASSUMPTION A-2: `workflow_dispatch` and the scheduled run are available on the default branch only after merge, so AC2-04 and AC3-12 cannot be observed on the story PR.
- ASSUMPTION A-3: Docker Desktop, Git Bash and `gh` (signed in, read access to Actions) exist on the QA machine; the drill's own `gh` needs only read access.
- ASSUMPTION A-5 (v0.2): the guard test resolves its root through `filesUnder` and `readText` in `tests/support/files.ts`; how is read at execution. If the guard cannot run on a copied tree, the mutation cases (AC9-01..AC9-14) run on a throwaway QA worktree instead, never on the story branch.
- ASSUMPTION A-6 (v0.2): the AC-4 text names `backup.sh` only. The `restore.sh --target-url` refusal and the "never in `restore-drill.sh`" rule come from Dev Context and architecture §9.7 OQ-8, and QA traces AC4-20..AC4-22 to those.
- ASSUMPTION A-7 (v0.2, **superseded v0.3**): the architect's "never a zero-offset zone" rule (OQ-9 point 1) is checked as a static rule on the `TZ` value (AC7-15), because the AC-7 precondition itself only compares with `UTC`. [v0.3: the precondition is now an exact `Asia/Kolkata` compare (architecture v1.0.34), so AC7-15 checks the exact value and the cross-check that both strings agree; the zero-offset rule is a consequence, not a separate assumption.]
- ASSUMPTION A-4: the opt-in `QA_DOCKER=true` gate follows the existing "needs a database" convention (test-plan §10); the default `vitest run --coverage` include pattern (`tests/**/*.test.ts`) would otherwise pick the dynamic files up.

### 16.3 Issues for other roles

- **product-owner:** (1) OQ-10 closed (§8.20.11). (2) Pending on their side per architecture v1.0.34 §16, no QA action: apply the AC-7 text ("exactly `Asia/Kolkata`") and the AC-9 (b) list to Jira. QA reads the architecture text until Jira carries it. (3) Resolved since v0.1: the guard extension (AC-9), OQ-2, OQ-3 and the epic file.
- **solution-architect:** (1) OQ-11 closed (v1.0.34). (2) AC7-18 is the pre-build check: if the Postgres image ignores `TZ`, QA raises a Sev-2 design defect to the architect before T3; if it prints an alias, the developer and the architect fix the name (no defect). (3) AC1-31 accepted as an observation, no fail.
- **developer (via the PR, not the story):** OQ-6, OQ-7. `selftest` must not run on `schedule` or `workflow_dispatch` (AC-2 "no minutes"). Put `TZ` on the **service container** (a job-level `TZ` does not poison the server, AC7-15). The precondition step should print both values it saw (AC7-19). **Guard traps (AC9-12):** the guard is a text scan, so a comment in `ops/backup/*.sh`, `lib.sh` or `backup.yml` that quotes `SET timezone`, a `PGOPTIONS` used for a timeout, a `?options=` in a URL, `set_config(` or `TimeZone=` turns it red; only `restore.sh`'s one `ALTER DATABASE ... SET timezone TO 'UTC'` is allowed. Keep `lib.sh` free of `set +e`, output and `exit` at top level.
- **reviewer-security:** AC6-06 (image tag, unpinned `apt-get install age`) is an observation for them. v0.2: the pooled-host message must hold no part of the value (AC4-18), and a password containing `-pooler.` is refused on purpose (fail closed).
- **reviewer-performance:** AC1-31 (lock held during the dump) and the extra connection held for the dump's length.
- **Jira / GitHub:** none opened. No defect exists yet; this phase is design only.
