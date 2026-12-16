# NUT-19 C73: consolidated review and QA findings, PR #110 (round 1)

Head reviewed: `f99460c`; QA head `4348521`. CI 49675114772 green. Orchestrator G5: tsc 0; lint clean for the PR diff; `tests/config` 8 files, 344 passed.

| Source | Verdict |
|---|---|
| reviewer-standards (`standards.md`, da1df5a) | APPROVE WITH COMMENTS: 0/0/0, 6 Minor, 6 Info |
| reviewer-quality (`quality.md`, 09cd188) | **REQUEST CHANGES**: 1 Major (QLT-01), 1 Minor, 4 Info |
| reviewer-performance (`performance.md`, f757aeb) | APPROVE WITH COMMENTS: 1 Minor, 1 Info |
| reviewer-security (`security.md`, 3c07504) | APPROVE WITH COMMENTS: 3 Minor, 2 Info; C73 closure rule below |
| qa-engineer (`docs/07-qa/NUT-19-c73-test-report.md` on the branch) | ACCEPT; DEF-033 Sev-4 (NUT-198, #111) open |

Master (NUT-149 gate record, 44e26d0): **QLT-01 is Major.** It leaves C73 F2 ("skip only the listed exclusions") unmet. Preferred fix: drop the extra `.test.` filter. Alternative, allowed only together with an architect T4 exclusion ruling in the same pass: match co-located test files by file name only.

## Fix list for the developer (one pass)

| # | ID(s) | Sev | Where | Fix |
|---|---|---|---|---|
| 1 | QLT-01 = SEC-02 = DEF-033 (part) | **Major** | `tests/support/sentry-snapshot.ts:10, 23-29` | No path may be skipped because `.test.` appears anywhere in it. Apply exactly the architecture §8 T4 exclusion list as the architect rules it now (see "Architect" below). If test files are excluded, match on `posix.basename` with an anchored pattern only. Add must-fail cases: `src/lib/monitor.test.helpers.ts` and a file under `src/app/a.test.b/` holding a second bare `init`. |
| 2 | QLT-02 = DEF-033 (rest) | Minor | `tests/support/sentry-contract-core.ts:46-48, 78` | The text pre-filter must not let escaped specifiers (`"\u0040sentry/nextjs"`, `"@/sentry\u002eserver.config"`) skip parsing: parse whenever a string literal could decode to a Sentry or init-file specifier, or decode before filtering. Add must-fail cases. |
| 3 | SEC-01 | Minor | `tests/support/sentry-source.ts:81-107`, `sentry-contract-names.ts:52-55` | Any string literal matching `^@sentry(-internal)?/` outside a static `import` declaration fails T7 (`createRequire(...)`, `module.require`, `require.call`, `import("@sentry/" + "nextjs")` where it resolves statically). Add must-fail cases. |
| 4 | STD-C73-01 | Minor | `sentry-contract-init.ts:201-245` | Split `dataCollectionProblems` under 40 lines. |
| 5 | STD-C73-02..05 | Minor | see `standards.md` | Verb-named builders; one shared compliant init body (no `slice(3)`); one type for `INSTRUMENTATION_FILE`; one behaviour per test where cheap. Optional: skip any that would bloat the diff, and say so in the Dev Record. |
| 6 | PRF-01 | Minor | `sentry-snapshot.ts:13` | Only if the architect adds the folders in the same ruling: `out`, `playwright-report`, `test-results`, `.lighthouseci`, `lhci-reports`, `.vercel` to `ROOT_EXCLUDED` and its table. |

Keep QA's 508 tests green (`tests/acceptance/nut-19/c73-*`). Update only those that encode the old `.test.` behaviour, and explain each such change in the Dev Record.

## Routed elsewhere
- **solution-architect:** the T4 exclusion list (co-located `*.test.ts(x)`, DEF-033 / NUT-198, PRF-01 folders); SEC-03 (T4 requires a dynamic import of the init file inside `register()`, after the S6 check); SEC-04 (is S3 an allow-list of `init` option names?); STD-C73-11 and QA: the §10 tests tree lists 2 of 9 support files.
- **scrum-master (done, comment 15327):** NUT-116 ordering rule, T4 env check before T6 `@sentry/*`.
- **Not in this PR:** F4 code (NUT-116 AC-6, under C54 (c)).

## C73 closure (master, adopting reviewer-security)
C73 closes when #110 is merged with F2 conforming **and** architecture ≥ v1.0.17 is on `master`. The second half was met by PR #113 (b8bc212). At closure, the F4 code, SEC-03/04, the F5 tests-tree line and SEC-01/QLT-02 (if unfixed) move to C54 (c).

## Re-review scope after the fix
reviewer-quality and reviewer-security (delta), plus QA re-verification and regression. Standards and performance re-review only if the diff goes beyond items 1 to 6.
