# Review Report — NUT-19 (PROF-04, 18+ gate on date of birth) — Performance

| Field | Value |
|-------|-------|
| Reviewer | reviewer-performance |
| Review round | 1 |
| Base…branch | `master...feat/NUT-19-age-gate` (PR #80), base 6d18ad7 |
| Commit reviewed | `fcf7545b20d865ab717b570bcd53cc3c1f4241e1` |
| Date | 2026-12-14 |
| **Verdict** | **APPROVE WITH COMMENTS** (no Blocker, Critical, Major or Minor; three Info) |

## Summary
The developer's first-load figures reproduce exactly: `/register` is **202,626 B = 197.88 KiB**, 2,174 B under the 204,800 B Major line and in the 190–200 KiB band that architecture v1.0.8 §7 and the v1.0.11 gate treatment class as **Info** when rules 1 to 5 hold. They do hold: no `_zod` marker in any first-load chunk, no schema value imported by a client file, no date library added, the date field is a native `<input type="date">`. The server side adds one indexed INSERT to the sign-up transaction that already exists (about +10–40 ms on a path that is about 0.15–0.5 s and runs once per person). The age check also makes a minor's request the cheapest path in the action: no lookup, no hash, no write. The comments are about the route's thin headroom (PRF-01), the one extra write inside a transaction that still holds a pool slot across the hash (PRF-02, carry-over, accepted by D-032), and an unattributed WebKit load-timeout family that QA should explain (PRF-03).

| Severity | Count |
|----------|-------|
| Blocker | 0 |
| Critical | 0 |
| Major | 0 |
| Minor | 0 |
| Info | 3 |

## First-load JS by the architecture §7 method
Method: gzip level 9 of every file in the route's `firstLoadChunkPaths` from `.next/diagnostics/route-bundle-stats.json`; `nomodule` polyfill is not in the list; 1 KiB = 1,024 B; compared in bytes. **Freshness checked** (NUT-15 PRF-06, NUT-17 PRF-07): `.next/BUILD_ID` (08:08:50) is newer than the commit fcf7545 (08:07:34), the stats file (08:08) was written by the same build, and a chunk list holds the new field's code (`bday` in `3vo7b_g1ty91f.js`). No rebuild was run (constraint: build lock). Script: inline Node, read-only.

| Route | Chunks | gzip bytes | KiB | vs 204,800 B | `_zod` in a first-load chunk | Developer's figure |
|-------|--------|-----------|-----|--------------|------------------------------|--------------------|
| `/register` | 12 | **202,626** | **197.88** | 2,174 B under | none | 202,626 (matches) |
| `/login` | n/a | **201,486** | **196.76** | 3,314 B under | none | 201,486 (matches) |
| `/diary`, `/diary/[date]`, `/more` | n/a | **183,989** | **179.68** | 20,811 B under | none | 183,989 (matches) |
| `/`, `/_not-found` (floor) | n/a | **174,431** | **170.34** | 30,369 B under | none | 174,431 (matches) |

- **Trend on `/register`:** 201,103 B at the NUT-17 gate (a0380cd, my NUT-17 report) → 201,744 B at ffcd8b9 (developer) → 202,626 B now. NUT-19 plus the NUT-17 round-2 fixes cost +641 B; the NUT-18 shared auth pieces cost +882 B on merge. Total +1,523 B (1.49 KiB) since NUT-17. `/diary` is unchanged (183,788 → 183,989 B comes from NUT-15 and NUT-17 work already gated; not touched by this diff, no file in the Diary's graph changed).
- **Deferred (listed, not counted, §7 rule 4):** the Zod chunk `2i00wt_6h7060.js` is 104,977 B raw, **30,218 B** gzip; the age and contract chunk `3jg3f1iubvc78.js` is 2,167 B raw, **899 B** gzip (it holds the new `isDateOfBirthText` rule, reached only through the lazy resolver). In no route's first-load list. NUT-17 listed 30,771 B for the same deferred set; it is now about 31,117 B (+346 B).
- **Rules 1 to 5:** (1) `src/components/**` has no value import of `@/lib/age`, `@/lib/dates` or a contract schema (grep: only the app shell imports `@/lib/dates`); the form imports `auth-fields.ts` only. (2 to 3) resolver untouched. (5) the lint probe `tests/lint/client-zod-free.test.ts` passes (run, below).
- **Nothing needed from the date field itself:** native `type="date"` and `autoComplete="bday"`, no picker, no date library, no new dependency in `package.json`.

## Checks Run
| Check | Command | Result |
|-------|---------|--------|
| First-load sizes, all routes | inline Node over `route-bundle-stats.json` (gzip level 9, bytes) | Table above; every figure matches the PR |
| Zod marker per chunk | `_zod` scan of `.next/static/chunks/*.js` | Only the two `/dev/components` / deferred chunks; none in `/register`, `/login`, `/diary` first load |
| Build freshness | `BUILD_ID` mtime vs commit time | Build is after the commit |
| Lint probe and age rule | `npx vitest run tests/lint/client-zod-free.test.ts src/lib/age.test.ts` | 2 files, 93 tests passed |
| Per-request micro costs (Node 24, shared Windows machine, ranges only) | inline Node | `Intl.DateTimeFormat` + `formatToParts` as in `todayInZone`: up to about 0.9 ms per call (cold ICU, loaded machine; typically far lower); `AsyncLocalStorage.run` + await: about 8 µs; `Proxy` `get` trap: sub-µs per access |
| Query plan | Not run (no local database in the brief). Index coverage read from `prisma/migrations/20261213051221_profile/migration.sql` | The only new access is an INSERT by primary key |

Not done: no `npm run build`, no e2e, no Next server (shared lock), so no TTFB, LCP, INP or cold-start figure, and no Vercel or Neon figure. Costs of the transaction are estimates from the architecture's same-region figure (10–40 ms per round trip) and the Argon2id measurements in NUT-17 PRF-06 (hash 67–142 ms).

## Cost of the new server work, per registration (analysis)
| Step | Change by this PR | Cost (estimate unless stated) |
|------|-------------------|-------------------------------|
| `todayInZone(DEFAULT_TIME_ZONE)` once per request | new, in `registerAction` | under 1 ms (measured above); the one clock read per request is the AS-SM-03 rule |
| `checkDateOfBirth`, `isAdult` | new, pure string compares, O(1) | microseconds |
| Minor (under 18) | returns before schema parse, lookups, hash and writes | 0 database round trips, 0 hashes. Cheaper than any other refusal |
| Adult: extra write | `profile.create` in the `account.create.before` hook, inside Better Auth's existing interactive `$transaction` | +1 INSERT by primary key: round trips about 6–9 → 7–10, so about +10–40 ms on 0.15–0.5 s |
| Adult: `$transaction` proxy and `AsyncLocalStorage` | `withTransactionScope` wraps the client given to the adapter only (not the app's `getDb()`); the trap fires on property access and does work only for `$transaction` | microseconds per sign-up; no cost on the Diary, login or any read path |
| Migration `20261213051221_profile` | new enum, new table, one FK to `app_user` (`ON DELETE CASCADE`) | Expand only. Creating the FK takes a short lock on `app_user` (a handful of seeded rows); `profile` is empty. The FK column is the primary key, so cascade deletes need no extra index. No read of `profile` exists yet |
| Seed T5 | `createMany({ skipDuplicates: true })` once per demo user (2 statements per seed run, `ON CONFLICT DO NOTHING`) | Cold path, 2 statements. Not worth batching |

## Findings
| ID | Severity | File:line | Rule / NFR / AC | Issue | Impact | Suggested fix |
|----|----------|-----------|-----------------|-------|--------|---------------|
| PRF-01 | Info | `src/components/auth/register-form.tsx`, `use-register-form.ts`, `auth-text-field.tsx`, `auth-error-summary.tsx` (routes `/register`, `/login`); `docs/04-architecture/architecture.md` §7 "Form routes" | NFR-01 (≤ 204,800 B per route); §7 gate treatment (190–200 KiB band = Info with rules 1 to 5 met) | `/register` is **202,626 B (197.88 KiB)** and `/login` **201,486 B (196.76 KiB)**; both above the 190 KiB architect line and in the Info band. Rules 1 to 5 hold (see above). Headroom on `/register` is **2,174 B (2.12 KiB)**. The route has grown 1,523 B in one sprint across three stories. There is still no CI enforcement ([#35](https://github.com/sankumar76/Nutrelia-App/issues/35) not built; C31 due by the first S2 story gate), so the figure is only as good as each PR's self-report. This one reproduces. | Not a breach. The S2 consent checkbox adds client code to this exact route; at the observed rate of about 0.5 to 1.5 KiB per story it would take the route to or past 204,800 B, a Major. The §7 fallback ([#47](https://github.com/sankumar76/Nutrelia-App/issues/47), compiled `cn`, about 19 KiB off the floor) is pre-decided. | No change to this PR. Scrum-master / product-owner: record **202,626 B** as the starting figure in the S2 consent story's Dev Context and keep #47 in its Definition of Ready (continues NUT-17 PRF-03 / C31). The consent story re-measures with this method and is referred again above 190 KiB (§7). |
| PRF-02 | Info | `src/server/auth/registration.ts:62-79` (profile insert), `src/server/auth/auth.ts:44-50` (`transaction: true`); `node_modules/better-auth/dist/api/routes/sign-up.mjs:144` (whole handler in `runWithTransaction`) | NFR-12 (pool of 5 per instance, free tiers); carries NUT-17 PRF-02 (accepted by master, D-032, with C48 / C49 throttle in S2: NUT-97) | The new INSERT runs inside the same interactive transaction that already holds a pool connection across the Argon2id hash (hash at `sign-up.mjs:220`, then the inserts). This PR does not move the hash, and the profile write is after it, so the hold grows by one round trip only. The wrapper keeps Prisma's default interactive-transaction limits (`maxWait` 2 s, `timeout` 5 s): at about 0.16–0.55 s per sign-up there is wide margin. A failed profile insert rolls the transaction back after the hash was paid for; it can only fail on a fault (the primary key is the new user's id), so it is not a load concern. | About +10–40 ms of pool-slot hold per sign-up (estimate). At 30 to 50 daily users and one sign-up per person, nothing changes. Resource-exhaustion exposure is unchanged and is covered by C48 / NUT-97 (throttle). The adult path is not made more expensive for an attacker than before; the minor path is cheaper. | None for this story. Keep the NUT-17 PRF-02 advice: if pool waits ever show in Sentry, compute the hash before the transaction and keep `transaction: true`. Do not move the profile write out of the transaction (it is the AC-1 atomicity). |
| PRF-03 | Info | PR #80 Dev Record "Post-merge evidence" (7 WebKit failures, "DEF-023 load-timeout family", `/register` and `/login`); `e2e/nut-19-age-gate.spec.ts` | NFR-01; architecture §7 C51 ruling (server response judged on the unthrottled probe) | The post-merge run had seven WebKit failures, all 30 s load timeouts on `/register` and `/login` (axe, server-failure and signed-in redirect cases) under `--workers=2`; all seven passed alone with `--workers=1`. The first run before the merge had 12 such timeouts. Nothing in the diff gives `/register` or `/login` more server work (one more label lookup on the server-rendered page, no new request, no new blocking script), and the first-load size moved by under 1.5 KiB, so I see no sign that this PR caused it. But the DEF-023 report is not in `docs/07-qa/defects/` on the status branch yet, so I cannot see whether the cause (CPU contention on a shared runner, dev server, WebKit-only hydration) was established. | No NFR effect shown. It cannot be excluded that `/register` has a slow first load in WebKit; a 30 s timeout is far above any budget, so contention is the likelier cause (estimate, not tested). | QA: when the G7 report is written, name the cause of DEF-023 and, if it is not clearly the runner, record one warm unthrottled `/register` probe (`scripts/nfr-lighthouse.ts probe`, median of 10, C51) next to the C51 `/login` figure (10 ms) so a regression on the route would show. No action for the developer. |

<details><summary>Detailed notes</summary>

### PRF-01 evidence
Chunk-level: `/register` first-load list has 12 files; the form chunk `3vo7b_g1ty91f.js` is 5,252 B raw, 2,489 B gzip and holds `bday`; the shared floor is 174,431 B (`/`). The 190 KiB line is 194,560 B; `/register` is 8,066 B above it and `/login` 6,926 B above. The Major line is 204,800 B; the rule is in bytes with no rounding (v1.0.7).

### PRF-02 evidence
`registration.ts:62-79` awaits `transaction.profile.create({ data: { userId, dateOfBirth } })` from the `account.create.before` hook. `sign-up.mjs`: `findUserByEmail` (192), hash (220), `createUser`, `linkAccount` (account hook, so the profile write), `createSession`, cookie, all in the `runWithTransaction` callback opened at line 144. The profile write is the third write; the catch converts any database error into a plain `Error("profile write failed")` with no cause, so it costs nothing extra on the failure path and cannot carry the date to a log (security reviewer's area).

### Checked and not a finding
- `isAdult`, `parseDateOfBirth`, `checkDateOfBirth`: O(1), fixed-length string slices and compares; no loops, no regex beyond `isValidDateParam`'s single match.
- `todayInZone` builds an `Intl.DateTimeFormat` on every call (up to 0.9 ms here, cold ICU on a loaded machine). Once per sign-up against a 70–140 ms hash; a cache per zone would be a micro-optimisation with no measurable effect, so not raised.
- `key={form.blocks}` remounts `PasswordField` after each 18+ block: a one-field remount per refused submit, not per keystroke.
- No unbounded structure: the two `AsyncLocalStorage` stores hold one small object per request and are released with it; no timer, listener or cache added.
- No `SELECT *`, no query in a loop, no N+1; no read of `profile` anywhere yet, so no new index is due.
- Test code (`tests/integration/age-gate*.test.ts` takes an `ACCESS EXCLUSIVE` lock on a test database to prove a minor touches no table): test-only, local database.
</details>

## NFR impact
| NFR | Risk | Findings |
|-----|------|----------|
| NFR-01 (JS ≤ 200 KiB / 204,800 B per route; Diary LCP p75 ≤ 2.0 s; server response) | **Low** now: `/register` 197.88 KiB, `/login` 196.76 KiB, Diary 179.68 KiB, floor 170.34 KiB, Zod not in first load. **Medium for the next client-code story on `/register`** (S2 consent): 2.12 KiB left and no CI gate yet. Diary path untouched by this diff | PRF-01, PRF-03 |
| NFR-03 (Argon2id at the OWASP minimum) | Not changed: hash parameters untouched; minors are refused before any hash | PRF-02 |
| NFR-12 (free tiers, 30 to 50 daily users, pool of 5, Neon CU-h) | **Low**: one more indexed INSERT per person, once. Pool-hold across the hash is unchanged (NUT-17 PRF-02, accepted D-032, throttle NUT-97) | PRF-02 |
| NFR-04, NFR-14 | Not a performance matter here; redaction and consent belong to the security and standards reviews | none |
| NFR-02, NFR-11, NFR-15, NFR-17 | Not touched by this story | none |

## Previous Findings (re-review only)
Not applicable: first round. Carried context: NUT-17 PRF-03 (S2 consent starting figure, #47 in DoR) is restated as PRF-01 with the new figure; NUT-17 PRF-02 (hash inside the pool-holding transaction) is restated as PRF-02 and stays accepted under D-032 / C48.

## Issues for other roles
- scrum-master / product-owner: PRF-01 (S2 consent story: starting figure 202,626 B, #47 in DoR; #35 enforcement due by the first S2 story gate, C31).
- qa-engineer: PRF-03 (name the cause of DEF-023; one warm `/register` probe in the G7 evidence).
- reviewer-security: PRF-02 (the hook's error carries no cause or message; the date of birth stays out of logs) is yours to judge, not mine.

## Hand-off
- Status: COMPLETE
- Artefacts written/updated: `docs/06-reviews/NUT-19/performance.md` (in `wt-status`, not committed)
- Jira / GitHub updates: summary comment on PR #80 and hand-off comment on Jira NUT-19 (see the run output)
- Open questions: none
- Risks raised: PRF-01 (no headroom for the S2 consent checkbox on `/register`; no CI budget gate until #35)
- Recommended next agent: orchestrator — consolidate with the other three reviews; no performance finding blocks the story gate
