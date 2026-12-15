# Review Report — C51 (GitHub #70, PR #78, Jira NUT-17) — Quality

| Field | Value |
|-------|-------|
| Reviewer | reviewer-quality |
| Review round | 1 |
| Base…branch | `master (6d18ad7)...test/NUT-17-c51-signed-in-lighthouse` |
| Commit reviewed | b73c4fa |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** |

## Summary
The change is test/CI tooling only: no `src/`. It meets every C51 requirement. The final-URL guard is fail-closed on every run, and a real runner proved it catches the failure it exists for: dispatch 49291402568 failed with `FAIL /: ended on /login` three times. Every bad path in the workflow fails closed: missing runs, runtime errors, missing metrics, a missing entry record, a NaN probe median, and skipped steps (the final step requires `outcome == success` for all five). The two changed G-09 checks are not weakened in what they claim. However, one *unchanged* G-09 test ("asserts exactly LCP ≤ 2000 …") now silently covers only the guest URLs. The binding Diary budgets moved into `ERROR_SET`, which pins only LCP exactly (QLT-02). One control-flow gap: a failed redaction check does not stop the artifact upload (QLT-01). The `/` and 404 deviations from architecture §7 are documented in test-plan §14 and need the architect's ruling. That ruling is not a code defect.

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 3 |
| Info | 5 |

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| Diff | `git diff 6d18ad7..b73c4fa` | 9 files, +1077 / −23; no `src/` |
| Targeted tests | `npx vitest run tests/scripts/nfr-lighthouse.test.ts tests/acceptance/nut-15/nfr-and-csp.test.ts` | 2 files, **34 / 34 pass** |
| Full unit suite | `npm test` (Vitest + coverage), local Windows, b73c4fa | 2,662 / 2,664 pass. Two 60 s timeouts: NUT-12 AC1-11 (`ac1-migrations.test.ts:228`) and AC3-04 (`ac3-ac4-vercel-build.test.ts:217`). Both spawn the Prisma CLI, neither file is touched by this PR, and both **pass when rerun alone** (`npx vitest run … -t "AC1-11\|AC3-04"`: 3 / 3). Verdict: load timeouts on a shared machine, not caused by this diff. CI `quality` on b73c4fa is green |
| PR CI | `gh run view 49294698638` | success on b73c4fa (quality, security, e2e) |
| NFR dispatch (green) | `gh run view 49293152104 --log` | success on ad7c2ad. Summary: `/register` 1379, `/login` 1340, `/diary/2026-11-18` 1353 ms LCP, all 3 runs end on their own path. Entry 307 → `/diary/2026-12-14`, estimate 1916 ms. Probes 404 = 8 ms, `/login` = 10 ms. Final step: all five outcomes `success`. Only docs and the G-09 test changed between ad7c2ad and b73c4fa (`git diff --stat`), so the run is valid evidence for the head |
| NFR dispatch (negative) | `gh run view 49291402568 --log` | failure on 5834068. The final-URL guard fired: `/` ended on `/login` in 3 of 3 runs |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| QLT-01 | Minor | `.github/workflows/nfr.yml:167-185` | C51 secrets handling; §7 item 2 | The redact step "fails if any copy is left", but the upload step after it runs on `!cancelled()`. So if redaction leaves a copy, the job goes red **and still uploads** the report that holds the session value. The control promises "redacted from every report before upload" and does not enforce it | Low in practice. The session belongs to a throwaway `nfr_*` user in a Postgres container that is gone when the runner ends. Lighthouse 13 already writes `[REDACTED]`, and the artifact is repo-private for 7 days. Still, the stated guarantee is not what the YAML does. Cross-ref reviewer-security | Give the redact step `id: redact`. Gate the upload with `if: ${{ !cancelled() && steps.redact.outcome != 'failure' }}`, or delete the files that `redactDirectory` returns before exiting 1. A G-09 assertion that the upload `if:` references `steps.redact` would catch a regression |
| QLT-02 | Minor | `tests/acceptance/nut-15/nfr-and-csp.test.ts:74-88`; `tests/scripts/nfr-lighthouse.test.ts:137-140`; `scripts/nfr-lighthouse.ts:123-143` | G-09 regression power ("verify nothing was weakened"); NFR-01, C32, PRF-04 | Before this PR, G-09 "asserts exactly LCP ≤ 2000, CLS ≤ 0.1, server response ≤ 600 at error level" pinned the **Diary's** budgets, because the Diary was in `lighthouserc.json`. The Diary is now judged by `ERROR_SET` in the script. That test is unchanged and now covers only `/register` and `/login`, with no change to its text. `ERROR_SET`'s LCP is pinned exactly through the message (`"over 2000ms"`, test :118). CLS and TTFB are checked only as "2 failures at 0.2 / 700", so 0.19 or 699 would pass unnoticed. Nothing in G-09 checks that the workflow runs `summary … lhci-reports/signed-in`, runs the proof step, or includes `SUMMARY` in the final gate. The two **changed** checks are sound: `(vercel-)?build` still requires a local build, and the URL coverage test still requires the Diary (now in the signed-in config) plus the entry step | No present defect: the values are correct and two runner dispatches show the wiring works. The loss is that a later edit could loosen the binding NFR-01 URL's CLS or server-response budget, or unwire the summary or proof step, and every test would stay green | (1) In the unit test, add `expect(SIGNED_IN_PLANS[0]).toMatchObject({ requested: "/diary/2026-11-18", lcp: { max: 2000, level: "error" }, cls: { max: 0.1, level: "error" }, ttfb: { max: 600, level: "error" } })`, and do the same for each of `GUEST_PLANS`. (2) In G-09, add `expect(raw).toMatch(/nfr-lighthouse\.ts summary lhci-reports\/guest lhci-reports\/signed-in /)`, `expect(raw).toMatch(/Prove the session reaches the Diary/)`, and `expect(raw).toMatch(/\[ "\$SUMMARY" = "success" \]/)`. (3) Rename the "asserts exactly …" test to say "guest pass (Lighthouse CI)" |
| QLT-03 | Minor | `scripts/nfr-lighthouse.ts:123-133`; `.github/lighthouserc.json` `assert` | Maintainability (one source of truth) | The guest budgets are defined twice: in Lighthouse CI's `assert` block (gates the `guest` step) and in `ERROR_SET` (gates `summary`). Test-plan §14 item 3 says the summary was introduced as "one place" for the rules, but for the guest pass there are now two | The two definitions can drift. If one is loosened, the other still fails the job, so drift fails safe, but the two places can disagree about why the job failed | Either drop the `assert` block and let `summary` judge both passes (then G-09 pins `ERROR_SET` per QLT-02), or document that the duplication is deliberate (belt and braces) in the script header. Choose with QLT-02 (1) |
| QLT-04 | Info | `scripts/nfr-lighthouse.ts:142` | C51 wording | `finalPath: /^\/diary\//` meets C51 as written ("starts with `/diary/`"). It would also pass if the app redirected the fixed binding date `2026-11-18` to another date, which would be a different page | None today: run 49293152104 ended on `/diary/2026-11-18` in all 3 runs | Optional, and stronger at no cost: `/^\/diary\/2026-11-18$/`. Keep `DATED_DIARY` for the entry step |
| QLT-05 | Info | `scripts/nfr-lighthouse.ts:175` | Robustness | `readRun` uses `finalDisplayedUrl ?? finalUrl`. The document Lighthouse actually measured is `mainDocumentUrl`. For a server redirect all three agree. If they ever differ, the test at :71-80 shows the script trusts the displayed URL | None for server-side redirects (the C51 case) | Optional: also require `pathOf(mainDocumentUrl)` to match `finalPath` when present |
| QLT-06 | Info | `scripts/nfr-lighthouse.ts:503-514` | Maintainability | `summary` reads the signed-in directory twice and judges the Diary twice, with a cast (`SIGNED_IN_PLANS[0] as PagePlan`) | None | Keep the `judgePage` result from `judgePass` (for example, return `results` from `judgePass`) and pass that result to `judgeEntryPoint` |
| QLT-07 | Info | `scripts/nfr-lighthouse.ts:405-433`, `main()` | Test adequacy | The CLI paths (`config`, `mask`, `redact` exit code, `probe`, `entry`, `summary` wiring) and the leftover branch of `redactDirectory` have no unit tests. The fixture `VALUE` contains no character that JSON would escape, so the JSON-escaped form of `secretForms` is never exercised. `fetch` has no per-request timeout (bounded only by the 25-min job timeout) | Covered in practice by two real runner dispatches, one of them negative. Acceptable for dispatch-only tooling | Optional: a `redactDirectory` case with a value that contains `"` or `\`, and an `AbortSignal.timeout(10_000)` on `fetch` |
| QLT-08 | Info | `docs/07-qa/test-plan.md` §14 deviations 1-2 and the devtools finding | Architecture §7 items 3 and 5; D-024 (3); PRF-04 | Three points for solution-architect, not developer defects. (a) `/` is no longer measured by Lighthouse: its LCP is estimated as Diary LCP + Diary server response, at warn level. §7 item 5 makes option (i) conditional on "a runner **measures** `/` above about 3,000 ms", which can no longer happen. (b) The unknown URL is timed by a probe, not Lighthouse. (c) Under `preset: perf` (devtools throttling), `server-response-time` is 563 ms on every page whatever the server does. That leaves 37 ms of headroom on the error-level 600 ms assertion: it cannot show a server regression, and runner noise could fail it. Cross-ref reviewer-performance | (c) can turn a dispatch red with no product change | Architect ruling in v1.0.10: accept (a) and reword the option (i) trigger as "estimate above about 3,000 ms". For (c), assert PRF-04 on the probe figure, or budget 600 + 562.5 ms for the Lighthouse figure |

<details><summary>Detailed notes & code suggestions</summary>

### QLT-01
**Current** (`nfr.yml:167-185`)
```yaml
- name: Redact the session from the reports
  if: ${{ !cancelled() }}
  ...
