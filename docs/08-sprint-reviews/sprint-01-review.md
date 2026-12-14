# Sprint 1 Review — Nutrelia

| Field | Value |
|-------|-------|
| Sprint | 01 · Thu 3 Dec 2026 → planned end Sat 12 Dec; now ends Wed 16 to Mon 21 Dec (D-020, D-021) |
| Sprint goal | A tester opens the preview, creates an account (18+ only) and logs in on phone or laptop, and lands in the real Nutrelia app shell on an empty Diary page |
| Build to try | `master` at commit **[PLACEHOLDER: sha, set after NUT-16 merges and sprint/01 is integrated]** (7 of 9 stories merged today; last merged `ea0a44e`, the signed-in Lighthouse check) · preview: the fork's Vercel preview behind Vercel Authentication, after your fork sync ([PLACEHOLDER: preview URL, from you]) |
| Prepared by | product-owner (QA evidence in Part B) |
| Reviewers | Santhosh |
| Please reply by | **[PLACEHOLDER: date, set when the review request is posted]**. The review does not block the team (D-003), but Sprint 2 only starts after Sprint 1 closes and your Resend step (H3) is done (D-020) |

Status when this draft was written (2026-12-14): **7 of 9 stories Done.** NUT-19 (18+ gate) is in review and QA; NUT-16 (four widths and accessibility) follows. Their rows below are marked and are completed after their story gates.

---

## Part A — For you (Santhosh)

### What is new in this sprint
- **A real app shell.** Side menu on a laptop, a slim icon rail on a tablet, a bottom bar on a phone, light and dark, opening on an empty Diary page for today. Wrong or impossible dates show a friendly "not found" page. (NUT-15)
- **Create an account.** User ID, email and password, with a live strength meter, clear messages and a common-password check. (NUT-17)
- **Log in and log out.** By User ID or email in any letter case; Log out in the menu (and on the More tab on a phone). Two demo accounts, so you can sign in without registering. (NUT-18)
- **Look and feel basics.** Colours, type and base components from the approved design, and a "Test version" banner so nobody mistakes the preview for the real app. (NUT-14)
- **Behind the scenes** (nothing to click): project setup, automatic checks on every change, database and first migration, security headers, and the email test mailbox for the preview. (NUT-11, 12, 13)
- **[PLACEHOLDER, completed after the story gate] Age gate.** Date of birth on sign-up; under-18s are politely blocked and nothing is saved. (NUT-19)
- **[PLACEHOLDER, completed after the story gate] Four-width and accessibility checks** at 360, 768, 1024 and 1440 px, and keyboard and screen-reader basics on every page. (NUT-16)

### How to try it

**Option 1: the protected preview (phone and laptop).** After you sync the fork, open the preview address and sign in to Vercel first (Vercel Authentication). Then use the app as below. Agents never deploy; the sync and any settings are yours.

**Option 2: on your own computer** (from `master` at the commit above): follow "Getting started" in the project `README.md` (`npm ci`, copy `.env.example` to `.env.local` and fill the blanks, `npm run db:up`, `npm run db:deploy`, `npm run db:seed`, `npm run dev`), then open `http://localhost:3000`. Locally the demo accounts are skipped unless you set `PREVIEW_DEMO_PASSWORD` yourself; just register instead.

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
| NUT-17 Register (AC-1, 2, 4) | Open `/register`. Type a weak password, then a good one; submit | Strength shows Weak/Fair/Good/Strong in words; weak password gets "Use at least 8 characters with a letter and a number."; a good one creates the account and opens the Diary | ☐ |
| NUT-17 Refusals (AC-3, 5, 6) | Try `password1`-style common passwords, a taken User ID, an email already used | "That password is too common..."; "That User ID is taken. Try another."; a general "We could not create your account..." that never says the email exists | ☐ |
| NUT-17 Signed out (AC-8) | Signed out, open `/diary` | You are sent to the Log in page | ☐ |
| NUT-18 Log in (AC-1, 3, 4) | Log in with your User ID, then in capitals, then with your email; then try a wrong password and an unknown ID | The right ones open the Diary. Both wrong cases show the same message: "That ID or password is not right. Check both and try again." Empty fields say what is missing | ☐ |
| NUT-18 Safe redirect (AC-5) | Open `/login?next=https://evil.example` and log in | You land on the Diary, never on the other site | ☐ |
| NUT-18 Log out (AC-6, 7) | Log out from the user card (laptop) or More tab (phone); press Back | You are on Log in; Back does not show your diary | ☐ |
| NUT-18 Demo accounts (AC-8) | Log in as `demo_one` with the demo password | You are signed in | ☐ |
| NUT-19 18+ gate (AC-2 to 4, 8) **[PLACEHOLDER: confirm steps after the story gate]** | On `/register`, enter a date that makes you 17 years 364 days old; then a future date | The block message "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details."; then "Enter a valid date of birth." Nothing is saved | ☐ |
| NUT-16 Widths and accessibility **[PLACEHOLDER: confirm steps after the story gate]** | Look at Register, Log in, More and Diary at 360, 768, 1024 and 1440 px; tab through each | No sideways scrolling; every control reachable and visible by keyboard | ☐ |

The behind-the-scenes stories (NUT-11, 12, 13, 14) have no screen to tick; QA's evidence is in Part B. One page for you to glance at: `/dev/components` (the component gallery) and, on the preview only, `/dev/outbox` (empty test mailbox: "No messages yet"; real emails start in Sprint 2).

