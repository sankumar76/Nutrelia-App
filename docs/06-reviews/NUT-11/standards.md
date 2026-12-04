# Review Report — NUT-11 (STORY-01.01) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 (final; resumed from the paused draft) |
| Base…branch | `master...feat/NUT-11-project-setup-ci` (PR #9) |
| Commit reviewed | `74bd5f59ada08b998993bc726780bc5daccb0dc9` (fdeece5 only adds WIP docs) |
| Date | 2026-12-03 |
| **Verdict** | **REQUEST CHANGES** (one Major: STD-01) |

## Summary
The scaffold follows the architecture source tree, layering, naming (kebab-case files, named exports, no enums, no `any`) and security hygiene well: actions pinned to SHAs, least-privilege workflow permissions, names-only `.env.example`, env errors that never echo values, a pure `lib` header builder with tests. One Major: the repo does not force LF line endings, so `npm run lint` fails on a Windows checkout, the team's own platform (G5-OBS-1, STD-01). I reproduced it on this checkout. The ESLint 9 deviation is justified (Info, STD-02). One new Minor from the resumed review (STD-12: i18n rule options replace the plugin's default attribute excludes). The rest are Minor/Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 6 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| ESLint | `npx eslint .` (first half of `npm run lint`) | **Pass**, 0 errors, 0 warnings |
| Prettier | `npx prettier --check .` (second half of `npm run lint`) | **Fail on this Windows checkout**: "Code style issues found in 29 files". With `--end-of-line auto` the same command passes ("All matched files use Prettier code style!"). So line endings are the only cause. `git ls-files --eol` shows `i/lf w/crlf attr/` (empty attribute) for e.g. `package.json` and `src/proxy.ts`; `core.autocrlf=true`. Confirms G5-OBS-1 and STD-01 |
| Type check | `npx tsc --noEmit` | **Pass** (exit 0). `tsconfig.json` sets `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` as required by §10 |
| Tests / build / e2e | `npm test`, `npm run build`, `npm run test:e2e` | **Not run by this reviewer** (QA runs build and e2e in parallel). Relying on G5 (orchestrator, 74bd5f5: vitest 31 passed, `src/lib` 100 % lines, build OK, Playwright 7/7) and CI run 47157209776 (green on Linux) |
| Secrets / hard-coded URLs | manual read of the full diff | None found. `.env.example` has names only; tests use obviously fake values |
| Dependency approval | `package.json` vs architecture §11 | All majors match §11 except ESLint 9 (STD-02). No package outside §11 |
| Lockfile | `package-lock.json` (664 resolved entries) | Every `resolved` URL is `registry.npmjs.org`. Licences are permissive (MIT, Apache-2.0, ISC, BSD, MPL-2.0, BlueOak, CC0/CC-BY-4.0, Unlicense, Python-2.0 and EPL-2.0 once each). LGPL-3.0-or-later appears only on optional prebuilt `@img/sharp-libvips-*` binaries (Next.js image optimisation, used unmodified) and `lightningcss` is MPL-2.0 (build-time). Acceptable for a SaaS web app; no action. Depth belongs to `reviewer-security` |
| Generated / unwanted files | `git ls-files` | `coverage/`, `test-results/`, `tsconfig.tsbuildinfo`, `next-env.d.ts` and `.env` are not tracked (gitignored). No generated artefacts committed |
| Dead code / debug | grep for `TODO`, `FIXME`, `console.`, `debugger` in `src`, `e2e`, `tests` | None |
| Size | `wc -l` | Largest changed source file `eslint.config.mjs` 164 lines, `env.ts` 57; all within §1 limits (≤ 400 lines) |
| Version control | `git log master..74bd5f5` | 8 commits, all Conventional Commits with `[NUT-11]`, one author, one logical change each. Branch `feat/NUT-11-project-setup-ci` matches §9 and CLAUDE.md §7.3. `ci:` and `chore(hooks):` types are valid. No unrelated changes |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | **Major** | `.gitattributes:1-8` (with `.prettierrc:1-7`, `package.json:14`) | Coding Standards §11 (tooling must pass; `prettier --check .`), §9 (no unrelated churn); AC-1 "fresh clone"; CLAUDE.md §1 lint command; G5-OBS-1 | `.gitattributes` forces LF only for `*.sh` and `.husky/*` (and CRLF for `*.ps1`). All other text files follow `core.autocrlf`. `.prettierrc` sets no `endOfLine`, so Prettier 3 expects LF. On Windows with `core.autocrlf=true`, a fresh checkout has CRLF and `prettier --check .` (inside `npm run lint`) fails on 29 files for line endings only (reproduced in this review, see Checks Run). | CI on Linux hides it, but the delivery lead and agents work on Windows 11. `npm run lint` and G5 cannot pass on a fresh clone there, so AC-1 holds only on Linux. Every Windows contributor sees a red loop or runs `prettier --write` and creates noisy local diffs. | Add a generic rule **before** the specific ones: `* text=auto eol=lf`. Keep the `*.ps1 text eol=crlf` line (it comes later, so it wins). Index content is already LF (CI passes), so no repo renormalisation is needed; working trees need a re-checkout (`git rm --cached -r . && git reset --hard`, or a fresh clone). Do not "fix" it with `endOfLine: "auto"` in `.prettierrc`: that hides the inconsistency instead of removing it. Rating note: Major, not Critical, because CI is green and the fix is one line. Unchanged after the full review. |
| STD-02 | Info | `package.json:37`, `eslint.config.mjs` | Architecture §11 (ESLint 10); Coding Standards §11 (ESLint + `jsx-a11y` + `import/order`); §5 (architect approval) | ESLint 9.39.5 instead of 10 (Dev deviation 1). Reason is concrete: `eslint-plugin-import` 2.32 crashes in `import/order` on ESLint 10, and `jsx-a11y` 6.10 peers `^9`. Standards §11 names no ESLint major but requires both plugins. | None today; the lint gate works and the choice is recorded. Architecture §11 now disagrees with the repo until the architect confirms. | **Accepted.** Do not block. Action for `solution-architect`: update the §11 row to "ESLint 9.x until `eslint-plugin-import` and `jsx-a11y` support 10" and raise the `follow-up` issue the developer only "suggested" (also for the `effect` override and `style-src-attr`). |
| STD-03 | Minor | `README.md:16`, `.env.example:2`, `src/instrumentation.ts:1-4` | Coding Standards §8 (docs match behaviour) | Both say the server "refuses to start". The Dev Record (deviation 5) says the process stays up, logs the error, and every request returns HTTP 500. | A reader expects a crash and a failing health check; behaviour differs. Note: if `reviewer-quality`'s QLT-01 is accepted and the code changes to exit on failure, the docs become correct and this finding closes; otherwise reword. | Reword: "On a missing or malformed variable the server logs the variable names (never values) and every request returns HTTP 500." Re-check after the QLT-01 decision. |
| STD-04 | Minor | `eslint.config.mjs:161` | Coding Standards §10 (named exports only except Next.js files) | The "config files need default exports" override also lists `src/proxy.ts`, but `proxy.ts:8` uses a named export (`export function proxy`) and `proxy.ts:26` a named `config`. The exemption is unused and silently disables the named-export rule for that file. | A future default export in `proxy.ts` would pass lint. | `files: ["*.config.{ts,mjs}"]` only. If Next.js needs a default export later, add it back then. |
| STD-05 | Minor | `.github/workflows/ci.yml:103` | Coding Standards §5 / §11 (supply chain, reproducible tooling) | `python3 -m pip install --user semgrep` is unpinned, so each run takes whatever is latest. Every other action is pinned to a SHA. | A new Semgrep release can break or change the gate with no repo change; weak provenance. Cross-ref `reviewer-security`. | Pin the version (`semgrep==<x.y.z>`) and let Dependabot (`pip` ecosystem) or a manual bump update it. |
| STD-06 | Minor | `.github/dependabot.yml:8,14` | Coding Standards §11 (Dependabot) | Labels `dependencies` and `ai-delivery` are applied. Verified with `gh label list`: `ai-delivery` exists, **`dependencies` does not exist** on `sankumar76/Nutrelia-App` (and is not created by `scripts/setup-github-labels*`). Dependabot skips missing labels and logs a warning. | Dependabot PRs arrive without the `dependencies` label. | Create the label (add it to `scripts/setup-github-labels`, or `gh label create dependencies`), or drop it from the file. |
| STD-07 | Minor | `src/lib/result.ts:13,17`, `src/lib/errors.ts:52` | Coding Standards §8 (public functions have doc comments) | `ok`, `fail` and `isAppError` have no doc comment; `failFromError` and `httpStatusFor` do. | Inconsistent; these are the most reused helpers in the codebase. | One-line comments, e.g. `/** Wraps a value in a successful Result. */`. |
| STD-12 | Minor | `eslint.config.mjs:144-148` | Coding Standards §10 (all user-facing strings in one resource file, NFR-10); §11 (lint must be reliable) | The `i18next/no-literal-string` option `"jsx-attributes": { exclude: [...] }` **replaces** the plugin's defaults rather than extending them: `eslint-plugin-i18next` merges options with a shallow spread (`{...defaults, ...context.options[0]}`, `lib/rules/no-literal-string.js:94-97`). The plugin default excludes `className, styleName, style, type, key, id, width, height`; the repo list keeps `className, id, type` and adds `lang, href, name, role, data-testid`, so **`style`, `key`, `width`, `height`, `styleName` are no longer excluded**. In `jsx-only` mode, a literal such as `key="a"`, `width="100"` or a string inside `style={{ ... }}` will be reported as a hard-coded user string. (Static reading of the plugin source; my attempt to confirm with a probe file was cut short, so treat the exact set of false positives as unverified.) | No impact today (the three `src/app` files have no such attributes, lint is green). From the first component story (NUT-14/15) developers will meet false positives and either add inline disables or loosen the rule. | Repeat the defaults in the list: `exclude: ["className", "styleName", "style", "type", "key", "id", "width", "height", "lang", "href", "name", "role", "data-testid"]`, and add a one-line comment saying why the defaults are repeated. |
| STD-08 | Info | `.github/workflows/ci.yml:41-43`, `package.json:14` | Architecture §9.2 (RISK-014 CI minutes) | `quality` runs `npx prettier --check .` and then `npm run lint`, which also runs `prettier --check .`. `prisma generate` also runs inside `npm run build`. The story lists these steps, so this follows the spec. | Roughly 10-20 s of duplicated work per run. | Optional: drop the standalone Prettier step (README and AC-1 still name it), or split `lint` into `lint:eslint` and `lint:format`. |
| STD-09 | Info | `src/proxy.ts:14` | Coding Standards §1 (fail fast) | `headers["Content-Security-Policy"] ?? ""` would set an empty CSP request header if the key were ever removed from the builder. The e2e test would catch it. | Low. Left for `reviewer-quality`. | Optional: have the builder return `{ csp, headers }` so no fallback is needed. |
| STD-10 | Info | PR body (AC-4 evidence) | Coding Standards §9 (no secrets committed); Dev note | Remote branch `tmp/NUT-11-ac4-violations` still exists (confirmed with `git ls-remote`). It holds a fake `github-pat`-shaped token. The Gitleaks job checks out only the PR ref, so it will not flag it, but the branch should not live on. `refs/pull/10/head` also keeps it (SEC-08). | Noise for secret scanners and GitHub push protection. | Housekeeper deletes the branch (already requested by the developer and listed in project-state housekeeping). |
| STD-11 | Info | whole diff | Coding Standards §5, §4, §10 | Good practice worth keeping: actions pinned to SHAs with version comments, `permissions: contents: read`, `persist-credentials: false`, `--no-stash` reasoning documented, env errors name variables only and a test proves values are not echoed, `lib` header builder is pure and unit-tested, no enums, no `any`, named exports, Conventional Commits with story ID on every commit, no generated files tracked. | — | None. |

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

