# Sprint 1 Review — Nutrelia

| Field | Value |
|-------|-------|
| Sprint | 01 · Thu 3 Dec 2026 → planned end Sat 12 Dec; now ends Wed 16 to Mon 21 Dec (D-020, D-021) |
| Sprint goal | A tester opens the preview, creates an account (18+ only) and logs in on phone or laptop, and lands in the real Nutrelia app shell on an empty Diary page |
| Build to try | All 9 stories are merged into `master`. Build: `master` at commit **e3c4df7** (`sprint/01` is the same commit). Preview: **your Preview deployment (Vercel dashboard)**, READY on `fa4ef99`, behind Vercel Authentication. `fa4ef99` shows every screen. The only visible difference from `e3c4df7` is the focus ring on the Date of birth field in Safari (see Known issues). You may sync the fork to `e3c4df7` if you like; the owner checklist (C47, C48, C59) applies to that sync too |
| Prepared by | product-owner (QA evidence in Part B) |
| Reviewers | Santhosh |
| Please reply by | **Fri 18 Dec 2026**. The review does not block the team (D-003), but Sprint 2 only starts after Sprint 1 closes and your Resend step (H3) is done (D-020) |

Status: **all 9 stories passed their story gates** (peer reviews and QA). NUT-19 (18+ gate) is Done; NUT-16 (four widths and accessibility) passed with conditions (D-035) and is merged.

---

## Part A — For you (Santhosh)

### What is new in this sprint
- **A real app shell.** Side menu on a laptop, a slim icon rail on a tablet, a bottom bar on a phone, light and dark, opening on an empty Diary page for today. Wrong or impossible dates show a friendly "not found" page. (NUT-15)
- **Create an account.** User ID, email and password, with a live strength meter, clear messages and a common-password check. (NUT-17)
- **Age gate (18+).** Sign-up now asks for a date of birth. Anyone under 18 is politely blocked and nothing about them is saved. A future date, a date before 1900, or an empty or garbled one gets "Enter a valid date of birth." Your date of birth is never shown back, logged or put in a web address. (NUT-19)
- **Log in and log out.** By User ID or email in any letter case; Log out in the menu (and on the More tab on a phone). Two demo accounts, so you can sign in without registering. (NUT-18)
- **Same layout at four widths, and accessibility basics.** Automatic checks now confirm that no page scrolls sideways at 360, 768, 1024 and 1440 px (and in between), that nothing serious fails an automated accessibility scan in light and dark, that the keyboard reaches everything with a visible highlight and "Skip to main content" first, and that animations stop when "Reduce motion" is on. Adding a new screen to these checks is one line. (NUT-16)
- **Look and feel basics.** Colours, type and base components from the approved design, and a "Test version" banner so nobody mistakes the preview for the real app. (NUT-14)
- **Behind the scenes** (nothing to click): project setup, automatic checks on every change, database and first migration, security headers, and the email test mailbox for the preview. (NUT-11, 12, 13)

### How to try it

**Option 1: your Preview deployment (phone and laptop).** Open your Preview deployment (Vercel dashboard) and sign in to Vercel first (Vercel Authentication). Then use the app as below. Agents never deploy; settings and syncs are yours.

**Option 2: on your own computer** (from `master` at the build SHA above): follow "Getting started" in the project `README.md` (`npm ci`, copy `.env.example` to `.env.local` and fill the blanks, `npm run db:up`, `npm run db:deploy`, `npm run db:seed`, `npm run dev`), then open `http://localhost:3000`. Locally the demo accounts are skipped unless you set `PREVIEW_DEMO_PASSWORD` yourself; just register instead.

**Accounts:** register a new one, or use the demo accounts `demo_one` / `demo_two` (emails `demo1@example.test`, `demo2@example.test`) with the preview demo password you set in Vercel. The password is never written in any document.

**Use made-up details only** (names, `example.test` or `example.com` emails, a computed adult date of birth). This is a test version.

### What to check
Tick what you see. Full acceptance criteria are in Jira; the AC numbers are given so QA's evidence lines up.

