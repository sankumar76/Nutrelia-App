# Housekeeping Log

| Date | Deleted | Pushed | Updated | Branches removed | Issues |
|------|---------|--------|---------|------------------|--------|
| 2026-12-03 10:40 | 43 | 0 | 0 | 0 | 1 |
| 2026-12-04 | 0 | 0 | 0 | 2 (remote: tmp/NUT-11-ac4-violations [fake-token branch, PR #10 closed, delivery lead instruction]; docs/NUT-1-sprint-01-start [PR #8 merged, tip d20bae4 = PR head, no later commits]) | 0 |
| 2026-12-04 | 0 | 0 | 0 | 3 local (docs/NUT-1-standards-c13, docs/NUT-1-claude-md, feat/NUT-11-project-setup-ci: patch-equivalent in master 45bc8c8 and equal to origin; removed with `git branch -d`) | 3 (see below) |

Notes 2026-12-04 (after NUT-11 merge):

- Not removed, needs a person: worktree `.claude/tmp/wt-c13` (branch `feat/NUT-11-project-setup-ci-wt`) holds untracked round-1 review drafts `docs/06-reviews/NUT-11/{quality,security,standards}.md` that differ from the versions merged in master. Branch tip 74bd5f5 is already contained in `origin/feat/NUT-11-project-setup-ci`.
- Not removed: `.claude/tmp/` scratch (about 50 files) and the QA scratchpad (`nut11-r2b`, `boot-check.mjs`). `scripts/housekeeping.sh --apply` would also delete the live worktrees `wt-status` and `wt-c13` (it treats them as untracked scratch), and housekeeper may not use `rm`. Fix the script to skip git worktrees, or have a person delete the scratch by hand.
- Not removed: local `docs/NUT-1-sprint-01-start` (patch-equivalent in master but upstream deleted, `git branch -d` refuses; needs a person to run `-D`), `docs/NUT-1-inception` (25 commits not patch-equivalent in master), `tmp/NUT-11-ac4-violations` (remote already deleted; throwaway).
- Kept as instructed: `feat/NUT-12-prisma-neon-vercel-build`, `.claude/tmp/wt-status`. Untouched: `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`.

## 2026-12-05 - after NUT-12 merge (a0e600f)

| Date | Deleted | Pushed | Updated | Branches removed | Issues |
|------|---------|--------|---------|------------------|--------|
| 2026-12-05 | 0 | 0 | 0 | 0 | 3 |

- Apply NOT run. Preview lists 102 items, including the live ledger worktree `.claude/tmp/wt-status/` (must be kept) and `.claude/tmp/wt-c13/` (holds untracked NUT-11 review drafts). The script has no skip for git worktrees and the housekeeper may not use `rm`, so nothing was deleted. Same blocker as the previous run.
- Disk recovery pending: `.claude/tmp/qa-r2-clone` (~1 GB), `qa-nut12*` folders, scratch logs/scripts. Fix: make the script skip registered worktrees, or move `wt-status` outside `.claude/tmp` with `git worktree move`, then rerun `--apply`.
- Branch `feat/NUT-12-prisma-neon-vercel-build` (local and remote): kept. Squash-merged in PR #24, so it is not an ancestor of master and `git branch -d` refuses; `-D` is not allowed for the housekeeper. Needs a person (or orchestrator) to delete it.
- Kept: `feat/NUT-11-project-setup-ci-wt` (worktree wt-c13, unmerged by ancestry), `docs/NUT-1-status-sprint-01` (6 commits ahead of master), `docs/NUT-1-status-sprint-01-b` (live), `docs/NUT-1-sprint-01-start`, `docs/NUT-1-inception`, `tmp/NUT-11-ac4-violations`. Untouched: `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`.

### Follow-up 2026-12-05 (after worktrees moved out of .claude/tmp)

- `--apply` run: deleted 100 (scratch in `.claude/tmp/` incl. `qa-r2-clone`, `qa-nut12*`, logs, scripts, `.claude/tmp/.claude/`; plus `coverage/`, `playwright-report/`, `test-results/`), pushed 0, branches removed 0. C: free 17 GB -> 18 GB (df, rounded). Worktrees untouched.
- Still kept/needs a person: branch `feat/NUT-12-prisma-neon-vercel-build` (squash-merged, `-D` needed), `feat/NUT-11-project-setup-ci-wt` (wt-c13 with untracked NUT-11 drafts), `docs/NUT-1-sprint-01-start`, `docs/NUT-1-inception`, `tmp/NUT-11-ac4-violations`.
- Note: the script also appended its own row to the main checkout's `docs/00-governance/housekeeping-log.md` (uncommitted on master checkout); discard or ignore it.
| 2026-12-11 | 144 | 0 | 0 | 3 (local qa/NUT-14-automation, local feat/NUT-14-design-tokens-components, remote feat/NUT-14-design-tokens-components) | 2 (see below) |

Notes 2026-12-11 (after NUT-14 merge, PR #32 squash 731cac8):

- Main checkout switched to master and fast-forwarded to 731cac8; the user's uncommitted `Setup-Update.txt`, `.claude/settings.json` and untracked `.claude/agent-memory/` were left untouched.
- Removed worktree `wt-nut14-qa` and branch `qa/NUT-14-automation` (e5aaa00, ancestor of the NUT-14 branch; never pushed). Deleted `feat/NUT-14-design-tokens-components` (f49c6b1) locally and on origin with `-D` per the orchestrator's instruction: PR squash-merged, and `git diff origin/feat/NUT-14... 731cac8` differs only in `docs/standards/coding-standards.md`, a line that came from the later master commit f0f33c5 (#36), so no NUT-14 content is unmerged.
- `--apply` run: deleted 144 (scratch in `.claude/tmp/`, `coverage/`, `playwright-report/`, `test-results/`). `wt-status` was untouched (worktrees live outside `.claude/tmp/`; `git worktree list` checked before apply).
- Issues (2): uncommitted user changes in the main checkout (not ours to commit); remote `docs/NUT-1-sprint-01-start` is gone but not merged by ancestry, kept.
- The script again appended its own row to the master checkout's log; that stray line was restored away (`git restore` on that one file) and this entry replaces it.
| 2026-12-11 | 25 | 0 | 0 | 0 | 2 (see below) |

Notes 2026-12-11 (after C35 merge, PR #44 squash d6727c9):

- Main checkout switched from `fix/NUT-14-c35-e2e-networkidle` to `master` and fast-forwarded to d6727c9. Neither branch touched the user's files, so the switch was clean; `Setup-Update.txt`, `.claude/settings.json` and untracked `.claude/agent-memory/` are untouched and uncommitted.
- `--apply` run: deleted 25 (scratch in `.claude/tmp/` incl. `c35-old/`, `c35*` logs and PR bodies, `qa-nut12-*`; plus `coverage/`, `test-results/`), pushed 0, branches removed 0. Worktrees `wt-nut15-qa` and `wt-status` untouched.
- Needs a person: `fix/NUT-14-c35-e2e-networkidle` (8e6696f) is squash-merged (PR #44) so the script cannot prove it merged and kept it; it still exists locally and on origin. Removal needs `git branch -D` plus `git push origin --delete`, outside this role.
- Also kept: `docs/NUT-1-sprint-01-start` (remote gone, not merged by ancestry), `tmp/NUT-11-ac4-violations` (remote gone), older `docs/NUT-1-status-sprint-01`, `-b`, `docs/NUT-1-inception`.
- Issues (2): uncommitted user changes in the main checkout (not ours to commit); `docs/NUT-1-sprint-01-start` gone on GitHub but not merged.
- The script again appended a row to the master checkout's log; that stray line was restored away and this entry replaces it.

Notes 2026-12-12 (after NUT-15 Done, PR #46 squash c979b6c):

- Main checkout switched from `feat/NUT-15-app-shell-diary` to `master` and fast-forwarded to c979b6c. User files (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`) untouched.
- Removed worktree `wt-perf-nut13` (detached a1ae841, clean, commit is on pushed `feat/NUT-13-email-transport`; only ignored build output). Kept `wt-nut15-qa`: it now holds `qa/NUT-91-def-018` with a commit made minutes earlier, so it is in active use.
- Scratch in `.claude/tmp/` NOT deleted (0 files): `scripts/housekeeping.sh --apply` has no exclude option and would also delete the protected `locked3.sh`, `build-lock-3/` and files from the last 6 hours used by running agents. Preview only was run. About 94 older top-level entries (NUT-15/NUT-12 scratch, patch*.mjs, f2f4* logs) are eligible once agents finish.
- Branch sync skipped on purpose (other agents active): `feat/NUT-17-register` is 6 ahead of origin; `feat/NUT-18-login-logout` tracks `origin/feat/NUT-17-register` by mistake; `qa/NUT-15-automation` is 7 ahead (not an agent prefix, script ignores it).
- For Santhosh (`git branch -D` / remote delete, outside agent role): `feat/NUT-15-app-shell-diary`, `qa/NUT-15-automation`, `qa/NUT-15-test-design` (all squash-merged via PR #46), plus the earlier `fix/NUT-14-c35-e2e-networkidle`.

## 2026-12-13 (after NUT-17 Done, PR #63 squash-merged as 8ff71a3)

- Preview only; nothing deleted, nothing pushed, nothing moved (0 / 0 / 0). Preview lists 208 temp entries but `scripts/housekeeping.sh --apply` has no exclude option and would also delete the protected `locked3.sh`, `build-lock-3/` (held by dev-NUT-19) and `build-lock-3-queue/`, plus NUT-16/18/19 scratch from the last 12 hours. Old scratch (NUT-12/13/15/17 logs, patch*.mjs, f2f4*, qa-nut12-* dirs, build.lock, build-lock-2) is eligible once no agent is running.
- Worktrees kept: `wt-nut17-dev` and `wt-nut17-qa` hold commits not on master by hash (PR #63 was squashed; `feat/NUT-17-register` at ac9c5b4 is also 4 behind origin, `qa/NUT-17-automation` e91e955 carries QA commits). `wt-nut13-qa` (`qa/NUT-13-test-design` f5ef76d, 1 unique commit) and `wt-nut15-qa` (`qa/NUT-91-def-018`, 2 unique commits) also kept: unique commits, no agent-allowed way to delete them.
- For Santhosh (`git worktree remove`, `git branch -D`, remote delete): `feat/NUT-17-register`, `qa/NUT-17-automation`, `qa/NUT-17-test-design`, `qa/NUT-13-test-design`, `qa/NUT-15-automation`, `qa/NUT-15-test-design` once their content is confirmed in master; then the worktrees `wt-nut17-dev`, `wt-nut17-qa`, `wt-nut13-qa`.
- Stale refs for the five branches Santhosh already deleted: none left (`git worktree list` and `git branch` show no trace; `git fetch --prune` run).
- Main checkout: master 2 behind origin with user-owned uncommitted files (`Setup-Update.txt`, `.claude/settings.json`), so not fast-forwarded.

## 2026-12-14 (stop on NUT-18 QA permission-denial blocker)

- Report only; deleted 0, pushed 0, fast-forwarded 0, issues 1. `scripts/housekeeping.sh` not run (still cannot exclude live files, #20).
- Push: none needed. Every in-progress branch (feat/NUT-16, 18, 19; qa/NUT-16, 18, 19; docs/NUT-1-status-sprint-01-c; docs/NUT-17-js-budget-ruling) matches its origin. `qa/NUT-15-automation` is 7 ahead of origin but is a deletion candidate (PR #46 squashed), so not pushed.
- Master: local c979b6c, origin 8ff71a3 (2 behind, fast-forward possible) but the main checkout has user-owned changes (`Setup-Update.txt`, `.claude/settings.json`, untracked `.claude/agent-memory/`), so NOT fast-forwarded.
- Candidates for Santhosh (unchanged from 2026-12-13; commit counts by hash are inflated by squash merges, confirm content in master first): worktrees `wt-nut17-dev`, `wt-nut17-qa`, `wt-nut13-qa` (all clean); branches `feat/NUT-17-register` (local ac9c5b4 is 4 behind origin), `qa/NUT-17-automation`, `qa/NUT-17-test-design`, `qa/NUT-13-test-design`, `qa/NUT-15-automation`, `qa/NUT-15-test-design`. Rule needed on `qa/NUT-91-def-018` (`wt-nut15-qa`, clean, 2 unique commits).
- Scratch: `.claude/tmp/` has 210 top-level entries; old NUT-12/13/15/17 logs, patch*.mjs, f2f4* logs, qa-nut12-* dirs, build.lock, build-lock-2 are eligible once no agent runs. Kept: locked3.sh, locked.sh, build-lock-3-queue/, and all NUT-16/18/19 logs, pr19-body.md, nut16-r1-e2e.sh.
- Needs a person: `qa/NUT-18-test-design` tip f64508b is a WIP commit (report INCONSISTENT, sections 8 and 9 stale) pending the denied rewrite; resolve before the NUT-18 gate.

## 2026-12-15 (after NUT-18 #76, NUT-19 #80, C51 #78, DEF-024 #85 merged; master fa4ef99)

- Preview only; deleted 0, pushed 0, updated 0, branches removed 0, issues 3. `scripts/housekeeping.sh --apply` was NOT run: it has no exclude option, and the preview (221 entries) lists the protected `.claude/tmp/locked3.sh`, `locked.sh` and `build-lock-3-queue/` (plus `lhci/`, c51-* and NUT-16 scratch the developer may still use). Its sync step would also push `feat/NUT-16-four-width-a11y` (+4), where the developer is working, and try to fast-forward `feat/NUT-19-age-gate` and `feat/NUT-17-register`, both checked out in worktrees. `build-lock-3` itself is not present at the moment; only `-queue` is.
- Merge state verified by PR (squash merges): `feat/NUT-18-login-logout` #76, `feat/NUT-19-age-gate` #80, `test/NUT-17-c51-signed-in-lighthouse` #78, `fix/NUT-111-master-ci-webkit-gitleaks` #85, `feat/NUT-17-register` #63 are all MERGED. `qa/NUT-18-test-design`, `qa/NUT-19-test-design`, `qa/NUT-17-automation`, `qa/NUT-13-test-design`, `qa/NUT-91-def-018` have no PR of their own. QA docs and specs on the NUT-18/19 QA branches are byte-identical in master; the remaining differences are files master changed later (auth, register, messages, seed), plus `e2e/nut-19-qa-age-gate.spec.ts`, `tests/integration/qa-nut-19-register.test.ts` and `age-gate-atomic.test.ts`, which differ and should be eyeballed before deletion.
- Worktrees all clean (no tracked changes) and not ahead of origin: `wt-nut18-dev`, `wt-nut18-qa`, `wt-nut19-dev` (4 behind origin), `wt-nut19-qa`, `wt-c51-qa`, `wt-fix-m4`, `wt-nut17-dev` (4 behind), `wt-nut17-qa`, `wt-nut13-qa`, `wt-nut15-qa`. Left in place: removing them deletes files, which this role may only do through the script.
- KEPT as instructed: `wt-status`, `wt-nut16-dev`, `wt-nut16-qa`, `wt-arch-budget`, the build-lock files and `locked3.sh`; user files `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/` untouched. Main checkout master is local c979b6c, 6 behind origin; not fast-forwarded because of those user changes.
- For Santhosh (outside agent rules; run from the main checkout):
  - SEC-04 first: delete `feat/NUT-19-age-gate` and `qa/NUT-19-test-design` locally and on origin (both hold pre-squash 57f4e0e; `feat/NUT-16` also holds it and must be rebased or recreated before it merges).
  - Remove worktrees (`git worktree remove`): `wt-nut18-dev`, `wt-nut18-qa`, `wt-nut19-dev`, `wt-nut19-qa`, `wt-c51-qa`, `wt-fix-m4`, `wt-nut17-dev`, `wt-nut17-qa`, `wt-nut13-qa`, `wt-nut15-qa`.
  - Then `git branch -D` and `git push origin --delete` for: `feat/NUT-18-login-logout`, `qa/NUT-18-test-design`, `feat/NUT-19-age-gate`, `qa/NUT-19-test-design`, `test/NUT-17-c51-signed-in-lighthouse`, `fix/NUT-111-master-ci-webkit-gitleaks`, `feat/NUT-17-register`, `qa/NUT-17-automation`, `qa/NUT-13-test-design`, `qa/NUT-91-def-018` (after confirming content), plus earlier `feat/NUT-15-app-shell-diary`, `qa/NUT-15-automation`, `qa/NUT-15-test-design`, `fix/NUT-14-c35-e2e-networkidle`, `qa/NUT-17-test-design`.
  - Scratch: once no agent runs, `scripts/housekeeping.sh --apply` is safe only after `locked3.sh`/`build-lock-3*` are no longer needed; a `--keep` or exclude option for them would let housekeeping run during a sprint (issue for the toolkit).
  - Then `git -C main pull --ff-only` after committing or stashing `Setup-Update.txt` and `.claude/settings.json`.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 3`.

## 2026-12-15 (Sprint 1 complete, before the customer-review stop; master e3c4df7 on GitHub)

- Cleaned only the two worktrees whose scratch is unprotected, with `scripts/housekeeping.sh --apply --clean-only` run inside each: `wt-fix-m4` deleted 13 (`pw-firefox`, `pw-webkit` ~529 MB, proof/control/pr-body logs and scripts, `qa-nut12-*`, `test-results/`); `wt-nut16-qa` deleted 21 (`edit_qa.py`, `nut112-qa-webkit*.log`, `s1-reg-*.log`, `job-*.log`, `qa-nut12-*`, `coverage/`, `test-results/`). The script's own appended row in each worktree's tracked log was restored (`git restore`) so both stay clean.
- NOT applied in the main checkout: the script has no exclude option and its preview lists `.claude/tmp/locked.sh`, `locked3.sh` and `build-lock-3-queue/` (plus `build.lock`, `build-lock-2`) which must be kept. The requested `probe-wk/` (with node_modules), `m2-webkit.log`, `m2-webkit-attempt2.log` and `f6-failed.log` are therefore still there.
- `--sync-only --apply` NOT run: it would only try to fast-forward `feat/NUT-17-register` (checked out in a worktree, so git refuses) and cannot touch `master` (dirty with the user's files, 9 behind). No branch was deleted, none pushed, none moved.
- Left as is: `wt-status`, `docs/NUT-1-status-sprint-01-c` (in sync with origin), `sprint/01`, `master`, `qa/NUT-1-sprint-01-regression` (and `wt-nut16-qa`), user files `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`.
- Processes: no node, next, playwright or browser process from a Nutrelia path is running. Containers: `nutrelia-db` (healthy) and `accucut-demo-db` (other project, untouched).
- Database: `nutrelia_e2e_nut112` exists on `nutrelia-db` (also `nutrelia_shadow` and several `nutrelia_test_*`). Not dropped (outside the rules).
- Leftover folders that are no longer git worktrees (empty or stale): `wt-nut13-dev`, `wt-nut15-a6-master`, `wt-nut19-dev`, `wt-nut19-qa`, `wt-perf-nut13`.
- Still on GitHub and locally (squash-merged; the script cannot remove them, `-D` is outside the rules): `feat/NUT-16-four-width-a11y`, `qa/NUT-16-test-design` (SEC-04: both carry pre-squash `57f4e0e`, delete first), `fix/NUT-112-global-setup-browser`, `fix/NUT-113-webkit-date-focus-ring`, `fix/NUT-111-master-ci-webkit-gitleaks`, `feat/NUT-17-register`, `feat/NUT-18-login-logout`, `qa/NUT-13-test-design`, `qa/NUT-15-*`, `qa/NUT-17-*`, `qa/NUT-18-test-design`, `qa/NUT-91-def-018`, `test/NUT-17-c51-signed-in-lighthouse`, `docs/NUT-17-js-budget-ruling`, `feat/NUT-11-project-setup-ci`, `docs/NUT-1-claude-md`, `docs/NUT-1-standards-c13`, `docs/NUT-1-standards-c22`. Verify each is merged by PR before deleting; `qa/NUT-15-automation` is 7 commits ahead locally of origin.
- For Santhosh (run from the main checkout):
  - Scratch: `rm -rf ".claude/tmp/probe-wk" ".claude/tmp/m2-webkit.log" ".claude/tmp/m2-webkit-attempt2.log" ".claude/tmp/f6-failed.log"`
  - SEC-04 first (remote then local; remove the worktrees `wt-nut16-dev`, `wt-nut16-qa` first for the local part): `git push origin --delete feat/NUT-16-four-width-a11y qa/NUT-16-test-design`
  - Worktrees: `git worktree remove --force` for `wt-fix-m4`, `wt-nut16-dev`, `wt-nut17-dev`, `wt-nut17-qa`, `wt-nut18-dev`, `wt-nut18-qa`, `wt-c51-qa`, `wt-nut13-qa`, `wt-nut15-qa`, `wt-arch-budget` (after PR #31 merges: `wt-nut16-qa`, `wt-status`).
  - Branches: `git branch -D` and `git push origin --delete` for the squash-merged list above.
  - Database: `docker exec nutrelia-db sh -c 'psql -U "$POSTGRES_USER" -c "DROP DATABASE nutrelia_e2e_nut112"'`
  - Later, a `--keep` or exclude option in `scripts/housekeeping.sh` would let it run in the main checkout without losing `locked3.sh` and `build-lock-3*`.
- Activity Log line for orchestrator: `housekeeper · deleted 34 · pushed 0 · issues 4`.

## 2026-12-15 (routine, Sprint 2 in flight; origin/master ae95a6a)

- Preview only; deleted 0 (0 MB), pushed 0, updated 0, branches removed 0, issues 2. `scripts/housekeeping.sh --apply` NOT run in the main checkout: it still has no exclude option and no age filter, and the preview (229 top-level entries in `.claude/tmp/`, 72 MB) lists the protected `locked.sh`, `locked3.sh`, `build-lock-3/`, `build-lock-3-queue/` and today's `g5-95-*.log`, `nut114-lint.log`. Deleting them by hand is not allowed for this role (no `rm`). Free virtual memory was 10.96 GB, nothing heavy run.
- Sync: `git fetch` only. All Sprint 2 branches match origin (wt-s2-dev1/2/3, wt-s2-qa1/2); `docs/NUT-1-status-sprint-02` is 2 ahead of origin (orchestrator pushes). Not fast-forwarded: `master` in the main checkout (10 behind origin) because of the user's changes (`Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/`); `feat/NUT-17-register` (4 behind, checked out in a worktree). `qa/NUT-15-automation` is 7 ahead of origin and a deletion candidate, so not pushed.
- Eligible scratch older than today (everything from 11 to 14 Dec: NUT-12/13/15/17/18 logs, patch*.mjs, f2f4*, c51-*, nut16-*, qa17-*, qa-nut12-* dirs, r2-*, r3-*, `qa17-e2e.json` and `qa17-e2e3.log` ~5 MB each, `qa-nut15-f5.json` ~4 MB, `build.lock`, `build-lock-2`) plus 15 Dec `m2-webkit*.log`, `f6-failed.log`, `phone-build.log`, `probe-wk/`. Left in place.
- For Santhosh, unchanged from the earlier 2026-12-15 entries (merged Sprint 1 work, verify by PR first): SEC-04 deletions of `feat/NUT-16-four-width-a11y`, `qa/NUT-16-test-design`; worktrees `wt-arch-budget`, `wt-c51-qa`, `wt-fix-m4`, `wt-nut13-qa`, `wt-nut15-qa`, `wt-nut16-dev`, `wt-nut16-qa`, `wt-nut17-dev`, `wt-nut17-qa`, `wt-nut18-dev`, `wt-nut18-qa`; branches `feat/NUT-17-register`, `feat/NUT-18-login-logout`, `fix/NUT-111-*`, `fix/NUT-112-*`, `fix/NUT-113-*`, `qa/NUT-13-*`, `qa/NUT-15-*`, `qa/NUT-17-*`, `qa/NUT-18-*`, `qa/NUT-91-def-018`, `test/NUT-17-c51-signed-in-lighthouse`, `qa/NUT-1-sprint-01-regression`. Stale non-worktree folders: `wt-nut13-dev`, `wt-nut15-a6-master`, `wt-nut19-dev`, `wt-nut19-qa`, `wt-perf-nut13`. Scratch DBs `nutrelia_shadow_nut97` / `nutrelia_main_nut97` kept for NUT-97.
- Toolkit issue (repeat): add `--keep <glob>` and `--older-than` to `scripts/housekeeping.sh` so it can run mid-sprint.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 2`.

## 2026-12-15 (after PR #95, #103, #98 merged; origin/master 1e312b5)

- Preview only; deleted 0, pushed 0, updated 0, branches removed 0, issues 2. Previewed from `wt-status` (nothing to clean there, so the script would remove nothing). `scripts/housekeeping.sh --apply` NOT run in the main checkout: it still has no `--keep` or `--older-than`, so it would delete the whole of `.claude/tmp/`, including the protected `locked3.sh`, `build-lock-3-queue/` and the in-flight `nut97-*`, `qa149-*` and today's `g5-*` logs. Deleting by hand is not allowed for this role. The sync part was not applied either: it would try to fast-forward `master` (user's uncommitted `Setup-Update.txt`, `.claude/settings.json`, `.claude/agent-memory/` in the main checkout) and `feat/NUT-17-register` (checked out in a worktree).
- Merge check (GitHub, all squash-merged, so `git branch --merge` cannot see them; local and remote tips are identical, 0 ahead / 0 behind, and all three worktrees are clean):
  - `fix/NUT-12-ac6-10-pool-flake` PR #103 MERGED 22:02Z (worktree `wt-s2-dev1`, kept: may be reused soon)
  - `feat/NUT-114-e2e-sharding` PR #98 MERGED 22:15Z (worktree `wt-s2-dev2`)
  - `test/NUT-19-c54a-sentry-tripwire` PR #95 MERGED 19:49Z (no worktree; local branch and remote branch still exist)
  - `qa/NUT-114-test-design` has NO PR and is NOT in master: it holds one unmerged file, `docs/07-qa/NUT-114-test-cases.md` (180 lines). Kept; worktree `wt-s2-qa1` kept. Needs a decision (open a docs PR, or confirm it can be dropped).
- Kept, in progress (not touched): worktrees `wt-status`, `wt-s2-dev3`, `wt-s2-qa2`, `wt-s2-dev4`, `wt-s2-qa3` (also `wt-s2-qa97`, detached at bd16fd0, NUT-97 review); PRs #100 (NUT-97) and #102 (NUT-149) are open. Local DBs `nutrelia_main_nut97`, `nutrelia_shadow_nut97`, `nutrelia_e2e_nut97`; build lock files; the user's own files.
- Scratch candidates in `.claude/tmp/` of the main checkout (not deleted): `g5-95-*`, `g5-95r2-*`, `g5-98-*`, `g5-98r2-*`, `nut114-lint*.log`, `nut95-lint.log` (stories merged today, safe once nobody needs the evidence), plus the older Sprint 1 items listed in the previous entry. Still protected: `g5-100-*`, `g5-102-*`, `g5-103-*` (103 merged but its logs are from today's runs), `locked.sh`, `locked3.sh`, `build-lock-3-queue/`, `nut97-*`, `qa149-*`.
- Needs Santhosh (all need `git worktree remove` / `git branch -D` / `git push origin --delete`, which this role may not run; none done):
  - Now safe to remove: worktree `wt-s2-dev2` and branch `feat/NUT-114-e2e-sharding` (local and remote); branch `test/NUT-19-c54a-sentry-tripwire` (local and remote). `fix/NUT-12-ac6-10-pool-flake` and `wt-s2-dev1`: also merged, remove when the dev no longer needs the worktree.
  - Decide: `qa/NUT-114-test-design` (unmerged, see above).
  - Earlier backlog from the 2026-12-15 entries is unchanged (Sprint 1 worktrees and branches, SEC-04 deletions).
- Toolkit issue (third repeat): add `--keep <glob>` and `--older-than <days>` to `scripts/housekeeping.sh`, and a worktree-removal step for worktrees whose PR is merged. Without them the script cannot be used mid-sprint.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 2`.

### 2026-12-15 (after NUT-149 #102, design-sync #113, NUT-210 #115)
- Preview only; deleted 0, pushed 0, updated 0, branches removed 0, issues 2. `--apply` NOT run: the script has no `--keep`/`--older-than`, so it would delete all 301 untracked items in `.claude/tmp/` of the main checkout, including the protected `locked3.sh`, `build-lock-3/`, `build-lock-3-queue/`, `build-lock-2/`, `build.lock/` and the in-use `nut97-*`, `qa97-*`, `qa149-*`, `nut19/`, `qlt-c73/` items, plus `playwright-report/` and `test-results/`. The sync step would also push the active NUT-97 branch (+10).
- Merge check (GitHub): PR #98 (`feat/NUT-114-e2e-sharding`), #102 (`feat/NUT-149-db-timezone-utc`), #115 (`fix/NUT-210-age-gate-lock-test-await`) and #113 (`docs/NUT-1-design-sync`) are all MERGED. Worktrees `wt-s2-dev2`, `wt-s2-dev4`, `wt-s2-dev5`, `wt-design-sync` are clean. A two-dot diff against origin/master is not empty for any of the four branches (master has moved on, and branch-side insertions remain), so branch removal needs Santhosh to confirm.
- Needs Santhosh: remove worktrees and local/remote branches of the four merged PRs above (`git worktree remove`, `git branch -D`, `git push origin --delete`; not permitted for this role). Finished scratch to remove by hand: `g5-95*`, `g5-98*`, `g5-102*`, `g5-115*`, `c73-sec-probe/`, `qa210-clone/`, `qa-nut19-c73/`, `dev5-*`, `robo-dev5.*`, `fnsize-c73.cjs`. Keep: `locked3.sh`, lock directories, `nut97-*`, `qa97-*`. `qa/NUT-114-test-design`, `qa/NUT-149-test-design`, `qa/NUT-115-NUT-107-test-design` and `qa/NUT-97-test-design` (wt-s2-qa1/qa3/qa4/qa2) hold test-design docs not on master; never delete without a decision. Stray empty `.claude/tmp-edit.js` in wt-s2-qa4 and `qa-probe.test.ts` in wt-s2-qa97 left for Santhosh.
- Toolkit issue (fourth repeat): add `--keep <glob>`, `--older-than <days>` and a merged-worktree removal step to `scripts/housekeeping.sh`.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 2`.

## 2026-12-21 - after merges NUT-97 (#100), NUT-214 (#127), NUT-115 (#117)
- Merge check (GitHub): #100, #127, #117 MERGED; branch heads (fffc625, 3ef1cdb, d00b308) equal their origin heads; worktrees clean apart from ignored scratch.
- Removed with `git worktree remove` (no force): wt-s2-dev1 fully; wt-s2-dev3 and wt-s2-dev6 deregistered, empty directories remain (node_modules cleanup slow, left for Santhosh).
- Sync-only `--apply`: fast-forwarded feat/NUT-17-register (+4). Clean step NOT applied (same reason as the entry above: the script deletes all of `.claude/tmp/`, including protected lock files and in-use scratch; 360 items previewed). Preview delete count 360, deleted 0, pushed 0, issues 2.
- Kept: local branches feat/NUT-97-..., feat/NUT-115-..., test/NUT-214-... and their origin branches (script deletes only when GitHub copy is gone; `git branch -D` not permitted). wt-s2-qa97 kept: untracked `tests/integration/qa-probe.test.ts`. Remote merged branches to delete by hand: origin/feat/NUT-97-login-lockout-signup-throttle, origin/feat/NUT-115-field-text-16px, origin/test/NUT-214-c83-tripwire-v1023.
- Not touched: wt-p1-nut115/.next (user to delete), nutrelia_e2e_* databases (psql unavailable here; not listed).
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 2`.

### 2026-12-21 - after NUT-107 merge (PR #136, 4f0e9bd)
- Worktree wt-s2-dev2: was clean (tracked and untracked); `git worktree remove` (no force) deregistered it but the slow node_modules cleanup left a partial directory `wt-s2-dev2/` (node_modules, a stray PRD .docx, package files) for Santhosh to delete; `git worktree prune` run. Local branch feat/NUT-107-required-field-convention deleted with safe `git branch -d` (tip be35c7c still on origin; origin branch left for hand deletion).
- Dropped private test DB nutrelia_e2e_qa107 on the local Docker `nutrelia-db` (127.0.0.1:55432), no active connections, no FORCE. Other nutrelia_e2e_* DBs left.
- Stray WebKitNetworkProcess.exe PID 26740 (started 05:30): parent PID 4644 not running, no sibling WebKit/Playwright processes, so orphaned. Plain `taskkill` (no /F) ended it.
- Clean step NOT applied: the script preview lists all 373 items under `.claude/tmp/`, including build.lock, build-lock-2, build-lock-3, build-lock-3-queue and locked3.sh, which must not be touched. So rp15.js was not deleted. Sync-only `--apply` not run (master is 26 behind with uncommitted changes; NUT-97 and NUT-115 branches kept per instruction).
- wt-p1-nut115/.next: directory no longer exists; nothing to do.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 3`.

### 2026-12-23 - after NUT-246 (#158, 1d4b355) and NUT-116 (#125, 01f4dcf)
- Preview (run from wt-status, `--apply` NOT run, per the coordinator's guard): would delete 18 scratch items in wt-status `.claude/tmp/`, fast-forward master (+33) and fix/NUT-224 (+3), and warned on feat/NUT-115-field-text-16px and feat/NUT-97-login-lockout-signup-throttle (deleted on GitHub, squash-merged, not ancestors of master).
- Sync: pushed qa/NUT-15-automation (+7, a79f2ec, no PR yet; unique QA work now safe on GitHub). Fast-forwarded fix/NUT-224-webkit-race-specs (+3) inside its clean worktree. master (+33 behind) not updated: it is checked out in the main folder with uncommitted changes (not touched).
- Worktrees removed with `git worktree remove` (no force; clean, branch tip equal to origin, PR merged): wt-s2-fix223 (#146), wt-s2-fix224 (#150), wt-s2-fix225 (#152), wt-s2-dev8 (#138), wt-s3-dev246 (#158). Partial directories left behind by slow node_modules cleanup: wt-s2-dev8, wt-s2-fix224, wt-s2-fix225 (plus older wt-s2-dev2, wt-s2-dev6). Their local branches were kept (squash-merged, need `git branch -D`, not permitted).
- Dropped private test DB nutrelia_e2e_qa116 on `nutrelia-db` (0 connections, no FORCE). 12 other nutrelia_e2e_*, 3 nutrelia_shadow*, nutrelia_main_nut97, nutrelia_qa_cc_r2, a stray `QA-Tz "Q" ...` DB and 64 nutrelia_test_* left for a person.
- Scratch in main `.claude/tmp/` NOT deleted (the script is the only permitted delete route and `--apply` is barred; 451 items older than today are candidates, locked3.sh, build.lock, build-lock-2, build-lock-3-queue excluded). Kept: wt-s2-dev7 (untracked .claude-npmci.log), wt-s2-qa4 (untracked .claude/tmp-edit.js, test-design branch not on master), wt-s2-qa2, wt-status, wt-design-sync, detached wt-check94, wt-qa-s2reg, wt-qa225.
- Needs a person: deletion commands for merged local/remote branches, scratch and databases are in the hand-off; master fast-forward in the main folder.
- Toolkit issue (fifth repeat): `scripts/housekeeping.sh` still lacks `--keep`/`--older-than` and a merged-worktree removal step, so the clean step cannot be applied mid-sprint.
- Activity Log line for orchestrator: `housekeeper · deleted 0 files, 5 worktrees, 1 DB · pushed 1 · issues 4`.

### 2026-12-27 - after NUT-256 (#164, 9d2909d), report only
- Nothing deleted; no branch or worktree removed or moved. `--apply` not run. Preview run with `--clean-only` from the main folder: 547 items.
- **Do not apply while runs are live:** the preview includes `build-lock-3/` (held by qa255-b1b at 15:08), `build-lock-3-queue/`, `locked3.sh` and the live NUT-255 / NUT-117 logs in `.claude/tmp/`.
- Candidates for the coordinator: worktrees wt-qa256-base (3 untracked specs, identical to the copies on master) and wt-s3-dev256 (clean, #164 merged); older clean worktrees and unregistered leftover folders; squash-merged local and remote branches; `wt-status/.claude-tmp-c23` (older draft of `docs/07-qa/c23-hosted-checks.md`, not byte-identical to any commit); old `.claude/tmp/` scratch.
- Build-lock queue: ticket `...-10939` (qa255-b1b, the current lock owner) still queued; left for the wrapper.
- Activity Log line for orchestrator: `housekeeper · deleted 0 · pushed 0 · issues 2`.
