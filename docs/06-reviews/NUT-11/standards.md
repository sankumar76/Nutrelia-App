# Review Report — NUT-11 (STORY-01.01) — Standards

> **DRAFT - paused, review incomplete.** Paused by request before the tooling gates were run and before the
> commit-history check. Findings below are from reading the diff and config in full; see "Not yet reviewed".

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 (DRAFT, paused) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | `74bd5f59ada08b998993bc726780bc5daccb0dc9` |
| Date | 2026-12-03 |
| **Verdict** | **REQUEST CHANGES** (provisional: one Major, STD-01) |

## Summary
The scaffold follows the architecture source tree, layering, naming (kebab-case files, named exports, no enums, no `any`) and security hygiene well: actions pinned to SHAs, least-privilege workflow permissions, names-only `.env.example`, env errors that never echo values, pure `lib` header builder with tests. One Major: the repo does not force LF line endings, so the quality loop (`npm run lint`) fails on a Windows checkout, which is the team's own platform (G5-OBS-1, STD-01). The ESLint 9 deviation is justified and rated Info (STD-02). The rest are Minor/Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 5 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Prettier, ESLint, tsc, tests, build | `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build` | **Not run by this reviewer (paused).** Relying on G5 (orchestrator, local, 74bd5f5) and CI run 47157209776: all green on Linux. G5-OBS-1 (CRLF) not re-run by me; the cause was confirmed by reading `.gitattributes` and `.prettierrc` (below) |
| Secrets / hard-coded URLs | manual read of the full diff | None found. `.env.example` has names only; tests use obviously fake values |
| Dependency approval | manual read of `package.json` vs architecture §11 | All majors match §11 except ESLint 9 (STD-02). No package outside §11 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `.gitattributes:1-8` (with `.prettierrc:1-7`, `package.json:14`) | Coding Standards §11 (tooling must pass; `prettier --check .`), §9 (no unrelated churn); AC-1 "fresh clone"; CLAUDE.md §1 lint command; G5-OBS-1 | `.gitattributes` forces LF only for `*.sh` and `.husky/*` (and CRLF for `*.ps1`). All other text files follow `core.autocrlf`. `.prettierrc` sets no `endOfLine`, so Prettier 3 expects LF. On Windows with `core.autocrlf=true`, a fresh clone checks out CRLF and `prettier --check .` (inside `npm run lint`) fails on 29 files for line endings only. | CI on Linux hides it, but the delivery lead and agents work on Windows 11. `npm run lint` and G5 cannot pass on a fresh clone there, so AC-1 holds only on Linux. Every Windows contributor sees a red loop or runs `prettier --write` and creates noisy local diffs. | Add a generic rule **before** the specific ones: `* text=auto eol=lf`. Keep the `*.ps1 text eol=crlf` line (it comes later, so it wins). Index content is already LF (CI passes), so no repo renormalisation is needed; working trees need a re-checkout (`git rm --cached -r . && git reset --hard`, or a fresh clone). Do not "fix" it with `endOfLine: "auto"` in `.prettierrc`: that hides the inconsistency instead of removing it. Rating note: Major, not Critical, because CI is green and the fix is one line. |
| STD-02 | Info | `package.json:37`, `eslint.config.mjs` | Architecture §11 (ESLint 10); Coding Standards §11 (ESLint + `jsx-a11y` + `import/order`); §5 (architect approval) | ESLint 9.39.5 instead of 10 (Dev deviation 1). Reason is concrete: `eslint-plugin-import` 2.32 crashes in `import/order` on ESLint 10, and `jsx-a11y` 6.10 peers `^9`. Standards §11 names no ESLint major but requires both plugins. | None today; the lint gate works and the choice is recorded. Architecture §11 now disagrees with the repo until the architect confirms. | **Accepted.** Do not block. Action for `solution-architect`: update the §11 row to "ESLint 9.x until `eslint-plugin-import` and `jsx-a11y` support 10" and raise the `follow-up` issue the developer only "suggested" (also for the `effect` override and `style-src-attr`). |
| STD-03 | Minor | `README.md:16`, `.env.example:2`, `src/instrumentation.ts:1-4` | Coding Standards §8 (docs match behaviour) | Both say the server "refuses to start". The Dev Record (deviation 5) says the process stays up, logs the error, and every request returns HTTP 500. | A reader expects a crash and a failing health check; behaviour differs. | Reword: "On a missing or malformed variable the server logs the variable names (never values) and every request returns HTTP 500." |
| STD-04 | Minor | `eslint.config.mjs:161` | Coding Standards §10 (named exports only except Next.js files) | The "config files need default exports" override also lists `src/proxy.ts`, but `proxy.ts:8` uses a named export (`export function proxy`). The exemption is unused and silently disables the named-export rule for that file. | A future default export in `proxy.ts` would pass lint. | `files: ["*.config.{ts,mjs}"]` only. If Next.js needs a default export later, add it back then. |
| STD-05 | Minor | `.github/workflows/ci.yml:103` | Coding Standards §5 / §11 (supply chain, reproducible tooling) | `python3 -m pip install --user semgrep` is unpinned, so each run takes whatever is latest. Every other action is pinned to a SHA. | A new Semgrep release can break or change the gate with no repo change; weak provenance. Cross-ref `reviewer-security`. | Pin the version (`semgrep==<x.y.z>`) and let Dependabot (`pip` ecosystem) or a manual bump update it. |
| STD-06 | Minor | `.github/dependabot.yml:8,14` | Coding Standards §11 (Dependabot) | Labels `dependencies` and `ai-delivery` are applied. `scripts/setup-github-labels.*` was grepped for `dependencies` and nothing was found, so the label may not exist. Dependabot skips labels that do not exist and logs a warning. | Dependabot PRs may arrive unlabelled. `ai-delivery` is created by the script (not re-verified). | Create the `dependencies` label (add it to `scripts/setup-github-labels`, or `gh label create dependencies`), or drop it from the file. Confirm on the first Dependabot PR. |
| STD-07 | Minor | `src/lib/result.ts:13,17`, `src/lib/errors.ts:52` | Coding Standards §8 (public functions have doc comments) | `ok`, `fail` and `isAppError` have no doc comment; `failFromError` and `httpStatusFor` do. | Inconsistent; these are the most reused helpers in the codebase. | One-line comments, e.g. `/** Wraps a value in a successful Result. */`. |
| STD-08 | Info | `.github/workflows/ci.yml:41-43`, `package.json:14` | Architecture §9.2 (RISK-014 CI minutes) | `quality` runs `npx prettier --check .` and then `npm run lint`, which also runs `prettier --check .`. `prisma generate` also runs inside `npm run build`. The story lists these steps, so this follows the spec. | Roughly 10-20 s of duplicated work per run. | Optional: drop the standalone Prettier step (README and AC-1 still name it), or split `lint` into `lint:eslint` and `lint:format`. |
| STD-09 | Info | `src/proxy.ts:14` | Coding Standards §1 (fail fast) | `headers["Content-Security-Policy"] ?? ""` would set an empty CSP request header if the key were ever removed from the builder. The e2e test would catch it. | Low. Left for `reviewer-quality`. | Optional: have the builder return `{ csp, headers }` so no fallback is needed. |
| STD-10 | Info | PR body (AC-4 evidence) | Coding Standards §9 (no secrets committed); Dev note | Remote branch `tmp/NUT-11-ac4-violations` holds a fake `github-pat`-shaped token. The Gitleaks job checks out only the PR ref, so it will not flag this, but the branch should not live on. | Noise for secret scanners and GitHub push protection. | Housekeeper deletes the branch (already requested by the developer). |
| STD-11 | Info | whole diff | Coding Standards §5, §4, §10 | Good practice worth keeping: actions pinned to SHAs with version comments, `permissions: contents: read`, `persist-credentials: false`, `--no-stash` reasoning documented, env errors name variables only and a test proves values are not echoed, `lib` header builder is pure and unit-tested, no enums, no `any`, named exports. | — | None. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01 (G5-OBS-1)
**Current** `.gitattributes`
```
*.sh   text eol=lf
*.ps1  text eol=crlf
.husky/* text eol=lf
```
**Suggested**
```
# Normalise every text file to LF in the working tree (Prettier expects LF). Specific rules below win.
* text=auto eol=lf
*.sh   text eol=lf
*.ps1  text eol=crlf
.husky/* text eol=lf
```
Why a repo-level fix: the same CRLF problem would hit the Husky hook, `package.json` and any future `.yml`/`.json`, and `lint-staged` only fixes files that are staged. Adding `.gitattributes` to `.prettierignore` (current line 20) is a no-op, since Prettier does not parse that file; it can be removed.