- uses: actions/upload-artifact@... # v7.0.2
  if: ${{ !cancelled() }}
```
**Suggested**
```yaml
- name: Redact the session from the reports
  id: redact
  if: ${{ !cancelled() }}
  ...
- uses: actions/upload-artifact@... # v7.0.2
  if: ${{ !cancelled() && steps.redact.outcome != 'failure' }}
```

### QLT-02
```ts
// tests/scripts/nfr-lighthouse.test.ts
it("holds the binding Diary URL and the guest pages to the §7 error-level set", () => {
  const set = { lcp: { max: 2000, level: "error" }, cls: { max: 0.1, level: "error" }, ttfb: { max: 600, level: "error" } };
  expect(SIGNED_IN_PLANS).toEqual([expect.objectContaining({ requested: "/diary/2026-11-18", ...set })]);
  for (const plan of GUEST_PLANS) expect(plan).toMatchObject(set);
});
```
</details>

## AC conformance (C51 = GitHub #70 + the widening at the NUT-18 gate + architecture v1.0.9 §7)
| Requirement | Implemented in | Tested by | Result |
|---|---|---|---|
| R1 Boot like the CI e2e job: Postgres 17 service and a throwaway masked `BETTER_AUTH_SECRET`, with no repository secret | `nfr.yml:52-87` (service, `openssl rand`, `::add-mask::`, `vercel-build`) | G-09 "no write permission or secret" (`secrets\.` absent); runner 49293152104 | Met |
| R2 Register through the real form with the e2e helper | `e2e/nfr/session.ts` (`registerThroughForm`, `uniqueCredentials("nfr")`, `isSessionCookie`); own config, trace, screenshot and video off; file mode 0600 | Runner 49293152104 | Met |
| R3 Separate signed-in pass on `/diary/<date>` (two passes, because of `extraHeaders`) | `.github/lighthouserc.signed-in.json`; `withSession` (runtime config in `RUNNER_TEMP`); `nfr.yml:154-165` | Unit: `withSession` keeps settings and adds a JSON-string header; G-09 coverage test; runner | Met |
| R4 `curl` proof before the signed-in pass: guest `/register` 200, session Diary 200, session `/` 307 to `/diary/<date>`, not `/login` | `nfr.yml:106-132` (also asserts guest Diary 307 to `/login…`) | Runner (fail-closed under `bash -e`); not pinned by G-09 (QLT-02) | Met |
| R5 `/` at warn level, LCP budget 2,600 ms | `entry` step + `judgeEntryPoint` (307 to a dated Diary = error; LCP estimate = warn) | Unit: pass, 3 bad redirects, warn not fail, missing record; runner | Met, with deviation (estimate, not measured) → QLT-08 (a) |
| R6 (widened) Assert the final URL starts with `/diary/`; never a silent pass on `/login` | `judgePage` final-path check on **every** run (`scripts/nfr-lighthouse.ts:235-244`) | Unit :107-112; **negative runner evidence** 49291402568 | Met |
| R7 (widened) Record the mobile `/login` TTFB on the runner | `probe /login`, Lighthouse guest median; test-plan §14 last line (563 ms throttled / 10 ms real) | Runner log | Met |
| §7 item 3 Unknown URL for PRF-04 | `probe` of `/nfr-no-such-page`, status 404, ≤ 600 ms | Runner (8 ms) | Met, with deviation → QLT-08 (b) |
| §7 item 5 Diary error set LCP 2,000 / CLS 0.1 / SRT 600 | `ERROR_SET` in `SIGNED_IN_PLANS` | Unit (LCP exact; CLS and SRT only "over") | Met; regression pinning partial → QLT-02 |
| Reports in separate folders, 7 days, never public | `lhci-reports/guest`, `/signed-in`; `retention-days: 7`; `.lighthouseci` deleted | G-09 artifact test; runner | Met |
| Session never in logs or artifacts | `mask` (all spellings), `redact` plus re-read, 0600 files | Unit redaction tests; runner log (masked) | Met; QLT-01 (upload not gated on redaction) |

## G-09 changes (NUT-15): weakened or not
| Test | Before | After | Verdict |
|---|---|---|---|
| "builds locally … pinned to a commit SHA" | `/npm run build/` | `/npm run (vercel-)?build/` | **Not weakened.** `npm run build` is not a substring of `npm run vercel-build`, so the old regex had to change. The intent (a local production build, not a hosted URL) holds. SHA pinning is unchanged |
| "uses 3 runs per URL, mobile, and covers …" | `rc` only: 3 runs, mobile, `/` and the Diary | Both configs: 3 runs, mobile; guest `/register` + `/login`; Diary in the signed-in config; `entry` step present | **Not weakened for the Diary** (stronger: both passes checked). `/` changes from a Lighthouse URL to the entry step. This is the documented deviation (QLT-08 a), forced by the cookie not carrying across the redirect, and proven by run 49291402568 |
| "asserts exactly LCP ≤ 2000 …" (unchanged) | Covered the Diary through `rc` | Covers only the guest URLs | **Scope narrowed without the test text changing** → QLT-02 |

## Issues for other roles
- **solution-architect:** QLT-08 (a)-(c): the v1.0.10 ruling on the §7 deviations and on the server-response assertion under devtools throttling.
- **reviewer-security:** QLT-01 (upload not gated on the redaction result).
- **reviewer-performance:** QLT-08 (c) (563 ms floor, 37 ms headroom).
- **housekeeper:** `.claude/tmp/lhci/lhci-cli-0.17.0.tgz` (from project-state).
