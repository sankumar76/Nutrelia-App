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
