# Review Report — NUT-264 (DEF-050) — Standards

| Field | Value |
|-------|-------|
| Reviewer | reviewer-standards |
| Review round | 1 |
| Base…branch | `origin/master...origin/fix/NUT-264-preview-link-origin` (PR #184, base `66d211c`) |
| Commit reviewed | 6e7a3458b08b0b095e6d37c80ef0f9523db6ee1c |
| Date | 2027-01-01 |
| **Verdict** | APPROVE WITH COMMENTS |

## Summary
The change is small, sits in the right files and follows the ADR-002 amendment of 2027-01-01 and architecture §8. The
host order is an exhaustive `Readonly<Record<AppEnv, …>>` map, the comments give the reason for it, and the test names
trace one to one to rows U1 to U6 and I1 to I4. Commit, branch, PR title and Dev Record are in order, and I found no
secrets or real data. The one Minor finding is an order dependence between the new integration tests; it does not block.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 1 |
| Info | 4 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Lint, format-check, type-check | Not run here (brief: no npm, tests or builds) | Relied on G5 evidence in the PR body (`npm run lint` and `npx tsc --noEmit` exit 0) and on PR CI on the same head: `quality`, `security`, e2e Chromium 1/2 and 2/2 all succeeded |
| Whitespace | `git diff --check origin/master...origin/fix/NUT-264-preview-link-origin` | Clean |
| Dead code and debug | Grep of added lines for `console.`, `debugger`, `TODO`, `FIXME`, `.only`, `.skip`, `eslint-disable`, `@ts-`, `any`, `!.` | No hits |
| Size (§1) | Line counts of changed files | `origins.ts` 66, `origins.test.ts` 176, `preview-link-origin.test.ts` 150; no function over 40 lines added. `ac2-ac3-ac4-rules.test.ts` was already 404 lines on `master` (now 405): pre-existing, not raised |
| Secrets and test data (§5, §6) | Read every added line | Placeholder `*.example.test` hosts, `@example.test` addresses, TEST-NET-3 IPs and the imported test `PASSWORD` constant only |
| Commit hygiene (§9) | `git log origin/master..origin/fix/NUT-264-preview-link-origin` | One commit, `fix(auth): preview links use the branch origin, not production [NUT-264]`; one logical change; 6 files, none generated or unrelated; branch `fix/NUT-264-preview-link-origin` |
| Dev Record | PR #184 body and comment, Jira NUT-264 | Red run, files, test rows, the four deliberately changed tests, quality loop, defect, limitations and checklist are present. Changed-code coverage followed in the PR comment (18/18 lines, 10/10 branches, as reported by the developer) |
| Test naming and rows | Compared with architecture §8 item 3 | U1 to U6 and I1 to I4 all present, names carry the row ID, inputs match the rows; the four changed tests are exactly those of §8 item 2 |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| STD-01 | Minor | `tests/integration/preview-link-origin.test.ts:105-131` | Coding Standards §6 (tests are deterministic and isolated) | I1, I2 and I3 share one account and one outbox. I1 expects exactly one mail (line 106), so it passes only if it runs before I2, which adds a second. I3 also changes that account (verified) while I2 needs it unverified. | Deterministic today (no shuffle in `vitest.config.ts`), but reordering or shuffling the tests would fail them with no product defect. | Optional. Move the "exactly one mail" assertion next to the sign-up in `beforeAll` (I1 then only checks the link on `mails[0]`), and give I2 or I3 its own sign-up. The architecture rows read "I1, then …", so sharing the sign-up is a defensible choice; cross-ref reviewer-quality. |
| STD-02 | Info | `src/server/auth/origins.ts:50-51` | §8 (comments accurate) | "With none set on a preview the list is empty": after this change the list is also empty when only the Production variable is set. | A reader may think any of the three variables fills the list. | If the file is touched again: "With no usable branch or deployment host on a preview the list is empty". |
| STD-03 | Info | `src/server/auth/origins.test.ts:125,136,144,155,163,173`; `tests/integration/preview-link-origin.test.ts:76` | §1 (no magic strings) | `"prod-p1"` is repeated apart from the placeholder host it must match. | If the placeholder host were renamed and this literal were not, the negative assertions would pass without testing anything. | One named constant per file from which the fake Production host is also built, for example `const PROD_MARKER = "prod-p1"`. The literal follows the architecture §8 wording, so no change is required. |
| STD-04 | Info | `src/server/auth/origins.ts:11`; `src/server/auth/origins.test.ts:10-11`; `tests/integration/preview-link-origin.test.ts:13-15,32-33` | §8 (ADR for significant decisions; traceability) | The comments cite the ADR-002 amendment of 2027-01-01 and architecture §8 and §13 (v1.0.47). These are on `docs/NUT-1-status-sprint-02`, not yet on `master`. | Until that docs branch merges, the references on `master` point at text that is not there. | No code change. Orchestrator: make sure the docs branch reaches `master`. |
| STD-05 | Info | `src/server/auth/origins.ts:33-38,61-62`; `tests/integration/preview-link-origin.test.ts:35-53` | §2, §8, §10 | Good practice: the exhaustive map makes a new `APP_ENV` a compile error, the comments say why the Production alias is excluded, and one distinct placeholder per `VERCEL_*` variable makes the chosen host visible in the output. | None. | None. |

### Agreement with the security review
I agree with **SEC-01** (`src/server/config/env-schema.ts:100-101`, Minor): it is a §8 accuracy problem that this change
created, in a file outside the diff. It is not counted again here. It is a comment-only edit, so I suggest taking it in
this PR if there is a fix pass, and otherwise in NUT-118, as the security report proposes.

## Issues for other roles
- **orchestrator:** STD-04, the docs branch with the ruling needs to reach `master`.
- **reviewer-quality:** STD-01 touches test design; count it once in the consolidated list.
