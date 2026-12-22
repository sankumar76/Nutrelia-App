# Review Report — NUT-114 — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `master...feat/NUT-114-e2e-sharding` (PR #98) |
| Commit reviewed | `30c84034c5bbaaac798322b814b393174de40e1e` |
| Date | 2026-12-15 |
| **Verdict** | **REQUEST CHANGES** (one Major: a stale README) |

## Summary
The change is small, correct in shape and well controlled: the shard value reaches the shell through job env (no inline `${{ }}` in `run:`), the SHA-pinned actions and every AC-4 item are untouched, and the five CI-shape tests are tightened (exact command string, shard coverage 1..n per browser, runtime-validated matrix entries, a vacuous `-1` assertion fixed). One documentation defect blocks: `README.md` still describes the old job topology (PR "runs one job", push "one job per browser"), which is now factually wrong. The rest is Minor/Info.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 1 |
| Minor | 3 |
| Info | 3 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Format (changed files) | `npx prettier --check` on the 6 changed files | pass ("All matched files use Prettier code style") |
| Lint (changed files only) | `npx eslint` on the 5 changed `.ts` files | pass, exit 0, no output |
| Type-check | not re-run by me (full-repo, serialized); G5 reports `tsc --noEmit` exit 0 at 30c8403 | accepted from G5 |
| Unit tests | not re-run; G5 reports 141 files / 3,156 passed | accepted from G5 |
| Secrets / new dependencies | diff read: no secrets, no `package.json` or lockfile change, action pins unchanged | pass |
| Stale-reference search | `git grep` for `playwright-report-`, `e2e (chromium)`, `one job per browser`, `test:e2e` | 3 stale statements found (STD-01, STD-02, STD-04) |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Major | `README.md:202-203` | Review checklist 8 (docs updated when behaviour changes); user CLAUDE.md section 3 "Update relevant documentation" | The CI section still says "A pull request runs one job (Chromium); a push to `master` runs one job per browser (Chromium, Firefox, WebKit) in parallel, so the wall time does not grow with the browsers." After this change a PR runs two Chromium shard jobs and a push runs nine jobs (2 / 3 / 4 shards). | The README is the operator's description of CI; it is now wrong about the job count and the reason the wall time stays flat. A reader checking a run against it will think jobs are missing or extra. | Reword: "A pull request runs two jobs (Chromium, shards 1/2 and 2/2); a push to `master` runs nine (Chromium 2 shards, WebKit 3, Firefox 4), in parallel, so the wall time stays inside the CI time budget (architecture section 9.2) as tests are added." No code change, README only (not forbidden by AC-4). |
| STD-02 | Minor | `tests/e2e-harness/ci-browsers.test.ts:4-5` | Standards section 8 (comments explain why, and stay true) | The file header still reads "a push to master runs one e2e job per browser ... so the wall time stays that of one browser". The `describe` below it was updated to "one browser shard per job (PRF-01, PRF-02)", so the header now contradicts the code it introduces. | A misleading comment on the very test that guards the matrix. | "NUT-16 PRF-01 / NUT-114 PRF-02: a push to master runs one e2e job per browser shard (Chromium 2, WebKit 3, Firefox 4), in parallel, so every job stays inside the section 9.2 time budget; a pull request runs Chromium only (2 shards)." |
| STD-03 | Minor | `tests/acceptance/nut-16/ci-wiring.test.ts:51` (also `:47-49`) | Standards section 10 TypeScript: "no `as` casts except on validated data"; section 1 DRY | `JSON.parse(list) as Array<{ browser: string }>` casts unvalidated parsed JSON. The sibling file `ci-browsers.test.ts` in the same PR deliberately avoids this with `asEntry` ("no test casts unvalidated data"). The `fromJSON\('(\[.*?\])'\)` extraction regex is also written twice (`ci-browsers.test.ts:27`, `ci-wiring.test.ts:47`). ESLint does not flag it, so tooling will not catch it. | Two styles for the same job in one PR, and one of them breaks a stated rule. A third copy would pass the rule of three. | Move `asEntry` and `matrixLists()` into `tests/support/` (for example `tests/support/ci-matrix.ts`), export them, and use them in both tests; the `as` cast and the second regex go away. Keep every assertion (do not weaken). |
| STD-04 | Minor | commit `30c8403` (message) | Standards section 9 (Conventional Commits with story ID; one logical change) | Subject uses type `wip`, which is not a Conventional Commits type, and the body says "full lint, tsc and unit run not yet completed (paused for low memory)", which G5 has since superseded. PR is squash-merged and this is the only commit, so GitHub may take this subject and body as the commit on `master`. | `master` history would carry a `wip(...)` commit with a stale "not completed" note. | At squash-merge, set the subject explicitly, for example `ci(e2e): shard the e2e job per browser (PRF-02) [NUT-114]`, and clear or replace the body (keep the attribution line). No history rewrite needed. Note: recent `master` squash commits use the PR title form (`NUT-14: ... (#32)`); either is acceptable, but the `wip` text must not survive. |
| STD-05 | Info | `.github/workflows/ci.yml:99` | Standards section 1 (readability) | The `include` expression is a single line of about 560 characters, and the Chromium two-shard list appears in both the push and the PR list, so raising Chromium's shard count (the "one-line matrix change" the standing authority promises) is two edits. The shape is the one the story prescribes (`include` + `fromJSON` + `github.event_name`), and a YAML scalar cannot be wrapped by Prettier. | Readability only; the shard-count tests (`gives every browser exactly the shards 1..n`) catch a one-sided edit. | Optional: a folded block scalar (`include: >-` ... `${{ ... }}`) would give one entry per line; verify on a PR run before adopting, and adjust the `$`-anchored regex in `ci-wiring.test.ts:56`. Fine to leave as is. Add a one-line comment that the Chromium entries must be changed in both lists. |
| STD-06 | Info | `playwright.config.ts:7` | Standards section 8 (comments stay true); AC-4 | Comment says "CI runs one job per browser and names it here". Now one job per browser shard. | Cosmetic. AC-4 requires `playwright.config.ts` untouched, so it must not be fixed in this PR. | Track as a follow-up (fold into the next story that touches the config), or the delivery lead may waive AC-4 for a comment-only edit. Do not change in this PR without that ruling. |
| STD-07 | Info | `.github/workflows/ci.yml:84`, `:171` | Standards section 9; cross-ref reviewer-quality | Praise and a note. Good practice: `--shard="$E2E_SHARD"` via env (no expression injection into `run:`), report name keyed on `matrix.shard` because `1/4` holds a `/`, SHA-pinned actions unchanged, `if: failure()` kept (SEC-09), comments say why and point to section 9.2. Note: the job name changed from `e2e (chromium)` to `e2e (chromium 1/2)`. `master` is not branch-protected today (API 404), so no required-check name breaks; when the PRF-08 `ci-gate` lands it must use `needs: e2e`, as the story already says. | None now. | No change. Historical mentions of `e2e (chromium)` live only in `docs/00-governance/gate-log.md` and are correct for their date. |

