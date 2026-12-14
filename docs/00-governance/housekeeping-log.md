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
