# Review Report — NUT-262 (DEF-048) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master (c0fabac)...fix/NUT-262-js-yaml-audit` (PR #181) |
| Commit reviewed | `3bd84ebe989e1085d1c52028805026d698ef6e7a` |
| Date | 2026-12-31 |
| **Verdict** | APPROVE |

## Summary
The diff is three lines of `package-lock.json`: the `node_modules/js-yaml` entry moves from 4.3.2
to 4.3.3. `js-yaml` is a development dependency reached only through ESLint, so there is no change
to the app runtime or to the production dependency tree. CI time on the head is within the spread of
recent runs, and the install grows by about 7 KB in that one package. No performance findings.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 0 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff scope | `git diff --stat c0fabac 3bd84eb` | 1 file, `package-lock.json`, +3 -3: `version`, `resolved`, `integrity` of `node_modules/js-yaml`. |
| Production tree | `npm ls js-yaml --omit=dev --package-lock-only` | Empty: `js-yaml` is not a production dependency. |
| Full tree | `npm ls js-yaml --package-lock-only` | `eslint@9.39.5` > `@eslint/eslintrc@3.3.7` > `js-yaml@4.3.3`, one copy. |
| App imports | grep for `js-yaml` imports in `src`, `tests`, `e2e`, `scripts` and the config files | None. The tests import `yaml`, a different package. |
| Load during lint | `@eslint/eslintrc@3.3.7` `lib/config-array-factory.js:168,216` (installed copy in the main checkout); `git ls-files` for `.eslintrc*` | Both `require("js-yaml")` calls are inside loader functions for legacy config files. The repository has no `.eslintrc*` file and uses `eslint.config.mjs`, so I infer `js-yaml` is not executed by `npm run lint`. |
| Existing build output | search of `.next/server` and `.next/static` in the main checkout (build dated 2026-12-12, older than this head) | No file names `js-yaml`. Supporting evidence only. |
| Build on the head | CI run 53039101847, `quality` job | `npm run build` and "Check the build trace" succeeded. |
| Install footprint | `npm view js-yaml@4.3.2` and `@4.3.3` `dist.unpackedSize`, `dist.fileCount`, `dependencies` | 960,180 to 967,158 bytes (+6,978 B, +0.7%); 36 files in both; only dependency `argparse ^2.0.1` in both. |
| Advisory | `gh api advisories/GHSA-2xrw-5p2q-h55j` | High, CWE-400 and CWE-407; 4.x patched in 4.3.3. |
| CI time | `gh run view <id> --json jobs` on 11 runs | See the table below. |

### CI time (`quality` job, seconds)
| Run | Commit | Job | `npm ci` | lint | `npm test` | build |
|-----|--------|-----|----------|------|------------|-------|
| 53039101847 (PR #181) | `3bd84eb` | 332 | 24 | 56 | 185 | 21 |
| 53026915804 (`master` push) | `c0fabac` | 289 | 17 | 47 | 159 | 20 |
| 52161764299 (`master` push) | `9d2909d` | 302 | 19 | 51 | 171 | 20 |
| 51319540024 (`master` push) | `01f4dcf` | 325 | 24 | 54 | 183 | 21 |
| 51311835241 (`master` push) | `1d4b355` | 209 | 11 | 35 | 106 | 13 |
| 11 sampled runs, range | | 209 to 367 | 11 to 24 | 34 to 61 | 106 to 206 | 12 to 23 |

The head is 43 s slower than the latest `master` run and 30 s slower than the one before. Most of the
gap is in `npm test` (+14 to +26 s), and every step stays inside the sampled range. One run cannot
separate a small change from runner variance, but I attribute the gap to variance: the patched
package is a dev-only module that lint has no reason to execute (inference above). The `security`
job took 26 s on the head, against 25 to 33 s on the `master` runs where it passed.

## Findings
No findings.

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01, NFR-11 (latency), NFR-12 (capacity) | None: no production code or production dependency changes. | none |
| NFR-18 (ESLint and `tsc` on every PR) | None: lint and type-check ran and passed on the head. | none |
| Coding standards §7 budgets (initial JS, memory per instance) | None: `js-yaml` is not in the production tree. | none |