| Story | Try this | You should see | OK? |
|-------|----------|----------------|-----|
| NUT-15 App shell and empty Diary (AC-1 to 4, 8) | Open the app signed in at laptop width, then narrow the window to tablet, then phone width | Side menu with a teal-highlighted Diary item; then a 64 px icon rail; then a bottom bar with no side menu. A "Test version" banner you cannot close. Page title is today's date, one friendly empty-state sentence | ☐ |
| NUT-15 Not found (AC-5) | Go to `/diary/not-a-date` and `/diary/2026-13-45` | "We could not find that page" with one button back to the Diary | ☐ |
| NUT-15 Keyboard (AC-7) | Press Tab once on any page | "Skip to main content" is the first stop | ☐ |
| NUT-15 Collapse (AC-9) | On a laptop, collapse the menu and reload | It stays collapsed | ☐ |
| NUT-17 Register (AC-1, 2, 4) | Open `/register`. Type a weak password, then a good one; submit | Strength shows Weak/Fair/Good/Strong in words; weak password gets "Use at least 8 characters with a letter and a number."; a good one (with an adult date of birth) creates the account and opens the Diary | ☐ |
| NUT-17 Refusals (AC-3, 5, 6) | Try `password1`-style common passwords, a taken User ID, an email already used | "That password is too common..."; "That User ID is taken. Try another."; a general "We could not create your account..." that never says the email exists | ☐ |
| NUT-17 Signed out (AC-8) | Signed out, open `/diary` | You are sent to the Log in page | ☐ |
| NUT-18 Log in (AC-1, 3, 4) | Log in with your User ID, then in capitals, then with your email; then try a wrong password and an unknown ID | The right ones open the Diary. Both wrong cases show the same message: "That ID or password is not right. Check both and try again." Empty fields say what is missing | ☐ |
| NUT-18 Safe redirect (AC-5) | Open `/login?next=https://evil.example` and log in | You land on the Diary, never on the other site | ☐ |
| NUT-18 Log out (AC-6, 7) | Log out from the user card (laptop) or More tab (phone); press Back | You are on Log in; Back does not show your diary | ☐ |
| NUT-18 Demo accounts (AC-8) | Log in as `demo_one` with the demo password | You are signed in | ☐ |
| NUT-19 Adult is accepted (AC-1, 3) **H-03** | On `/register`, enter a date of birth exactly 18 years ago today, with a new User ID, test email and a good password; submit | The account is created and the Diary opens | ☐ |
| NUT-19 Under 18 is blocked (AC-2, 8) **H-01** | On `/register`, enter a date that makes the person 17 years 364 days old (the day before the 18th birthday) | The message "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details." is read out and shown; what you typed in User ID, email and date stays. Then try to log in with that User ID: it says the ID or password is not right, because nothing was saved | ☐ |
| NUT-19 Bad dates (AC-4) | Enter a date in the future, then a date in the year 1899, then leave it empty | Each shows "Enter a valid date of birth." and nothing is saved | ☐ |
| NUT-19 Phone date picker (AC-8) **H-02** | On a phone, type the birth date, then use the picker | **Already passed (Santhosh, 2026-12-15).** Real phone, over Wi-Fi, against a local build of `master` `fa4ef99`, not the Vercel preview. Phone model and system were not recorded | ☑ |
| NUT-16 No sideways scroll (AC-1) **H-01** | On a laptop open Register and Log in, then narrow the window slowly to phone width (also try 360, 768, 1024 and 1440 px) | Nothing slides sideways at any width; the form stays in the middle | ☐ |
| NUT-16 Dark mode (AC-2) **H-02** | Switch the computer to dark mode and look at Register with an error showing | The error text is easy to read | ☐ |
| NUT-16 Screen reader (AC-4) **H-03** | With VoiceOver (phone or Mac) or NVDA, go through Log in and Register | Each box is named, an error is read out when it appears, "Skip to main content" is the first stop | ☐ |
| NUT-16 Reduced motion (AC-5) **H-04** | Turn on "Reduce motion" in the phone settings and use the app | Nothing slides or spins | ☐ |
| NUT-16 High contrast (AC-4) **H-05** | In Windows with a high-contrast theme, press Tab through Register in Edge or Chrome | **Already passed (Santhosh, 2026-12-15).** Every field, including Date of birth, shows a clear frame or highlight. Desktop browser, `localhost`, `master` `fa4ef99` | ☑ |

