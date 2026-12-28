# Pending story notes (stories not yet in Jira)

Written by scrum-master 2026-12-14 after the NUT-19 story gate (D-033). Jira search `labels = "aiid-STORY-01.08"` returned no issue, and no Sprint 2 consent story exists yet, so these notes carry the conditions until those stories are written. Copy each block into the story when it is created. Not a sprint plan; nothing here is Ready.

## STORY-01.08 (logger and error reporting): add before DoR

**C54 (b) — new AC (SEC-01, #82).** Given a failing `registerAction` (for example a duplicate email, an under-18 date, or a forced server error) and Sentry initialised with the project's `beforeSend`, when the event is captured by a test transport, then the event holds no `dateOfBirth` (in any form: field, `extra`, breadcrumb, request body, query string), no `password`, no `email`, no cookies and no request headers. Runtime test, not a source scan: it captures the real outgoing event in Vitest (and the e2e path where practical). Trace: NUT-19 AC-7, NFR-04 (`sendDefaultPii: false`, `beforeSend` strips request bodies, cookies and headers), D-033 (1).

**C54 (c) — sequencing rule.** No PR adding `@sentry/*` or a Sentry init file merges before (a) the tripwire test in `tests/config/age-gate-redaction.test.ts` (replacing the `it.todo`) is on `master`, and (b) this AC's test passes. Reviewer-security checks at every story gate; hard limit G8.

**C54 (a)** is a developer item before Sprint 2 starts, tracked in GitHub #82 (no Jira item by convention: follow-ups live in GitHub issues).

Already on this story, do not duplicate: C53 (auth event-name rename, #77), C36 (DEF-011 not-found page), C40 (DEF-016 + #49 `/dev/outbox`).

## Sprint 2 consent-checkbox story: Dev Context and DoR note (C57)

Do not set Ready until all of these hold:

1. **Refactor first (#83):** STD-02 extractions (`createAccount`, `useUnderageBlock`) and STD-04 renames land before the checkbox grows the register form.
2. **C55 implemented:** the architect's decision on the machine-readable 18+ block signal (architecture section 6 `ResultError`, keeping `code: "VALIDATION"`) is due **Thu 17 Dec**; implement it with this story's form change. Until then the `underAge` text in `en.json` is not edited.
3. **Performance:** `/register` starting figure **202,626 B** (PRF-01); GitHub #47 is in this story's DoR (continues C31).
4. **Convention:** the checkbox is built to UX R-1 (STORY-02.12 / NUT-107): required `role="checkbox"` with `aria-required="true"`.
5. C56 (architect) must be resolved before any story that edits `date_of_birth` or creates a credential account outside sign-up is Ready.

---

# Sprint 2 candidates (product-owner, 2026-12-15, after the Sprint 1 CR)

Input for the scrum-master. Order is a proposal, not a plan: capacity, estimates and the C8 re-forecast (Thu 17 Dec) are the scrum-master's. Max 10 stories. Points are rough PO sizes (Sprint 1 ran 3 to 8 per story, 43 in total; this list is about 43). **Nothing here is Ready.** Sprint 2 does not start before H3 (Resend, guide Part 7) and C54(a) (GitHub #82, developer item, not a story).

## Triage result of the Sprint 1 customer review
No defects and no new ideas from the customer. One change request: **Q29 = A** (16 px input text below 768 px), now STORY-01.10. Carried defects stay with their stories (DEF-011 and DEF-016 on 01.08). See the triage section of `docs/08-sprint-reviews/sprint-01-feedback.md`.

## Ordered list

| Rank | Story | Jira | One line | Depends on | Open conditions it carries | Pts |
|------|-------|------|----------|-----------|----------------------------|-----|
| 1 | STORY-02.05 Login lockout and sign-up throttle (AUTH-06, SEC-01) | NUT-97 | Both throttles on one table, config and helper; ACs AC-1..20 in Jira, PO rulings in EPIC-02 "C49" | NUT-18 (Done); OQ-ARCH-13 (Thu 17 Dec); `RATE_LIMIT_HMAC_SECRET` in Preview | **C48/HS-5 exit, C49** (a to c); PRF-02 `transaction: true`; #74 list-size decision; RISK-021 | 8 |
| 2 | STORY-02.11 Preview outbox hardening (enabler) | NUT-98 | C45 synthetic recipients, C42 purge on write, C46 `DEV_PAGES_KEY` (recommended, in scope as T7/T8), D-030 preview sign-up test domains | NUT-13 (Done); open: UX/PM copy for AC-4 register message | **C45, C42 (amended), C46, C47, C59** exit; HS-1 to HS-3 | 8 (scrum-master proposal in Jira) |
| 3 | STORY-02.12 Required-field convention (R-1) | NUT-107 (+ NUT-108 aria-required subtask T1) | `aria-required` and "All fields are required." on register and login; remove `/register` and `/login` from the two gap sets | NUT-16 (Done) | **C58 (met), C60** (remove `R1_LINE_GAP_PATHS` and `R1_ARIA_GAP_PATHS`, fix QLT-18 and QLT-19); G8 blocker | 2 |
| 4 | STORY-01.10 Input text 16 px below 768 px (new, change request Q29 = A) | to create | One shared rule for input, textarea and select; iPhone no longer zooms on focus; all other type unchanged | ux-expert spec (in progress); NUT-14 tokens | UX §7 amended; ACs below are a draft until the spec lands | 2 |
| 5 | STORY-01.08 Observability (enabler) | to create | Request IDs, redacting logger, Sentry, `/dev/fail`, `global-error`; the failing-page fixes | C54(a) on `master` before S2 starts; H6b only for the live Sentry project (13 Jan) | **C54 (b) AC and (c) rule, C53, C36 (DEF-011), C40 (DEF-016, #49), C21, #45, C52** | 5 |
| 6 | STORY-02.03 Email verification (AUTH-03) | to create | 24 h link by email, unverified cannot save diary rows (EAC-1), resend limit 60 s, SCR-03 Check email | **H3 done**; NUT-98 merged first (HS-1: C45 and C42 purge on `master` before mail code reaches the preview); NUT-97 (resend shares `auth_attempt`, action `VERIFY_RESEND`) | **C41 blocks Ready** (architect, Thu 17 Dec), **C43** idempotency key, C44 QA guard at the gate, C42, C45, C59 (switch `EMAIL_TRANSPORT` only after NUT-98 is synced), C29 (avoid a toast, or fix DEF-005 first) | 5 |
| 7 | STORY-02.04 Forgot and reset password (AUTH-04) | to create | Single-use 30-min link, same answer for known and unknown email (EAC-2), SCR-05 | 02.03 (mail path); NUT-97 (`RESET_REQUEST` key) | C43, C45, C29 | 3 |
| 8 | STORY-02.07 Consent notice and privacy page draft (enabler, NFR-14, D-010) | to create | Consent checkbox on register, recorded with `consent_version` and `consent_at`; privacy page draft | NUT-107 first (R-1 convention); #83 refactor | **C57** (#83 STD-02 extractions first, C55 implemented, #47 `/register` 202,626 B in DoR), **C30** (server `z.literal(true)`, ADR-007 `style-src-attr` before the first Checkbox in a form), C55 | 5 |
| 9 | STORY-03.02 Health disclaimer at sign-up (PROF-03) | to create | Disclaimer acknowledged before the account is created (BR-010, BR-011) | 02.07 (same form change); NUT-107 | C57, C30 | 2 |
| 10 | STORY-06.01 Diary page with four empty meal cards (LOG-01 part 1) | to create | `/diary/[date]`, today by default, four meal cards | NUT-15 (Done) | **C31** (#35 JS budget CI check in KiB by this gate), **#79** (real-browser `/` LCP before it), C32 (CLS and LCP), C37 if it renders user text | 3 |

**About 43 points, 10 stories** (NUT-98 at the scrum-master's 8). Conditional, not counted: **CI budget enabler** (PRF-02 / RISK-014, Firefox job 16 min against the 14 min escalation point, tech debt #88). Add it only if solution-architect asks; if added, STORY-06.01 moves to S3 to keep the 10-story limit.

## Why this order
1. Changes and defects first: NUT-97 (SEC-01 blocks the next story gate if it slips; D-013), NUT-98 (nothing may send mail until C45 and the purge exist), NUT-107 (G8 blocker, small, and the checkbox stories must follow its convention), Q29 (customer's choice, small, touches the shared input).
2. Then enablers the mail stories need: 01.08 early because Sentry cannot merge before C54(a)(b) and it clears DEF-011, DEF-016 and C21.
3. Then the user value that needs H3: 02.03, then 02.04.
4. Then the sign-up form changes in one run (02.07, 03.02), after NUT-107, so the register form is refactored once (C57).
5. Last, the first Diary story, because it carries the performance conditions (C31, #79) and is the only item with no security tie-in. It is the first to move to S3.

Parallel lanes (max 2 developer worktrees): lane A = NUT-97, NUT-98, then 02.03, 02.04; lane B = NUT-107, 01.10, 01.08, then 02.07, 03.02, 06.01. Both throttles and the form stories touch `/register`: 02.07 and 03.02 start only after NUT-97 and NUT-107 are merged, to avoid conflicts (integration by `git merge origin/master`).

## Moved to Sprint 3 (release plan S2 items that no longer fit)
| Story | Why it moves | Pts |
|-------|--------------|-----|
| STORY-02.06 Reserved User IDs (AUTH-12) | Small. May join 02.07 if there is room (0.5-story rule); otherwise S3 | 1 |
| STORY-01.07 `toTitleCase()` (UI-CAP-01, 03) | Needed only when a story saves names (S4) | 1 |
| STORY-03.03 BMI function (PROF-01) | Needed only when onboarding exists (S3) | 2 |
| STORY-03.04 Constants summary for the dietitian (enabler, D-008) | Depends on STORY-03.06 (config), which is S3 anyway; H5 target 15 Jan still holds | 2 |
| STORY-06.02 Meal subtotals (LOG-01 part 2) | Follows 06.01 | 1 |

About 7 points leave S2 and S3 is already full at 10: this is a schedule effect for the C8 re-forecast. The PO makes no date or cut decision (D-021); it goes to scrum-master and Santhosh.

## Draft ACs: STORY-01.10 Input text 16 px below 768 px (Q29 = A)
Final wording after the ux-expert spec lands (UX §7 rule "type sizes never change with width" gets one stated exception).
- AC-1 Given a viewport narrower than 768 px, when any text input, textarea or select from the shared components renders, then its computed font size is 16 px; at 768 px and wider it stays 14 px.
- AC-2 Given iPhone Safari (and the WebKit e2e at 390 px), when an input is focused, then the page does not zoom. A real-iPhone check is a customer H-check.
- AC-3 Given labels, helper and error text, buttons, headings and body text, then their sizes are the same at every width as before (regression test pins them).
- AC-4 Given register, login and the `/dev/components` sample form at 360 and 768 px, then nothing clips, wraps badly or scrolls sideways (NUT-16 four-width checks stay green), in light and dark.
- AC-5 The rule is made once in the shared component or token, with no per-form override, and the existing test that pins "same size at every width" is changed on purpose, not deleted.
- AC-6 axe reports 0 serious or critical violations; the focus ring and touch-target size are unchanged.
- Trace: change request Q29 (customer, 2026-12-15), DS-01, NFR-05, UX §7.

## Standing lines for every future review package
- C23 / SEC-12 line: write the Vercel setting by its current name, **"Enable access to System Environment Variables"** (Settings, Environment Variables), not "Automatically expose System Environment Variables". Santhosh answered "Yes" to the old wording; the Sprint 1 package keeps the old text as history.
- Keep the C47, C48 and C59 owner checklist lines until C48 and C59 lift.
- When asking for a refusal message, quote the exact expected line, so the answer can be compared (see the triage note on the Production build message).

## Sprint 3 review package: add when `sprint-03-review.md` is written (D-087 (1b), ASSUMPTION, default accept)
Under known changes: "Later, confirming your email will ask you to log in first (safety fix, #173). If you do not want this, say so at this review; if you say nothing, we go ahead." Testers then log in before an email address is confirmed (C127, NUT-261). An objection before NUT-261 is built goes to master (fallback (c)).

## H6b check list for Santhosh (Wed 13 Jan): add when the H6b request is sent

Added 2026-12-28 ([#178](https://github.com/sankumar76/Nutrelia-App/issues/178), architecture v1.0.46 section 8 "Closed pages" rule 2, consistency-report 8.34). These two checks go with the other H6b steps (Sentry, monitor, alert test and the cold-start timing in architecture section 9.5), which are unchanged. They need NUT-153 to be merged and on the preview first.

**What this is about:** a Diary address with a date that does not exist should show "not found". Our automatic tests cannot show how the preview answers it, so please look.

1. **Signed in to Nutrelia.** Press F12, open **Network**, then open `/diary/not-a-date` on the preview. Expected: the line for that page shows status **404**, and the page shows the "not found" message with the app's menu still around it.
2. **Signed out of Nutrelia** (still signed in to Vercel). Open the same address. Expected: the **login page**.

Please send back: the status number from check 1, and "yes" or "no" for each expected result.

**If either check fails** (check 1 shows 200 instead of 404, or check 2 does not show the login page), product-owner picks one of these:
- **(i) Recommended:** the Diary goes back to the standard "not found" handling. The status is then 404 on every platform and the menu stays. One earlier fix (DEF-011, what the server first sends for a bad date) is put off again; what you see in the browser stays correct.
- **(ii)** Signed-in visitors are sent to the general "not found" page. The menu is then no longer shown, so an accepted criterion (NUT-15 AC5-05) has to change.

Neither result is a security problem: the page holds no personal data either way.

## STORY-13.03 (S6 backup enabler): C41 additions (from consistency-report section 7.3, D-039 (4))
Two ACs to add when the story is written: (1) `restore.sh` sets the database time zone (`ALTER DATABASE ... SET timezone TO 'UTC'`, architecture section 5.3) before `pg_restore`; (2) `verify.sh` fails unless `SHOW TIME ZONE` = `UTC`. The migration, test and guard themselves are STORY-01.12 (NUT-149, Sprint 2).

## C75 (product-owner, consistency-report 8.7.3, 2026-12-15): first diary-writing story, add before DoR

The first story that adds a server action writing a diary row (EPIC-07 text names STORY-07.03 (LOG-18) as the first to write diary rows, `epics/EPIC-07-free-text-logging-matching.md` line 27, while its table puts the snapshot write in STORY-07.04; whichever is written first carries this, and the epic should be reconciled by the product-owner) must have an AC: **Given an unverified account, when the diary-writing action is called, then it calls `requireVerifiedUser` (STORY-02.03 AC-7, `src/server/auth/guards.ts`), the server answers `EMAIL_UNVERIFIED` and nothing is written; an end-to-end test proves it** (EPIC-02 EAC-1, AUTH-03). Neither story exists in Jira yet (searched 2026-12-15), so there is nothing to comment on; this note is the carrier.

**Added 2026-12-27 (QA-OQ-2 of NUT-117, consistency-report 8.33): the blocked "Add food" control rule (ux-spec 4.9.1, NUT-117 AC-10).** NUT-117 ships the banner on the Diary; no "Add food" control exists yet. **Trigger:** the first story that renders any "Add food" control (Diary, menu button, Add food page or meal chooser SCR-28), even if it writes no diary row and so comes before the story above. Check STORY-06.01 (NUT-121) first, at its DoR. Every later story that adds such a control or screen carries the same AC. AC: **Given a signed-in unverified user, when the control is shown, then it is visible at 50% opacity with `aria-disabled="true"` (focusable, a press does nothing) and the visible hint "Confirm your email first" linked by `aria-describedby`; given a verified user, it is enabled with no hint; an end-to-end test proves both. The story that builds the Add food page also shows the 4.9.1 banner there, including on a direct URL.** (EPIC-06 EAC-6.)
