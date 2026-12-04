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