### STD-02 verdict on ESLint 9 vs 10
Accepted deviation. Standards §11 asks for specific rules and plugins, not a major version; architecture §11 lists the version as "latest" with the stated rationale "Coding standards §11". Satisfying the plugins outweighs the major number. Conditions: architect confirms in writing (update §11), and the follow-up issue to revisit when both plugins support ESLint 10 exists.

</details>

## Not yet reviewed (paused)
- Run `npm run lint`, `npx prettier --check .`, `npx tsc --noEmit` myself and re-confirm G5-OBS-1 (29 files, CRLF only) on this checkout.
- Commit history of all 8 commits (only the 5 newest were seen: all Conventional Commits with `[NUT-11]`); branch name is `feat/NUT-11-project-setup-ci`, which matches CLAUDE.md §7.3.
- `i18next/no-literal-string` option `jsx-attributes.exclude` (`eslint.config.mjs:145-147`): check whether it replaces the plugin's default excludes (`style`, `key`, `width`, `height`), which could cause false positives later. Overlaps with QA open question 4 and `reviewer-quality`.
- Check `package-lock.json` for unexpected registry URLs or licence issues (security reviewer owns depth).

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: PARTIAL (paused on request; draft written)
- Artefacts written/updated: `C:\Users\sanku\Documents\Nutrelia App\.claude\tmp\wt-c13\docs\06-reviews\NUT-11\standards.md`
- Jira / GitHub updates: none posted (paused; Jira hand-off comment still to do)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator — resume this review (remaining items above), then `developer` for STD-01