The behind-the-scenes stories (NUT-11, 12, 13, 14) have no screen to tick; QA's evidence is in Part B. One page for you to glance at: `/dev/components` (the component gallery) and, on the preview only, `/dev/outbox` (empty test mailbox: "No messages yet"; real emails start in Sprint 2).

### Checks only you can do (what is left)
These need a real phone, a real screen reader or the hosted preview, so agents could not run them. None of them blocks the sprint review, but each is needed before the final release (G8).

| Check | What | Where it comes from |
|-------|------|---------------------|
| NUT-16 H-01 | No sideways scroll while narrowing the window | table above |
| NUT-16 H-02 | Dark mode: error text easy to read | table above |
| NUT-16 H-03 + screen-reader pass | VoiceOver or NVDA through Log in and Register | table above (covers the screen-reader step of AC-4) |
| NUT-16 H-04 | "Reduce motion" on a phone | table above |
| Safari date field (D-036, DEF-026) | On a Mac or iPhone with Safari, Tab to Date of birth on `/register`: a clear ring shows (needs the `e3c4df7` build) | Known issues below |
| NUT-19 H-01 | Under-18 date is blocked and no account exists | table above |
| NUT-19 H-03 | Exactly 18 today is accepted | table above |
| C23 hosted checks (NUT-12 H-01 to H-09, with C19) | See the evidence slot below | `docs/07-qa/NUT-12-test-cases.md` section 12 |

Already passed: **NUT-19 H-02** (phone date picker) and **NUT-16 H-05** (high contrast), both by you on 2026-12-15.

