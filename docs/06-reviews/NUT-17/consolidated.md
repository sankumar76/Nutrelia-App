# NUT-17 (STORY-02.01) — Consolidated review findings, round 1

- **PR:** #63 · **Reviewed head:** `a0380cd` · **Date:** 2026-12-12 · **Author:** orchestrator
- **Verdicts:** standards REQUEST CHANGES (Major 1) · quality REQUEST CHANGES (Major 2) · security APPROVE WITH COMMENTS *if master accepts SEC-01* (Major 1) · performance APPROVE WITH COMMENTS (Major 0)
- **QA:** automation and execution are still running. QA defects will be appended as section D when the report lands.
- **Story gate:** goes to **master** and cannot auto-pass, because SEC-01 (Major) needs an explicit acceptance with a condition.

Full detail is in the four reports in this folder. This list says only what to do.

## A. Must fix in this pass (Major)

| # | ID | File:line | Fix |
|---|----|-----------|-----|
| A1 | QLT-01 | `src/components/auth/register-form.tsx:79-84` | On a successful sign-up the `catch` treats Next's redirect rejection as a failure: the error alert flashes and is announced, and the button re-enables. Recognise the redirect error (e.g. `unstable_rethrow` in a local try/catch) and keep the button busy. Add a test that no alert appears on success. |
| A2 | QLT-02 | `register-form.tsx:79-84,103`; `e2e/nut-17-register.spec.ts:220-233` | UX 4.4: focus must land on the *enabled* submit button after a 500 or a thrown action. Move focus in an effect that runs once submitting ends, and assert `toBeFocused()` in the e2e test. |
| A3 | STD-01 | `src/components/auth/register-form.tsx` (139 lines; `onValid` 76-104, complexity about 14) | Meet Coding Standards §1 (40 lines, complexity 10). Extract the Result-to-form mapping into a pure, unit-tested function, and the error summary into its own component. Combine with A1/A2. |

## B. Fix in the same pass (Minor, cheap or in scope)

| # | ID | Where | Fix |
|---|----|-------|-----|
| B1 | QLT-03 | register page redirect | A signed-in visitor on `/register?next=/register` loops. Treat `next` that points at an auth page as unsafe and fall back to `/diary`. |
| B2 | QLT-04 | `e2e/nut-15-qa-routes.spec.ts:313-327` | The hostile-cookie checks run only on a 200, so a dropped session makes the test pass vacuously. Assert the expected status first, so the test fails rather than skipping. Restore full strength. |
| B3 | QLT-05 | integration race tests | Each race test must assert the exact failure code (PO ruling 14729), not either one. |
| B4 | QLT-06 | stale-cookie e2e / integration | Add the ruled case: a valid signed cookie whose session row was deleted counts as signed out. |
| B5 | STD-02 | contracts / auth-fields | Define the username and password rules once and remove the unused constants. |
| B6 | STD-03 | `createAuth`, `safeNextPath`, `classifyFailure` | Bring them within §1 limits, or add the inline justification §1 allows. |
| B7 | STD-04 | `e2e/nut-17-register.spec.ts` (413 lines) | Split below 400 lines. |
| B8 | STD-05 | `scripts/check-build-trace.ts:70`, `e2e/support/auth.ts:33` | Validate the parsed JSON (Zod or a type guard) instead of casting with `as`. |
| B9 | STD-06 | README `.env.local` block | Add `BETTER_AUTH_SECRET` (placeholder only). |
| B10 | STD-08 | `tests/lint/vendor-imports.test.ts` header | Fix the garbled header. Make the Dev Record match what actually changed in the probe. |
| B11 | STD-09 | integration test raw SQL | Replace `SELECT *` with explicit columns. Use Prisma where §10 requires it, or cite the existing test precedent inline. |
| B12 | SEC-02 | `src/server/auth/origins.ts:46-47` | The session cookie must stay `Secure` on a preview without `VERCEL_URL`. Derive it from `APP_ENV`/HTTPS, not only from `VERCEL_URL`, and add a test. |
| B13 | PRF-05 | strength meter / password input | Cap the input at the password maximum (128) before scoring, so a huge paste costs nothing. |

## C. Routed elsewhere (not the developer)

| ID | Owner | Action |
|----|-------|--------|
| SEC-01 (Major) + PRF-02 | **master** at the story gate | Registration has no throttle (Argon2id at 19 MiB per sign-up, three rows written, ID squatting). The security reviewer proposes this condition, which also covers the NUT-18 login finding (Jira NUT-18 14838): *no deployment running this code may be reachable without Vercel Authentication until a sign-up throttle **and** AUTH-06 are both merged; the automation bypass secret stays only in the uptime monitor, and a leak counts as reachable.* AUTH-06 (STORY-02.05) covers failed logins only, so a sign-up throttle must be added to S2 (solution-architect + product-owner). |
| SEC-03 | solution-architect | Architecture §8 says tokens are stored hashed, but session tokens are plain (the signed cookie mitigates this). Correct §8 and set `verification: { storeIdentifier: "hashed" }` as an S2 rule (STORY-02.03). |
| SEC-04 | product-owner / solution-architect | The common-password list has only 2,087 entries. Decide the target size (S2 or tech debt). |
| STD-07 | solution-architect | Add the new NUT-17 files to the architecture §10 source tree. |
| PRF-01 | qa-engineer + solution-architect | `nfr.yml` runs Lighthouse unauthenticated, so `(app)` pages now redirect to `/login` and NFR-01 no longer measures the Diary. Fix before the Sprint 1 NFR dispatch (needs NUT-18 login, or a seeded session). |
| PRF-03 | product-owner | The S2 consent story starts 3.61 KiB from a Major. Put #47 in its Definition of Ready. |
| Info (SEC-05..09, QLT-07..10, STD-10..13, PRF-04..08) | — | No action in this pass. STORY-02.03 must read SEC-0x (synthetic success on a duplicate email once verification is on). |

## D. QA defects

QA verdict on `a0380cd`: **ACCEPT with conditions** (report `docs/07-qa/NUT-17-test-report.md` on `qa/NUT-17-automation` 5a65215). All 10 ACs pass in 3 browsers.

| # | ID | Sev | Owner | Action |
|---|----|-----|-------|--------|
| D1 | DEF-019 (NUT-92, #65) | 3 | developer | The first mouse click on "Create account" is lost when the blur on the last field shows a message and the button moves. Fix in round 2. |
| D2 | DEF-020 (NUT-93, #66) | 4 (test) | QA, fixed on the QA branch | The NUT-14 theme spec toggles the dark class before hydration. The fix comes in by merging the QA branch. |
| D3 | DEF-018 (NUT-91, #62) | 4 (test) | QA, fixed on the QA branch | The Firefox G-02 chunk warning. A same-origin chunk that was aborted or answered 200 is now tolerated. Master notes this widening. |
| D4 | — | — | developer | Merge `qa/NUT-17-automation` into the story branch and adapt its specs to round 1 and B12 without weakening them. |

Still open from QA: the screen-reader pass and the H-01..H-06 checks on the Vercel preview (needs Santhosh).