<details><summary>Detailed notes & code suggestions</summary>

### STD-01
**Current** (`README.md:202-203`)
```
the service container, then Playwright against `next start`. A pull request runs one job (Chromium); a push to `master`
runs one job per browser (Chromium, Firefox, WebKit) in parallel, so the wall time does not grow with the browsers.
```
**Suggested**
```
the service container, then Playwright against `next start`, split into shards per browser. A pull request runs two jobs
(Chromium, shards 1/2 and 2/2); a push to `master` runs nine in parallel (Chromium 2 shards, WebKit 3, Firefox 4), so every
job stays inside the CI time budget (architecture section 9.2) as tests are added.
```

### STD-03
**Current** (`ci-wiring.test.ts:47-51`)
```ts
const [push = "[]", pullRequest = "[]"] = [...matrix.matchAll(/fromJSON\('(\[.*?\])'\)/gu)].map((m) => m[1] ?? "[]");
const browsers = (list: string): string[] => [
  ...new Set((JSON.parse(list) as Array<{ browser: string }>).map((entry) => entry.browser)),
];
```
**Suggested**: import the validated helper instead.
```ts
import { matrixLists } from "../../support/ci-matrix"; // asEntry + matrixLists moved from ci-browsers.test.ts
const [push = [], pullRequest = []] = matrixLists(matrix);
const browsers = (list: MatrixEntry[]) => [...new Set(list.map((entry) => entry.browser))];
```
</details>

## Previous Findings (re-review only)
Not applicable (round 1).

## Hand-off
- Status: COMPLETE
- Verdict: **REQUEST CHANGES**
- Findings by severity: Blocker 0 · Critical 0 · Major 1 (STD-01) · Minor 3 (STD-02, STD-03, STD-04) · Info 3 (STD-05, STD-06, STD-07)
- Fix list for the developer (one pass): STD-01 (README, required), STD-02, STD-03 (cheap, recommended), STD-04 at squash-merge time (orchestrator).
- Artefacts: `docs/06-reviews/NUT-114/standards.md` (wt-status worktree)
- Tooling gaps: none (full-repo ESLint, tsc and unit tests deliberately not re-run; accepted from G5)
- Cross-references: job-name change and `needs: e2e` (STD-07) to reviewer-quality; no security or performance issues seen in my lane.
- Recommended next agent: orchestrator, to consolidate with the other three reviews and send the fix list to the developer.