### C23 evidence slot (hosted checks, to fill in from your Vercel dashboard)
Please write what you saw in the feedback file (section "C23 hosted checks"). QA records pass or fail. A failure becomes a defect linked to NUT-12.
- **H-01 log order:** in the build log of the Preview deployment, the lines appear in this order: `prisma migrate deploy`, then `prisma db seed`, then the Next.js build; the build is "Ready"; no connection string or password anywhere in the log. (Already known: the Preview deployment of `fa4ef99` is READY.)
- **"Generated Prisma Client":** that text appears in the install part of the same log (QLT-10).
- **Refusal message text:** the first build ran as Production and the guard refused it (D-034). Please copy the refusal line from that log, so QA can compare it with the expected wording (NUT-12 AC-4).
- **C19 (HSTS):** run `curl -sI https://<your preview address>/abc/` (it needs the Vercel sign-in, so use a browser's developer tools "Network" tab if the command is refused) and note whether the 308 answer has a `Strict-Transport-Security` line.
- Also from C23 (SEC-12): "Automatically expose System Environment Variables" is on in the Vercel project settings.

### Owner checklist (please tick each; they are conditions C47, C48 and C59)
- [ ] **C47, re-confirmed for the `fa4ef99` sync:** Vercel Authentication is on (Standard Protection or All Deployments); no Shareable Links or Protection Exceptions; automation bypass only for the monitor, and only after C46; nothing deployed to Production and no custom domain (HS-4). (Last confirmed 2026-12-13, D-031; this ticks it for the sync of 2026-12-15.)
- [ ] **Only you register on the preview, with test addresses only** (`example.com`, `example.org`, `*.test`), as agreed in D-032 (5). Do not share the preview address or invite others yet: sign-up and login have no brute-force limit until Sprint 2 (NUT-97).
- [ ] **The Production environment has no READY deployment** in the Vercel dashboard (Deployments, filter Production). If you find one, remove it (HS-4). The Production Branch is `release`, and no `release` branch exists.
- [ ] **Interim rule (C59):** `EMAIL_TRANSPORT=outbox` on Preview until C45 and the C42 purge are on `master` (Sprint 2). The Resend key may be stored but the transport is not switched; never set `RESEND_DEBUG` or `RESEND_BASE_URL`; no bypass, Shareable Link, Exception, custom domain or `release` branch.
- [ ] **C48:** `PREVIEW_DEMO_PASSWORD` is generated, at least 16 characters and unique, and set in the Vercel Preview variables.

### Decision wanted: input text size on phones (Q29)
On an iPhone, Safari zooms the page when you tap a text field whose text is under 16 px. Our inputs are 14 px (approved: "type sizes never change with width").
- **Option A (proposed by UX):** inputs use 16 px text below 768 px only; labels, hints and everything else stay as designed, field height stays 44 px. Fixes the zoom. Breaks the "never changes with width" rule for inputs only.
- **Option B:** keep 14 px everywhere, accept the zoom on iPhone.

Please try Register on an iPhone if you can, then answer **A or B** in the feedback file. Not blocking; until you decide, 14 px stays.

### Known issues and limits
- **Schedule:** Sprint 1 ends Wed 16 to Mon 21 Dec instead of Sat 12 Dec (D-020). You chose no cuts and full acceptance criteria (D-021). Whether the 19 Jan 2027 release date holds is open until the re-forecast on **Thu 17 Dec (C8)**; it comes back to you as a date-or-scope decision if it does not. Sprint 2 starts only after Sprint 1 closes and **H3 (Resend, guide Part 7)** is done.
- **No brute-force limits yet** on sign-up and log in (accepted for the synthetic preview, D-032); they are the first Sprint 2 security story (NUT-97). That is why the preview must stay behind Vercel Authentication.
- **No email yet:** no verification, no password reset (Sprint 2). Sign-up succeeds straight into the Diary. Because success and "email already used" behave differently, existence of an email can be guessed; fine for made-up data only.
- **Date of birth can be retried** after a block (accepted in the story); the throttle arrives with NUT-97.
- **Accounts made before the age gate** have no date of birth and are never filled in. Use a fresh account to try the gate.
- **Required fields are not marked yet:** no sign-up or login field is marked as required to a screen reader, and the page does not say so. The rule is ruled and tracked (NUT-107, NUT-108); until then two automatic checks are allowed to "fail as expected" for Register and Log in only, and the final release (G8) is blocked while that is so (D-035).
- **Two same-day fix-forwards after the last story:** DEF-025 / NUT-112 (`b4a02aa`, automatic checks only: each job now launches its own browser) and DEF-026 / NUT-113 (`e3c4df7`: the Date of birth field now shows its focus ring in Safari's engine, WebKit). Both were found and fixed the same day. The Preview on `fa4ef99` does not have the Safari ring fix.
- **Firefox check time:** the automatic Firefox run takes about 16 minutes (internal, tracked in #88).
- **Human check before release (D-036):** on a Safari device (Mac or iPhone), press Tab to the Date of birth field on `/register` and confirm a clear ring shows. Please add the result to the "Checks only you can do" table in the feedback file.
- **Test timing:** some browser tests time out on a busy machine (WebKit); they pass in the clean automatic run (DEF-023, NUT-96, Sev-4, tests only).
- **Deferred defects and conditions (none blocks this review):** DEF-005 (toast behaviour, must be fixed before the first toast appears, C29); DEF-011 bad-date page content in server HTML, DEF-012 long text overflow (C36, C37); DEF-016 closed outbox answers (C40). Auth event names and WebKit banner checks follow in Sprint 2 (C53, C52). Closed this sprint: DEF-013 (home-page speed ruling), DEF-021 (link press shift), DEF-024 (test timing on the sign-up page). The full list is in `docs/project-state.md` ("Open gate conditions").
- **Speed (C51):** signed-in Diary Lighthouse run passed; Diary largest-content paint 1,338 ms (target 2,500 ms), PR #78.

### Schedule note
Sprint 1 lost 4 calendar days (6 to 9 Dec: run pause and machine shutdown) on top of a heavy first sprint (D-020). Decisions: D-020 (slip and S2 start rule), D-021 (no cuts, S1 end 16 to 21 Dec). Risk RISK-001 (release date) is Red. Next checkpoint: C8 re-forecast, Thu 17 Dec.

### How to give feedback
Fill in `docs/08-sprint-reviews/sprint-01-feedback.md` (per story: Accept / Change / Reject, the owner checklist, your Q29 answer, and the C23 notes), or reply on Jira NUT-1 starting with **APPROVED** or **CHANGES:**. **Please reply by Fri 18 Dec 2026.** The team starts Sprint 2 planning after Sprint 1 closes and your answer (and H3).

---

## Part B — Evidence (for the delivery lead)

| Story | Reviews (std / qual / perf / sec) | QA result | Defects open |
|-------|-----------------------------------|-----------|--------------|
| NUT-11 Setup, CI, headers | 4 × APPROVE/AWC (round 2) | ACCEPT 8/8 | DEF-001 closed (C18) |
| NUT-12 Prisma, Neon, migration | 4 × AWC | ACCEPT 8/8 | DEF-002/003 closed |
| NUT-13 Email transport | 4 × AWC, quality R3 AWC | ACCEPT 9/9 | DEF-016 deferred (C40) |
| NUT-14 Design tokens | AWC (round 3) | ACCEPT 9/9, 3 browsers | DEF-005 deferred (C29) |
| NUT-15 App shell, Diary | conditional GO, converted | ACCEPT with conditions; 1187/0 all browsers | DEF-011/012 deferred (C36, C37); DEF-013 closed |
| NUT-17 Register | 4 × AWC (SEC-01 accepted, D-013/C48) | ACCEPT 10/10 | DEF-021 closed (fixed in NUT-19, C50) |
| NUT-18 Log in/out | 4 × AWC (SEC-01 accepted, D-032) | ACCEPT 10/10, 3 engines | DEF-023 Sev-4 test (#75, NUT-96) |
| NUT-19 18+ gate | 4 × AWC, 0 Blocker/Critical/Major; 9 Minors ruled (D-033) | ACCEPT 9/9 (3 engines, mutation checks, age rules checked against 700,000+ date pairs); H-02 passed 2026-12-15 | None open. DEF-024 (Sev-2, test timing on first master run) fixed forward in PR #85 (`fa4ef99`) and verified |
| NUT-16 Widths and a11y | standards AWC, quality AWC (round 3); performance AWC, security APPROVE (round 2); 0 Blocker/Critical; 2 Majors fixed (QLT-12, PRF-01) | ACCEPT 7/7 on 3 browsers; 8 of 8 deliberately injected defects caught (test can fail); `npm test` 3,146/0 on the second run; Chromium and Firefox 534/0, WebKit 508 + 6 load timeouts (DEF-023 family, C61); H-05 passed 2026-12-15 | None open. Story gate CONDITIONAL GO (D-035): C60 (R-1 `test.fail` waiver, G8 blocked while non-empty), C61; C58 met |

- **Hosted-preview facts (C23, C19):** Preview deployment of `fa4ef99` READY; hosted guard refused the Production build (HS-4 held, D-034). H-01 log order, "Generated Prisma Client", refusal message text and C19 HSTS: not yet recorded; slot in Part A. C23 and C19 stay Open until you answer.
- **Preview rule:** C59 (a) to (c) in force until C45 and the C42 purge are on `master`; (d) is the owner checklist above.
- Sprint regression on the integrated build: `master` push run 49495335035 on `e3c4df7` is **green on every job**: quality (lint, type-check, unit tests, build), security, and end-to-end tests on Chromium, Firefox and WebKit. It is the first full three-browser run since the CI split, and it is the first `master` run after the NUT-16 merge (M4). QA's local run on `0879e4b` (the NUT-16 merge): lint and type-check clean, unit tests 3,146 passed, 0 failed. QA's regression report: `docs/07-qa/sprint-01-regression.md` (being re-based by QA; it lands on this branch shortly). Earlier reference: run 49425712379 on `fa4ef99`, green on three browsers (2,060 passed, 0 failed).
- Internal sprint review (product-owner): sprint goal met? **Yes.** Sign-up with the 18+ date-of-birth gate, log in and log out, and the responsive app shell on an empty Diary are on `master`; all 9 stories passed their story gates with zero open Blocker, Critical or Major findings and no open Sev-1 or Sev-2 defect. Two notes: (1) the sprint regression above is green, so the verdict is final; (2) the open items are tracked and none touches the goal: required-field marking (NUT-107, NUT-108, G8 blocker), your human checks, the C23 hosted checks, and Q29. Unmet items become backlog items: none were dropped from the sprint.
- Gate log: `docs/00-governance/gate-log.md` (story gates NUT-11 to NUT-19 including DEF-024; NUT-16 CONDITIONAL GO, D-035; NUT-13 post-merge addendum 3, D-034). Decisions: `docs/00-governance/decision-log.md` (D-020, D-021, D-030 to D-035).
