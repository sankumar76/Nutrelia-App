# Review Report — NUT-98 (STORY-02.11) — Standards, round 2

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 2 (delta only) |
| Base…branch | `92bc4ab..f5cf36b` on `feat/NUT-98-preview-outbox-hardening` (PR #138, 5 commits, 23 files, `.env*` kept out of the diff) |
| Commit reviewed | `f5cf36b` |
| Date | 2026-12-21 |
| **Verdict** | **APPROVE WITH COMMENTS** (new in round 2: 0 Blocker, 0 Critical, 0 Major, 2 Minor, 4 Info; open from round 1: STD-04 Minor (deferred), 4 Info) |

## Summary
Round 1 is closed: STD-02, STD-05 and STD-09 are fixed, STD-03 is fixed in architecture v1.0.26, STD-01 is half fixed and the other half is a rebuttal I accept, and STD-04 is deferred to a tech-debt issue (#139). The new code (`dev-pages-config.ts`, the SEC-02 refusal in `env-schema.ts`, the bounded path walk in the gate) follows the standards: Zod stays out of the proxy bundle, no value reaches an error, functions are small and constants are named. Two Minor documentation gaps remain (README does not describe the SEC-02 rule; the architecture tree does not list `dev-pages-config.ts`), plus four Info points.

| Severity (new in round 2) | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 2 |
| Info | 4 |

## Checks Run
Read-only, in the story worktree (no file edited, no build, no e2e, no full lint).

| Check | Command | Result |
|-------|---------|--------|
| Lint | `npx eslint --max-warnings=0 <every .ts/.tsx file changed in 92bc4ab..f5cf36b>` | exit 0, no output |
| Format | `npx prettier --check <same files>` | "All matched files use Prettier code style!" |
| Type-check | not re-run (heavy); the developer's loop reports it | not independently verified |
| Diff scan (src, non-test) | `TODO`, `FIXME`, `console.log`, `eslint-disable`, `@ts-ignore`, `as`, `any` on added lines | none (the matches were comment text) |
| Layering | gate imports `dev-pages-config.ts` (no Zod); proxy imports `dev-pages-config.ts`; `src/lib` untouched | correct direction, no cycle (`dev-pages-config.ts` takes `AppEnv` as a type import only) |
| Logging | `git grep console\. -- src/server/services src/server/email` | one `console.error` left in the new code path (the sender refusal, STD-01) |
| Not reviewed | `.env.example` | round 1: read denied by the permission system, not worked around. Round 2: no `.env*` path is in the delta (path names counted only), so the round 1 status is unchanged (STD-10) |

## Previous Findings (round 1)
| ID | Prior severity | Status | Note |
|----|----------------|--------|------|
| STD-01 | Minor | **Fixed** (purge) / **Rebuttal accepted** (refusal) | `services/email.ts:4,29` now uses `logError("email_outbox_purge_failed")`. The refusal line at `create-email-sender.ts:24` stays `console.error("email: preview recipient refused")`. See "STD-01 view" below. |
| STD-02 | Minor | **Fixed** | `DEV_PAGES_KEY` now sits above the "Set by Vercel" comment (`env-schema.ts:93-98` then `99-107`). |
| STD-03 | Minor | **Fixed** (on the docs branch) | Architecture v1.0.26 (`71e277a`) lists `src/server/security/` in the §4 C15 row and the §10 tree. It reaches `master` with the docs PR. |
| STD-04 | Minor | **Deferred** to #139 (open, `tech-debt`) | Acceptable for a Minor if master records the deferral. The delta made it slightly worse: `env.test.ts` 402 to 493 lines, `tests/scripts/vercel-build.test.ts` 392 to 407 (a new crossing of 400), `email-outbox.test.ts` 607. Add `vercel-build.test.ts` to #139. |
| STD-05 | Minor | **Fixed** | `auth-service.ts:102-107` is re-wrapped. |
| STD-06 | Info | Not fixed (optional) | `MS_PER_DAY` still twice (`services/outbox.ts:13`, `repositories/email-outbox.ts:34`). |
| STD-07 | Info | n/a | No merge commit in the delta. Squash merge removes `de4926e`. |
| STD-08 | Info | **Not fixed** | The gate file header (`dev-pages-gate.ts:4-6`) still does not say why there is no `import "server-only"`. Architecture v1.0.26 §10 (line 2537 on the docs branch) now states "its header says so", so the code and the document disagree. One sentence closes it. |
| STD-09 | Info | **Fixed** | Architecture §5.3 point 5 closes D-025 (2) exception (d) and withdraws the proposed standards text. The decision-log entry is master's (open there). |
| STD-10 | Info | Open | `.env.example` still unreviewed by me. |

### STD-01 view (the requested opinion; master rules)
The split is acceptable. Reasons: (1) Coding Standards §3 says to follow the architecture, and architecture §8 "Preview outbox" (line 1832 on the docs branch) fixes the refusal as "one fixed line, `email: preview recipient refused`"; the standards §4 rule on structured logs is the general rule, the architecture line is the specific one. (2) The line is fixed text with no address, domain or subject, so the PII rule of §4 holds. (3) The four older lines of the same module (`outbox-adapter.ts:14,33`, `resend-adapter.ts:166,169`) are plain `console.error` too, so moving one line alone would make the module less uniform, not more. Condition I suggest master attach: the architect rewrites that sentence as a structured event (`logError("email_preview_recipient_refused")`) in the same follow-up that moves the four older lines, and the three tests that assert the literal text (`create-email-sender.test.ts:177`, `email-outbox.test.ts:248`, `qa-nut-98-sender.test.ts:135`) change with it. No change needed in this PR.

## Findings (new in round 2)
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-12 | Minor | `README.md` (section "Developer pages key", about lines 84-91; not in the delta) | Coding Standards §8 (README/config docs updated when behaviour or configuration changed); NUT-98 SEC-02, SEC-01 | Round 2 changes two operator-visible rules and the README states neither: (1) a Vercel deployment (`VERCEL` set, `VERCEL_ENV` not `development`) counts as hosted whatever `APP_ENV` says, and the boot and build refuse `APP_ENV=local` or `ci` there (`env-schema.ts:112-116`, error names `APP_ENV` only); (2) a `DEV_PAGES_KEY` shorter than 43 characters counts as unset at request time (`dev-pages-gate.ts:106-112`). The README section still says the pages stay open on `local` and `ci` when the key is unset. | An operator who sets `APP_ENV=local` on a Vercel project gets a boot failure with no README explanation; a reader cannot tell when the gate is off. | Add two sentences to the README `DEV_PAGES_KEY` section: "On a Vercel deployment `APP_ENV` must be `preview`; the app refuses `local` and `ci` there. A key shorter than 43 characters is treated as unset, which on a hosted environment means every `/dev/*` request gets 401." |
| STD-13 | Minor | `docs/04-architecture/architecture.md` §10 tree, `config/` entry (`env-schema.ts pure, env.ts server-only`, about line 2353 on master); §8 "Hosted signal" (line 1887 on the docs branch) | Coding Standards §3 (follow the source tree in the architecture); §8 | New file `src/server/config/dev-pages-config.ts` (`isHostedEnv`, `isVercelDeployment`, `devPagesGateConfig`, `MIN_DEV_PAGES_KEY_LENGTH`) is not listed in the tree; `grep dev-pages-config` in architecture v1.0.26 finds nothing. `env-schema.ts` re-exports it, so callers cannot tell where the code lives. | The tree and the code disagree again, the same class as STD-03. | Issue for **solution-architect**: add `dev-pages-config.ts (NUT-98 PRF-03: the hosted signal and the gate config, no Zod, so the proxy bundle stays small; re-exported by env-schema.ts)` to the §10 `config/` entry. No code change. |
| STD-14 | Info | `src/server/security/dev-pages-gate.ts:2` | Coding Standards §3 (consistent imports); project convention | `import { MIN_DEV_PAGES_KEY_LENGTH } from "../config/dev-pages-config";` is a relative parent import. Every other import in `src/server` that Next.js loads uses the `@/` alias (`proxy.ts`, `auth.ts`, `db.ts`, `email-policy.ts`). The relative `.ts` form exists only in files that plain Node loads (`env-schema.ts`, `dev-pages-config.ts`), and the gate is not one of them. | A reader may think the gate must be loadable by plain Node. | `import { MIN_DEV_PAGES_KEY_LENGTH } from "@/server/config/dev-pages-config";` |
| STD-15 | Info | `tests/config/c44-raw-sql-guard.test.ts:53-55` | Coding Standards §8 (comments explain *why*) | Fixture strings are split (`"db.$query" + "RawUnsafe('select 1')"`, `"const q = Prisma." + "raw('x')"`) so the file does not trip the raw-SQL scan, with no comment saying so. Splitting a literal to get past a scan looks like evasion to the next reader. | Intent is unclear; someone may "tidy" the concatenation and break the scan, or copy the trick. | Add one line above `it.each`: "Split on purpose: the scan that this test exercises also reads this file, and the words must not appear whole." |
| STD-16 | Info | commit `708f761` | Coding Standards §9 (Conventional Commits, one logical change per commit) | The subject is 129 characters and the commit carries about eight unrelated review fixes (gate path walk PRF-01, config split PRF-03, short-key SEC-01, env reporting QLT-01, test precision QLT-02..06, comment fixes STD-02, STD-05, purge logging STD-01). Type, scope and `[NUT-98]` are correct; the other four new commits are fine (`feat(config)`, `test(qa)`, `fix(test)`). | Harder to bisect or revert one fix; none after the squash merge, which is the policy here. | Keep the squash title short and correct; next time one commit per review ID or per concern, subject ≤ 72 characters. |
| STD-17 | Info | `dev-pages-config.ts:34` (117 chars), `env-schema.ts:13` (106), `:199` (108), `dev-pages-gate.ts:17` (109), `:28` (109), `:72` (107) | Coding Standards §11 (Prettier `printWidth` 100) | About 35 comment or doc lines in the three files run 101 to 117 characters. Prettier does not wrap comments, so the check passes, and 101-105 matches the existing style of the project; the longest lines are the ones to fix. | Cosmetic. | Re-wrap the six lines above at 100 columns when next touched. |

<details><summary>Notes on the new code (no finding)</summary>

- `dev-pages-config.ts`: pure, named exports only, doc comments give reasons, `normalise` is a documented local copy of `scripts/vercel-build.ts` (two copies, below the rule of three; `src/` must not import from `scripts/`). Fails closed on an unset or unknown `VERCEL_ENV`.
- `env-schema.ts`: the SEC-02 issue carries only the variable name (`path: ["APP_ENV"]`) and a fixed note, never a value (§4, §5). `previewSchema` is separate so a missing key is reported with other missing variables (QLT-01). `failedRule` replaces `isKeySeparationClash` without changing behaviour.
- `dev-pages-gate.ts`: `firstName` is about 17 lines with cyclomatic complexity near 8 (limits 40 and 10); `SLASH`, `BACKSLASH` and `SEPARATORS` are named constants; the single `try/catch` in `decodeSegment` returns the raw segment and does not swallow an unexpected error type (`decodeURIComponent` throws `URIError` only).
- Tests added by QA (`tests/acceptance/nut-98/**`, `qa-nut-98-*.test.ts`, `e2e/nut-98-qa-*.spec.ts`): names carry the AC id, fixtures are labelled constants, no real address or key. The one new raw statement (`qa-nut-98-register-preview.test.ts`) is a parameter-free `$queryRaw` tagged template on the catalogue (clause (c) of §10 SQL), and the `*Unsafe` call was removed in `f5cf36b`. New test files stay under 400 lines (largest 360).
</details>

## Issues for other roles
- **master:** rule on STD-01 (accept the split with the condition above) and on the STD-04 deferral (#139; add `vercel-build.test.ts`); record the D-025 (2) exception (d) closure in the decision log (STD-09).
- **solution-architect:** STD-13 (add `dev-pages-config.ts` to the §10 tree); STD-01 follow-up wording.
- **developer (this PR, cheap):** STD-12 (two README sentences), STD-08 (one header sentence), STD-14 (alias import). STD-15, STD-17 optional.
- **orchestrator / Santhosh:** STD-10 (`.env.example` confirmation by someone with read access).

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-98/standards-r2.md`
- Verdict: APPROVE WITH COMMENTS. New in round 2: Blocker 0, Critical 0, Major 0, Minor 2, Info 4. Still open from round 1: STD-04 (Minor, deferred to #139), STD-06, STD-08, STD-10 (Info), STD-01 residual (accepted).
