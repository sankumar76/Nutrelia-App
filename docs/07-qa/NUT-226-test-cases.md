# Test Cases: NUT-226 / STORY-13.03 Daily encrypted backup job and restore tooling (enabler)

| Field | Value |
|-------|-------|
| Owner | qa-engineer |
| Version | 0.1 (2026-12-22, design only: no code, no suite, build or e2e was run; every case is a plan) |
| Story | NUT-226, ACs AC-1..AC-8 (Jira is the source; AC-7 and AC-8 are the C41 additions), Sprint 3 (sprint 72), 2 points, enabler, no FR, no screen. First developer slot Fri 1 Jan, on `master` by Tue 5 Jan. Sub-tasks NUT-227..NUT-231 |
| Based on | Jira NUT-226 (description, Dev Context, PO comment 15678); `docs/05-backlog/epics/EPIC-13-release-readiness.md` (AC-1..AC-6 origin, EAC-1, EAC-6); `docs/05-backlog/pending-story-notes.md` (C41 additions); `docs/04-architecture/architecture.md` §9.7 (design), §9.2 (Actions budget, pinned actions, RISK-014), §9.3 (no secret in any log), §5.3 "Database time zone" rule 3; `docs/07-qa/test-plan.md` v0.3 |
| Template | `docs/templates/` has none for test cases; the layout follows `docs/07-qa/NUT-19-test-cases.md` |
| Next step | Execution phase (after the developer's G5): automate exactly these cases, add what the code reveals, run the full regression, write `docs/07-qa/NUT-226-test-report.md` |

Note: the code does not exist yet. File names, flags and variable names come from architecture §9.7 and the Dev Context
(`BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`, `BACKUP_ENABLED`, `restore.sh --key <file> --target-url <url> [--clean]`,
`restore-drill.sh --key <file>`). Anything the story does not fix (output folder, `verify.sh` arguments, manifest layout,
timestamp format) is confirmed from `ops/backup/README.md` at execution; the cases assert behaviour, not a layout.

## 1. Approach

- **What this story is.** Bash scripts plus one workflow. No app code, no UI, so no accessibility or browser checks. The risk
  is a backup that looks green and is useless (empty, truncated, unreadable, wrong time zone), a secret that leaks into a log
  or artifact, and a job that costs minutes or sends mail when it should not. Priority follows that: P1 = AC-3 (no plaintext,
  no secret), AC-4 (every bad dump fails), AC-7/AC-8 (UTC), AC-1 (the self-test really detects a mismatch), AC-2 (silent when
  off). P2 = AC-5, AC-6. P3 = wording and cosmetics.
- **Levels.**
  - **A** = static acceptance in Vitest (`tests/acceptance/nut-226/`): parse `backup.yml` with `yaml`, scan `ops/backup/**`,
    check line endings and modes with `git ls-files --eol -s`. Runs inside `npm test` everywhere, no Docker.
  - **S** = scripted run of the real scripts against a **QA-owned throwaway PostgreSQL 17 container** (no volume, random
    loopback port, random password, removed at the end), run in `postgres:17-bookworm` with `age` installed, because Docker and
    `gh` are the only tools the owner's machine has (Dev Context). Written as Vitest files under
    `tests/acceptance/nut-226/dynamic/`, opt-in with `QA_DOCKER=true` so the default `npm test` and CI do not spend minutes on
    them (RISK-014); the report states how many ran locally. The throwaway server is started **with a non-UTC default zone**
    (`postgres -c timezone=Asia/Kolkata`), so a database without the C41 setting visibly reports `Asia/Kolkata`. Without this
    the UTC cases would pass vacuously, because the stock image already starts in UTC.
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
| AC1-03 | **No secret.** `selftest` references no `secrets.*`, no `BACKUP_DATABASE_URL`, no repository variable; the private key is created in the job, lives in `RUNNER_TEMP` or similar, and `AGE-SECRET-KEY-` appears in neither the log nor any artifact | A + H | YAML scan; grep of the downloaded job log |
| AC1-04 | **Same tools as the real job.** The manifest's `pg_dump --version` line starts `pg_dump (PostgreSQL) 17` in the self-test, as in the `backup` job's `container: postgres:17-bookworm` (a runner's default client 16 cannot dump a 17 server, and a different client would test another path) | H + S | manifest line in log or file |
| AC1-05 | **Row-count mismatch fails (mutation).** After `restore.sh`, delete one row from one table in the target, run `verify.sh`: non-zero exit; message names the table, never a connection string | S | exit code, message |
| AC1-06 | **Extra rows fail.** Add one row to the target instead of deleting: fails (any mismatch, both directions) | S | exit code |
| AC1-07 | **Latest-migration mismatch fails.** Edit the manifest's migration name, or delete the newest `_prisma_migrations` row in the target: fails | S | exit code |
| AC1-08 | **Every table is compared, data-driven.** Create `qa226_extra(id int)` with 3 rows in the source before the backup: it is in the manifest with 3; delete a row from the restored copy: `verify.sh` fails. A later migration's tables are therefore covered with no edit | S | manifest, exit code |
| AC1-09 | **A table in the target that the manifest lacks** fails (row-count mismatch of an unknown table). If the developer decides it passes, record it as an observation and ask the architect; the AC says "any mismatch" | S | exit code |
| AC1-10 | **Excluded table does not false-fail.** Source has 3 rows in `email_outbox` (QA literal `qa226-outbox-sentinel@example.test`): the manifest lists the table as "data excluded"; the target has 0 rows; `verify.sh` passes. The decrypted dump contains none of the sentinel text (`pg_restore -f -` then grep), but the table structure is restored (C42) | S | manifest line, grep count 0, `\d email_outbox` |
| AC1-11 | **Exact counts, not estimates.** Insert 137 rows into a scratch table and back up at once, with autovacuum unable to have run: manifest says 137 | S | manifest |
| AC1-12 | **Row counts agree with the dump under concurrent writes.** A second connection inserts one row every 50 ms while `backup.sh` runs (repeat 5 times): after restore `verify.sh` passes each time. If counts are read outside the dump's snapshot, a live Neon database false-fails, or worse, hides a gap. Design question to the architect if it fails; severity decided then (Sev-2 if it fails in 1 of 5) | S | 5 runs listed |
| AC1-13 | **Latest applied migration means applied.** A row in `_prisma_migrations` with `finished_at` null (failed migration, P3009 case in §5.3) is not taken as "latest"; the manifest and `verify.sh` agree on the last finished migration | S | manifest |
| AC1-14 | **Restored database is usable.** Schema equal in kind: same table, index and constraint names (QA reads `pg_indexes`, `pg_constraint`), `pg_trgm` extension and its trigram index present; `prisma migrate status` against the restored scratch database reports no pending migration and no drift (command as defined in `package.json` / `prisma.config.ts`) | S | query output |
| AC1-15 | **Instants survive.** For every `timestamptz` column, `extract(epoch from col)` of every row is equal between source and target (QA oracle), with the client run under `TZ=Asia/Kolkata` and `TZ=America/Los_Angeles` | S | diff empty |
| AC1-16 | **Mutation on the hosted job (probe P-1).** Throwaway branch from the story head with one line added to the self-test that deletes a row before `verify.sh`: the job is red. Probe P-2: edit the expected migration: red. Close and delete both at once | H | red run URLs |
| AC1-17 | **Budget.** The self-test finishes in about 3 min (architecture §9.7; flag above 5 min to reviewer-performance); `timeout-minutes` is set | H + A | job duration |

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
| AC3-13 | **The URL is the direct one.** `BACKUP_DATABASE_URL` must not be the pooled address (host containing `-pooler`; architecture says direct, non-pooled). Local: README tells the owner which one; if `backup.sh` has a guard, a URL with `-pooler` in the host fails with a clear message; if it has none, record it and add it to the owner's H6a check | S + N-owner | message or README line |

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
| AC4-14 | **No fake green.** In the PR, a `continue-on-error`, `|| true`, `set +e` or a `if: always()` upload step anywhere in `backup.sh`, `restore.sh`, `verify.sh` or the `backup` job is a finding. `set -euo pipefail` is the first statement of every `ops/backup/*.sh` | A | scan |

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
| AC5-15 | **Drill step on the restored database.** The drill ends with `verify.sh` inside the container, so the AC-7 and AC-8 checks apply to the drill path as well: poison the container's server zone (`-c timezone=Asia/Kolkata` via a test image option) and the drill still reports PASS only because `restore.sh` set UTC | S | report |
| AC5-16 | **Duration.** Step durations are real (non-zero, ordered, sum within a few percent of wall time) and RTO evidence is plausible: a small synthetic backup drills in minutes (RTO 8 h) | S | report |
| AC5-17 | **No side effects on the shared database.** During every S case no connection is made to `nutrelia-db` unless the case is a C case; the drill never reads `.env*` or `DATABASE_URL` | S | `pg_stat_activity` of the Compose db unchanged |
| AC5-18 | **Real `gh` (after the first hosted backup, or in H6c).** The first run of `restore-drill.sh` with the real `gh` finds the run by `gh run list --workflow backup.yml`, downloads the artifact, restores and passes. If the real field names or the artifact name differ from the shim, that is a defect against AC-5 and the shim is fixed | N | drill report from Santhosh or from QA with his key file |

Wording for the product-owner (open question OQ-2): AC-5 says the report ends in "PASS or FAIL" but does not say whether a
gap above 24 h makes it FAIL, or whether fewer than 14 runs can PASS. QA tests the stated report fields and the arithmetic
either way; the verdict rule is asked, not assumed.

## 8. AC-6 Workflow security (P2; read by reviewer-security, QA adds an automated equivalent)

| ID | Condition | Lvl | Expected evidence |
|----|-----------|-----|-------------------|
| AC6-01 | Top-level `permissions: contents: read` and nothing broader at any level (`write-all`, `contents: write`, `id-token`, `actions: write` fail); no job re-declares a wider block | A | YAML scan |
| AC6-02 | Every `uses:` is a 40-hex commit SHA with the version in a comment (as in `ci.yml`); no tag, branch or `@main`; a data-driven scan over every `uses:` in the file | A | scan |
| AC6-03 | `BACKUP_DATABASE_URL` (and any `secrets.*`) occurs **only** under `jobs.backup`: not in top-level `env`, `defaults`, `selftest`, a reusable `with`, nor `secrets: inherit`; it is passed through the step's `env:`, never inlined into a `run:` text (`${{ secrets.X }}` inside a script is expanded before the shell and is an injection and masking risk) | A | scan |
| AC6-04 | No step prints it: no `echo`/`printf`/`cat` of the variable, no `set -x`, no `ACTIONS_STEP_DEBUG` or `ACTIONS_RUNNER_DEBUG` set, no `env`/`printenv`, no `--verbose` that echoes a URL; `$GITHUB_STEP_SUMMARY` and `$GITHUB_OUTPUT` are not written with it | A | scan |
| AC6-05 | No `pull_request_target` and no `workflow_run` trigger; `backup` cannot run for a pull request (AC-2 table) | A | scan |
| AC6-06 | `container:` image is `postgres:17-bookworm` (major 17, a tag, not a digest). Recorded for reviewer-security as an observation: the AC pins actions, not images, and `apt-get install age` is unpinned. Not a QA fail | A | note |
| AC6-07 | A real workflow linter run (for example the public `actionlint` image, one-off `docker run`, nothing added to the project) reports no error; optional, used for exploratory depth | S | output |
| AC6-08 | Existing scans that enumerate `.github/workflows/*.yml` and `git ls-files` (NUT-11, NUT-12 acceptance, Gitleaks job, session-zone guard) stay green with the new files | A | `npm test`, CI |

## 9. AC-7 `restore.sh` sets the database zone to UTC before `pg_restore` (P1)

All AC-7 and AC-8 cases are provable **before H6a**: they need only a PostgreSQL server and a database the script can alter.
Neon adds only the owner role and the `GMT` default (§10, N column).

Target states used (poison): **T0** fresh `CREATE DATABASE` on a server whose default is `Asia/Kolkata`; **T1** target with
`ALTER DATABASE … SET timezone TO 'America/Los_Angeles'`; **T2** `'Pacific/Kiritimati'` (+14, local date ahead); **T3** `'GMT'`
(Neon's default; looks like UTC, is not the string `UTC`); **T4** already `'UTC'`; **T5** target URL carrying
`options=-c%20timezone%3DAsia%2FKolkata`.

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
| AC7-12 | **The selftest covers it, non-vacuously.** In the workflow, the second database is poisoned (for example `ALTER DATABASE <target> SET timezone TO 'Asia/Kolkata'`, or created on a server started with a non-UTC default) **before** `restore.sh`; otherwise the stock Postgres container is already UTC and the self-test would pass without the `ALTER`. Probe P-3 (hosted): throwaway branch removes the `ALTER` line from `restore.sh`: `selftest` must go **red**. If it stays green, "the `selftest` job covers it" is not true and AC-7 fails (Sev-2) | A + H | YAML scan; red run URL |
| AC7-13 | **The statement.** `restore.sh` contains one `ALTER DATABASE … SET timezone TO 'UTC'` (any quoting form; QA asserts the effect in AC7-01..11 and only scans for the words) and no other `SET`/`RESET`/`PGTZ`/`PGOPTIONS`/`TimeZone=` (architecture §5.3 rule 4) | A | scan |
| AC7-14 | **Session-zone guard (see §12 and OQ-4).** Once the guard scans `ops/backup/` and the root inputs, `restore.sh`'s `ALTER` is the second path-and-content allow-list entry, `backup.sh`, `verify.sh`, `restore-drill.sh`, the README code blocks and `backup.yml` carry no pattern, and each new input kind has a flagged fixture | A | `tests/config/session-zone-guard.test.ts` |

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
| EAC-1 (RPO from 14 runs) | needs about 10 to 14 scheduled backups | AC5-06..08 arithmetic | H6c on 12 or 13 Jan, drill record in STORY-13.02 |

AC-7 and AC-8 are **not** in this table: they are fully provable pre-H6a (§9, §10). Only the owner role and the `GMT` default
differ on Neon (AC7-07, AC8-04), and both are covered by the stand-in cases.

### Owner checks (Santhosh, plain language, for the review package; none needs a build from QA)
- O-1 (H6a): after the role script, the secret and the two variables are set, run the workflow by hand once. You should see a
  green run and an artifact named `backup-<date and time>`; downloading it shows two files, one ending `.age` and
  `manifest.txt`.
- O-2: open the run log and search for `postgres` and `neon`. You should find nothing, only `***`.
- O-3: before H6a, you should have received **no** failure mail for the scheduled runs since the merge.
- O-4: tell QA whether GitHub's Actions notification setting for failed workflows is on for your account (the mail half of AC-4).
- O-5: the `BACKUP_DATABASE_URL` host has no `-pooler` in it and ends with `sslmode=require`.

## 12. Cross-cutting, regression and exploratory

- **Regression (execution phase):** `npm test`, `npm run lint` (ESLint and Prettier cover `backup.yml` and the README),
  `npx tsc --noEmit`, `npm run build`, `npm run test:e2e` with `--retries=0` on all three engines (test-plan §10); the story
  touches no app code, so the expectation is no change in any existing result. Run once on an LF checkout. The session-zone
  guard, the NUT-12 config scans and Gitleaks must stay green with the new files. No build or e2e is run in this design phase.
- **Scope guard (A):** the story's diff touches only `.github/workflows/backup.yml`, `ops/backup/**` and tests/docs; any change
  under `src/`, `prisma/` or `package.json` is a finding (the epic says "app code is never touched").
- **Gitleaks and secrets (A + H):** no `AGE-SECRET-KEY-`, no connection string with a password, no real recipient key in the
  repo; the README placeholder `<strong password…>` stays a placeholder; `BACKUP_AGE_RECIPIENT` (public key) is a variable and
  is not secret, but the **private** key is never in the repository, the workflow or the logs.
- **README (A + review):** contains the role script exactly as in §9.7, the H6a switch-on, the H6c drill, the real-recovery
  runbook **linking** to architecture §5.3 for the A-ARCH-14 fallback (no copy), the `BACKUP_ENABLED=true` wording, the direct
  URL rule, and the two-copies-of-the-private-key rule (RISK-008). Every command in it is copied and run once in an S case.
- **Exploratory charters (time-boxed 30 min each, report findings):**
  - **EX-1 Leak hunt:** try to make any script or the workflow print the URL, password, key or recipient: odd URL forms, bad flags, killed processes, error paths of `pg_dump`, `age`, `gh` and `docker`.
  - **EX-2 Interrupted and repeated runs:** SIGTERM `backup.sh` mid-dump, run it twice in the same minute, run `restore.sh` twice, run the drill twice in parallel (name and folder collisions), run it with a stale `.claude/tmp/restore-drill/` from a failed earlier run.
  - **EX-3 Odd data:** an empty table, a table with 100,000 small rows, a very long row, a table with a quoted or mixed-case name, a sequence at a high value, a database with an extra schema or extension; the dump, restore and verify stay consistent.
  - **EX-4 Windows:** Git Bash with `autocrlf=true`, path with spaces and parentheses, a key file on another drive, Docker Desktop mount of that path, `MSYS_NO_PATHCONV` unset by the caller.
  - **EX-5 App on the restored data** (local, synthetic): start the app against the restored scratch database and sign in as a seeded demo account; the Diary opens. Local only, and only if the execution phase has the lock for a build.
- **Reviewer risk signals to map once `docs/06-reviews/NUT-226/consolidated.md` exists** (it does not yet): any finding on secrets, pinning, mail or `--clean` safety gets one more case here.

## 13. Planned automation map (execution phase)

| File (under `tests/acceptance/nut-226/`) | Cases | Level |
|---|---|---|
| `oracle.ts`, `harness.ts` | oracle SQL, `if:` evaluator, container lifecycle, shims, secret-sentinel scan helper | support |
| `workflow-static.test.ts` | AC1-01, AC1-03, AC2-01, AC2-02, AC2-06, AC3-04, AC3-11, AC4-14, AC6-01..06, AC6-08 | A |
| `scripts-static.test.ts` | AC3-07 (scan half), AC5-14, AC7-09 (scan), AC7-13, AC8-10, scope guard | A |
| `dynamic/ac1-roundtrip.test.ts` | AC1-04..15 | S |
| `dynamic/ac3-artifact-secrecy.test.ts` | AC3-01..03, AC3-05..10, AC3-13 | S |
| `dynamic/ac4-bad-dumps.test.ts` | AC4-01..12 | S |
| `dynamic/ac5-drill.test.ts` | AC5-01..17 (fake `gh`) | S |
| `dynamic/ac7-restore-zone.test.ts` | AC7-01..11 | S |
| `dynamic/ac8-verify-zone.test.ts` | AC8-01..13 | S |
| `dynamic/role-grants.test.ts` | README role script, AC4-10 extended | S |
| Hosted, not files | AC1-02, AC1-16/17, AC2-03/04, AC7-12 (P-3), probes P-1..P-4, AC3-12, AC5-18 | H / N |

Probes P-1..P-4 are throwaway draft PRs from the story head (never merged, closed and branch deleted at once): P-1 a deleted
row, P-2 a changed migration, P-3 the `ALTER` removed from `restore.sh`, P-4 the zone check removed from `verify.sh` (expected
**green** on the self-test, see AC8-13). One probe at a time, because each spends about 3 Actions minutes.

## 14. Evidence expected in the test report

AC verification matrix (AC ID, test IDs, Pass/Fail, evidence); the list of hosted run URLs (story PR run, P-1..P-4);
`QA_DOCKER` run counts; the observed `SHOW TIME ZONE` string per alias (AC8-05); the table of cut offsets (AC4-03); the
before/after `pg_db_role_setting` diff (AC7-04); drill reports from the fake-`gh` runs; the carried conditions of §11 with
their owner and date (H6a Wed 6 Jan, H6c 12 or 13 Jan); Sev-1/2 count must be 0 for ACCEPT.

## 15. Test data and environment

Windows 11 Git Bash (autocrlf true) and `ubuntu-latest`. Docker Desktop. Containers: `postgres:17-bookworm` (scripts, scratch
server started with `-c timezone=Asia/Kolkata`), the project Compose db for the C run. Tools inside the script container:
`age` from the Debian package (installed at run time, needs network once). No shared or production environment, no Neon.

## 16. Open questions and assumptions

### 16.1 Open (non-blocking; QA proceeds with the stated default)
| ID | Question | Owner | Default used |
|----|----------|-------|--------------|
| OQ-1 | The self-test must poison the second database's zone so AC-7 is not vacuous (AC7-12). Not stated in AC-7, only "the `selftest` job covers it" | developer (via PR note); product-owner if AC text should say so | QA treats a non-poisoned self-test as AC-7 not met |
| OQ-2 | AC-5: does a largest gap above 24 h make the report FAIL, and may fewer than 14 runs pass? | product-owner | QA tests the fields and arithmetic only; verdict rule not asserted |
| OQ-3 | Architecture says "the last 14 successful runs"; about 10 exist at the start of S8. Is a drill on 10 acceptable evidence for EAC-1? | product-owner | report states "N of 14" |
| OQ-4 | The session-zone guard extension (architecture §5.3 rule 2: `ops/backup/` joins the scan, `restore.sh`'s `ALTER` becomes a second allow-list entry, root inputs including `.github/workflows/*.yml` join, GitHub #106 is open) says "STORY-13.03 at the latest". It is in none of AC-1..AC-8 or sub-tasks NUT-227..231 | product-owner (add an AC and a task, or record that #106 moves) | AC7-14 is written as conditional; QA checks it if the developer builds it |
| OQ-5 | Row counts and the dump must come from one snapshot (AC1-12); is the developer using one? | solution-architect / developer | tested as stated; severity decided at execution |
| OQ-6 | Is "5 MB" 5,000,000 or 5,242,880 bytes? | developer | tested only outside both |
| OQ-7 | How does the owner run the self-test locally (Dev Context: Compose)? Script, container image and `age` source | developer README | QA uses its own throwaway container and a run once on Compose |
| OQ-8 | Should `backup.sh` refuse a pooled host (AC3-13)? | architect | observation if no guard |

### 16.2 Assumptions (labelled, not inventions)
- ASSUMPTION A-1: script interfaces follow architecture §9.7; names that the architecture does not give (output folder, `verify.sh` arguments, manifest layout, timestamp format) are read from the README at execution.
- ASSUMPTION A-2: `workflow_dispatch` and the scheduled run are available on the default branch only after merge, so AC2-04 and AC3-12 cannot be observed on the story PR.
- ASSUMPTION A-3: Docker Desktop, Git Bash and `gh` (signed in, read access to Actions) exist on the QA machine; the drill's own `gh` needs only read access.
- ASSUMPTION A-4: the opt-in `QA_DOCKER=true` gate follows the existing "needs a database" convention (test-plan §10); the default `vitest run --coverage` include pattern (`tests/**/*.test.ts`) would otherwise pick the dynamic files up.

### 16.3 Issues for other roles
- **product-owner / scrum-master:** (1) OQ-4 above, the guard extension is owed by this story and not written down. (2) The epic file (`EPIC-13-release-readiness.md`) still says S6 for STORY-13.03, EAC-6 "built in S6" and "AC-1 to AC-6"; Jira says Sprint 3 and AC-1 to AC-8. (3) OQ-2 and OQ-3.
- **developer (via the PR, not the story):** OQ-1, OQ-5, OQ-6, OQ-7; `selftest` must not run on `schedule` or `workflow_dispatch` (AC-2 "no minutes"; architecture table says it triggers on `pull_request` only).
- **reviewer-security:** AC6-06 (image tag, unpinned `apt-get install age`) is an observation for them.