Verification after the fix (for the re-review): on a fresh checkout or after `git rm --cached -r . && git reset --hard`, `git ls-files --eol` shows `w/lf attr/text eol=lf` and `npx prettier --check .` passes without `--end-of-line auto`.

### STD-02 verdict on ESLint 9 vs 10
Accepted deviation. Standards §11 asks for specific rules and plugins, not a major version; architecture §11 lists the version as "latest" with the stated rationale "Coding standards §11". Satisfying the plugins outweighs the major number. Conditions: architect confirms in writing (update §11), and the follow-up issue to revisit when both plugins support ESLint 10 exists.

### STD-12 suggested config
```js
"i18next/no-literal-string": [
  "error",
  {
    mode: "jsx-only",
    // "jsx-attributes.exclude" replaces the plugin defaults, so they are repeated here.
    "jsx-attributes": {
      exclude: [
        "className", "styleName", "style", "type", "key", "id", "width", "height",
        "lang", "href", "name", "role", "data-testid",
      ],
    },
  },
],
```

</details>

## Closed items from the paused draft
- Run lint, Prettier and tsc: done (see Checks Run). ESLint 0, tsc 0, Prettier fails only through CRLF on this Windows checkout (STD-01 confirmed, 29 files).
- Commit history of all 8 commits: done; compliant (§9).
- `i18next/no-literal-string` `jsx-attributes.exclude`: done; raised as STD-12 (Minor). Overlaps with QA open question 4.
- `package-lock.json` registry URLs and licences: done; clean (see Checks Run).

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `C:\Users\sanku\Documents\Nutrelia App\docs\06-reviews\NUT-11\standards.md`
- Jira / GitHub updates: Jira hand-off comment on NUT-11 (see below); nothing posted on GitHub (`PR_REVIEW_STYLE = summary`)
- Open questions: none
- Risks raised: none new
- Recommended next agent: orchestrator — consolidate with the other three reviews; `developer` fixes STD-01 (Major) plus the cheap Minors (STD-03..07, STD-12) in the one fix pass; `solution-architect` actions STD-02; `housekeeper` STD-10. Re-review by `reviewer-standards` after the fix.