### Owner checklist before you sync the fork (please confirm each)
- [ ] **C47:** Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for the monitor, after C46. (Re-confirm before every fork sync that carries mail or auth code. Last confirmed 2026-12-13, D-031.)
- [ ] **C48:** `PREVIEW_DEMO_PASSWORD` is generated, at least 16 characters and unique, and set in the Vercel Preview variables **before the first fork sync that carries NUT-18** (the seed refuses to run on the preview without it).
- [ ] **C48 interim (D-030):** only you register on the preview, with test addresses only (`example.com`, `example.org`, `*.test`). Do not share the preview address or invite others yet: sign-up and login have no brute-force limit until Sprint 2 (STORY-02.05, NUT-97).
- [ ] **HS-4:** nothing goes to Production; the Vercel Production Branch `release` stays untouched.

### Decision wanted: input text size on phones (Q29)
On an iPhone, Safari zooms the page when you tap a text field whose text is under 16 px. Our inputs are 14 px (approved: "type sizes never change with width").
- **Option A (proposed by UX):** inputs use 16 px text below 768 px only; labels, hints and everything else stay as designed, field height stays 44 px. Fixes the zoom. Breaks the "never changes with width" rule for inputs only.
- **Option B:** keep 14 px everywhere, accept the zoom on iPhone.
Please try Register on an iPhone if you can, then answer in the feedback file. Not blocking; until you decide, 14 px stays.

### Known issues and limits
- **Schedule:** Sprint 1 ends Wed 16 to Mon 21 Dec instead of Sat 12 Dec (D-020). You chose no cuts and full acceptance criteria (D-021). Whether the 19 Jan 2027 release date holds is open until the re-forecast on **Thu 17 Dec (C8)**; it comes back to you as a date-or-scope decision if it does not. Sprint 2 starts only after Sprint 1 closes and **H3 (Resend, guide Part 7)** is done.
- **No brute-force limits yet** on sign-up and log in (accepted for the synthetic preview, D-032); they are the first Sprint 2 security story (NUT-97). That is why the preview must stay behind Vercel Authentication.
- **No email yet:** no verification, no password reset (Sprint 2). Sign-up succeeds straight into the Diary. Because success and "email already used" behave differently, existence of an email can be guessed; fine for made-up data only.
- **Accounts made before the 18+ gate** (NUT-17 only) have no date of birth and are never filled in. Please do not sync the preview between the NUT-17 and NUT-19 merges.
- **Deferred defects and conditions (none blocks this review):** DEF-005 (toast behaviour, must be fixed before the first toast appears, C29); DEF-011 bad-date page content in server HTML, DEF-012 long text overflow, DEF-013 home-page speed ruling (C36 to C38); DEF-016 closed outbox answers (C40); DEF-023 flaky test timing (#75). Auth event names and WebKit banner checks follow in Sprint 2 (C53, C52). The full list is in `docs/project-state.md` ("Open gate conditions").
- **Speed (C51):** signed-in Diary Lighthouse run passed; Diary largest-content paint 1,338 ms (target 2,500 ms), PR #78.

### Schedule note
Sprint 1 lost 4 calendar days (6 to 9 Dec: run pause and machine shutdown) on top of a heavy first sprint (D-020). Decisions: D-020 (slip and S2 start rule), D-021 (no cuts, S1 end 16 to 21 Dec). Risk RISK-001 (release date) is Red. Next checkpoint: C8 re-forecast, Thu 17 Dec.

### How to give feedback
Fill in `docs/08-sprint-reviews/sprint-01-feedback.md` (per story: Accept / Change / Reject, plus your Q29 answer), or reply on Jira NUT-1 starting with **APPROVED** or **CHANGES:**. The team starts Sprint 2 planning after Sprint 1 closes and your answer (and H3).

---

## Part B — Evidence (for the delivery lead)

| Story | Reviews (std / qual / perf / sec) | QA result | Defects open |
|-------|-----------------------------------|-----------|--------------|
| NUT-11 Setup, CI, headers | 4 × APPROVE/AWC (round 2) | ACCEPT 8/8 | DEF-001 closed (C18) |
| NUT-12 Prisma, Neon, migration | 4 × AWC | ACCEPT 8/8 | DEF-002/003 closed |
| NUT-13 Email transport | 4 × AWC, quality R3 AWC | ACCEPT 9/9 | DEF-016 deferred (C40) |
| NUT-14 Design tokens | AWC (round 3) | ACCEPT 9/9, 3 browsers | DEF-005 deferred (C29) |
| NUT-15 App shell, Diary | conditional GO, converted | ACCEPT with conditions; 1187/0 all browsers | DEF-011/012/013 deferred (C36 to C38) |
| NUT-17 Register | 4 × AWC (SEC-01 accepted, D-013/C48) | ACCEPT 10/10 | DEF-021 → NUT-19 (C50) |
| NUT-18 Log in/out | 4 × AWC (SEC-01 accepted, D-032) | ACCEPT 10/10, 3 engines | DEF-023 Sev-4 test (#75) |
| NUT-19 18+ gate | **[PLACEHOLDER: after story gate]** | **[PLACEHOLDER]** | **[PLACEHOLDER]** |
| NUT-16 Widths and a11y | **[PLACEHOLDER: round 2 pending]** | **[PLACEHOLDER]** | **[PLACEHOLDER]** |

- Sprint regression on the integrated build: **[PLACEHOLDER: command → result, after NUT-16 merges]**. Latest `master` push run for NUT-18 (6d18ad7): quality and security green; e2e was in progress at the last note (M4 check pending).
- Internal sprint review (product-owner): sprint goal met? **[PLACEHOLDER: yes / partly / no, after NUT-19 and NUT-16]**. The goal's sign-up, log-in and empty-Diary parts are in `master`; the 18+ part waits on NUT-19.
- Gate log: `docs/00-governance/gate-log.md` (story gates NUT-11 to NUT-18; NUT-19 and NUT-16 pending). Decisions: `docs/00-governance/decision-log.md` (D-020, D-021, D-030 to D-032).
