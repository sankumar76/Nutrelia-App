# Customer Feedback — Sprint 1

> Please fill in this form after trying the sprint build. Plain language is perfect.
> Save it as `docs/08-sprint-reviews/sprint-01-feedback.md` (or send it to the delivery lead), or reply on Jira NUT-1 starting with **APPROVED** or **CHANGES:**.
> Please reply by **Fri 18 Dec 2026**. The review package is `docs/08-sprint-reviews/sprint-01-review.md`.

| Field                | Value                      |
| -------------------- | -------------------------- |
| Reviewed by          | Santhosh, business sponsor |
| Date                 | 2026-12-15                 |
| **Overall decision** | **APPROVED** (confirmed by Santhosh in chat, 2026-12-15) |

## What each story is, and what to validate

Read this before filling in the "Story by story" table below. For each story: what it delivers, why it matters to you, and the steps to check it, with what you should see. Use made-up details only (`example.test` emails, a computed adult date of birth). Unless a step says "local", use your Vercel Preview deployment, signed in to Vercel.

Four stories (01.01 to 01.04) are "behind the scenes": they have little or no screen of their own. For those, accept based on the visible evidence below. The detailed technical evidence (reviews and QA) is in Part B of `sprint-01-review.md`.

### STORY-01.01 · NUT-11 Project setup, automatic checks (CI), security headers

- **What it is:** the project foundation. Every change is checked automatically on GitHub (lint, type check, unit tests, build, security scan, browser tests in Chrome, Firefox and Safari's engine). Every page is sent with security headers that tell the browser to block common attacks.
- **Why it matters to you:** broken or unsafe code cannot reach `master` without a red check. The headers protect users' sessions from being stolen or framed by another site.
- **How to validate (about 5 minutes):**
  1. On GitHub, open `sankumar76/Nutrelia-App`, then the **Actions** tab, then the latest **CI** run on `master` (commit `e3c4df7`). **You should see:** every job green.
  2. Open the preview in Chrome or Edge, press **F12**, open the **Network** tab and reload. Click the first row (the page itself) and look at **Response Headers**. **You should see:** `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` and `X-Frame-Options: DENY`.
  3. Optional: the project `README.md` "Getting started" section reads clearly enough for a new developer to run the app.
- **Accept if:** the CI run is green and the six headers are present.

### STORY-01.02 · NUT-12 Database, first migration, preview build

- **What it is:** the app's PostgreSQL database (Neon), its first set of tables, and the preview build that updates the database safely before the new version goes live. The build refuses to run as Production, so nothing reaches real users before release (HS-4).
- **Why it matters to you:** accounts are actually saved, and every deploy applies database changes in the right order, automatically.
- **How to validate (about 10 minutes):**
  1. In Vercel, open the latest Preview deployment and its **Build Logs**. **You should see,** in this order: `prisma migrate deploy`, then `prisma db seed`, then the Next.js build, ending in **Ready**. No password or connection string appears anywhere in the log. Also look for the text "Generated Prisma Client" near the start (install part).
  2. Find the first deployment that ran as **Production** (before you changed the Production Branch to `release`). Copy its error line, which starts "vercel-build refuses to run when VERCEL_ENV is production". This shows the safety guard works.
  3. Register an account, log out, and log in again later (or the next day). **You should see:** the account still works, so data is saved.
- **Accept if:** the log order is right with no secrets in it, the Production refusal happened, and your account persists. Write what you saw in the "C23 hosted checks" table further down.

### STORY-01.03 · NUT-13 Email transport and test mailbox

- **What it is:** the plumbing for sending email. On the preview, emails are not sent to anyone; they go into a test mailbox page, `/dev/outbox`. Later, with your Resend setup, the same code sends real email. No email is triggered in Sprint 1 yet: verification and password reset come in Sprint 2.
- **Why it matters to you:** in Sprint 2 the team can test emails safely without mailing real people.
- **How to validate (about 2 minutes):**
  1. On the preview, open `/dev/outbox`. **You should see:** a test mailbox page saying "No messages yet".
  2. Optional, on a local build (not the preview): open `/dev/outbox`. **You should see:** the "We could not find that page" page, because the mailbox only exists on the preview.
- **Accept if:** the empty mailbox shows on the preview. Real messages appearing there is a Sprint 2 check.

### STORY-01.04 · NUT-14 Design tokens and base components

- **What it is:** the approved look: colours, fonts, number styles, light and dark themes, and the basic building blocks (buttons, text boxes, checkboxes, alerts, a sample form, loading placeholders). Also the "Test version" banner.
- **Why it matters to you:** every later screen is built from these pieces, so if a colour or button style is not what you want, now is the cheapest time to say so.
- **How to validate (about 10 minutes):**
  1. On the preview, open `/dev/components` (the component gallery). Scroll through every section.
  2. **Check:** colours, fonts and button styles match the design you approved. Hover over the buttons, and press **Tab** through the page: each item gets a clear focus highlight. Error alerts are easy to read.
  3. Switch your computer or phone to **dark mode** and reload. **You should see:** the same gallery in dark colours, everything still readable.
  4. Confirm the **"Test version"** banner shows at the top and cannot be closed.
- **Accept if:** the look matches what you approved. If you want a different colour, size or style, choose **Change** and describe it.

### STORY-01.05 · NUT-15 Responsive app shell and empty Diary

- **What it is:** the frame of the app after you log in: navigation, the "Test version" banner, and the Diary page for today (empty for now; logging food starts later).
- **How to validate (about 10 minutes):**
  1. Log in on a laptop with a wide window. **You should see:** a side menu with **Diary** highlighted in teal; the page title is today's date and one friendly sentence says the diary is empty.
  2. Slowly narrow the window to tablet width. **You should see:** the side menu shrinks to a slim icon rail. Narrow further to phone width: the side menu disappears and a bottom bar appears. Try it on your phone too.
  3. On the laptop, collapse the side menu and reload. **You should see:** it stays collapsed.
  4. Open `/diary/not-a-date` and `/diary/2026-13-45`. **You should see:** "We could not find that page" with one button back to the Diary.
  5. Reload any page and press **Tab** once. **You should see:** "Skip to main content" as the first item.
- **Accept if:** all five behave as described and the layout feels right to you at each width.

### STORY-01.06 · NUT-16 Four-width checks and accessibility basics

- **What it is:** mostly automatic checks that now run on every change: no page scrolls sideways at 360, 768, 1024 or 1440 px wide; no serious accessibility problems in light or dark mode; the keyboard reaches everything; animations stop when "Reduce motion" is on. Some things only a person can check; those are your H-checks.
- **Why it matters to you:** every future screen is held to the same rules automatically, so accessibility does not slip.
- **How to validate (about 20 minutes; each is a row in "Checks only you can do" below):**
  1. **H-01 no sideways scroll:** open Register and Log in on a laptop and slowly narrow the window down to phone width. **You should see:** nothing slides sideways and the form stays centred.
  2. **H-02 dark mode:** switch to dark mode, go to Register and submit it empty so errors show. **You should see:** the red error text is easy to read.
  3. **H-03 screen reader:** turn on VoiceOver (iPhone or Mac) or NVDA (Windows) and go through Log in and Register. **You should hear:** each box's name, and each error read out when it appears.
  4. **H-04 reduce motion:** turn on "Reduce motion" in your phone's accessibility settings and use the app. **You should see:** nothing slides or spins.
  5. **H-05 high contrast:** already passed.
- **Known gap (not a reason to reject):** the fields are not yet announced as "required" to screen readers. This is tracked (NUT-107, NUT-108) and must be fixed before release.
- **Accept if:** the checks you run pass. A check you cannot run (for example no Mac) can be marked "not done"; it is still needed before release.

### STORY-02.01 · NUT-17 Create an account

- **What it is:** the sign-up page `/register`: User ID, email, password (with a live strength meter) and, since NUT-19, date of birth.
- **How to validate (about 10 minutes):**
  1. Signed out, open `/diary`. **You should see:** you are sent to Log in.
  2. Open `/register` and type a weak password such as `abc`. **You should see:** the meter says Weak, and submitting gives "Use at least 8 characters with a letter and a number."
  3. Type a common password such as `password1`. **You should see:** "That password is too common..."
  4. Enter a User ID you already registered. **You should see:** "That User ID is taken. Try another."
  5. Enter an email you already used. **You should see:** a general "We could not create your account..." message that does **not** say the email exists (privacy).
  6. Fill everything in correctly: new User ID, an `example.test` email, a strong password and an adult date of birth. **You should see:** the account is created and the Diary opens.
- **Accept if:** the messages are clear and in words you are happy with, and a good sign-up lands in the Diary. If you want different wording, choose **Change** and write the wording you prefer.

### STORY-02.02 · NUT-18 Log in and log out

- **What it is:** the Log in page, Log out, and the two demo accounts (`demo_one`, `demo_two`) for quick testing.
- **How to validate (about 10 minutes):**
  1. Log in with your User ID, then again typed in CAPITALS, then with your email. **You should see:** all three work.
  2. Try a wrong password, then a User ID that does not exist. **You should see:** the same message both times: "That ID or password is not right. Check both and try again." (It never reveals which part was wrong.)
  3. Submit the form empty. **You should see:** messages saying what is missing.
  4. Open `/login?next=https://evil.example` and log in. **You should see:** you land on your Diary, never on the other site.
  5. Log out: from the user card in the side menu (laptop) or the **More** tab (phone). Then press the browser **Back** button. **You should see:** you stay on Log in; your diary is not shown.
  6. Log in as `demo_one` (or `demo1@example.test`) with the `PREVIEW_DEMO_PASSWORD` you set in Vercel. **You should see:** you are signed in.
- **Accept if:** all six behave as described.

### STORY-03.01 · NUT-19 18+ gate on date of birth

- **What it is:** sign-up asks for a date of birth, and only people aged 18 or over can create an account. Nothing about an under-18 person is saved, and the date of birth is never shown back or put in a web address.
- **How to validate (about 10 minutes):** work out the dates from today's date when you test. For example, on 16 Dec 2026, exactly 18 is 16 Dec 2008, and one day short is 17 Dec 2008.
  1. **H-01 under 18 blocked:** register with a date of birth one day short of 18. **You should see:** "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details." What you typed stays in the form. Then try to log in with that User ID: you get the "ID or password is not right" message, which proves nothing was saved.
  2. **H-03 exactly 18 accepted:** register with a new User ID and a date of birth exactly 18 years ago today. **You should see:** the account is created and the Diary opens.
  3. **Bad dates:** try a date in the future, a date in 1899, and an empty date. **You should see:** "Enter a valid date of birth." each time, and nothing saved.
  4. **H-02 phone date picker:** already passed.
  5. **Safari focus ring (D-036):** on a Mac or iPhone in Safari, press Tab to the Date of birth field on `/register`. **You should see:** a clear ring around it. This needs a preview built from `e3c4df7`; the current preview on `fa4ef99` does not have the fix yet.
- **Accept if:** under-18 is blocked with nothing saved, exactly 18 is accepted, and bad dates are rejected.

## Story by story

| Story                                                           | Decision (Accept / Change / Reject) | What you saw, and what you would like instead |
| --------------------------------------------------------------- | ----------------------------------- | --------------------------------------------- |
| STORY-01.01 · NUT-11 Project setup, CI, security headers        | ACCEPT                              |                                               |
| STORY-01.02 · NUT-12 Database, first migration, build           | ACCEPT                              |                                               |
| STORY-01.03 · NUT-13 Email transport and test mailbox           | ACCEPT                              |                                               |
| STORY-01.04 · NUT-14 Design tokens and base components          | ACCEPT                              |                                               |
| STORY-01.05 · NUT-15 Responsive app shell and empty Diary       | ACCEPT                              |                                               |
| STORY-01.06 · NUT-16 Four-width checks and accessibility basics | ACCEPT                              |                                               |
| STORY-02.01 · NUT-17 Create an account                          | ACCEPT                              |                                               |
| STORY-02.02 · NUT-18 Log in and log out                         | ACCEPT                              |                                               |
| STORY-03.01 · NUT-19 18+ gate on date of birth                  | ACCEPT                              |                                               |

## Decision wanted: input text size on phones (Q29)

| Question                                                                                                                                                    | Your answer (A or B) |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| A: inputs use 16 px text below 768 px only (fixes the iPhone zoom; breaks "type sizes never change with width" for inputs). B: keep 14 px, accept the zoom. | A                    |

## Owner checklist (C47, C48, C59)

| Item                                                                                                                                                                                                                  | Done? (yes / no) |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| C47 re-confirmed for the `fa4ef99` sync: Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for the monitor and only after C46; nothing in Production and no custom domain | YES              |
| Only I register on the preview, with test addresses only (D-032 (5))                                                                                                                                                  | YES              |
| The Production environment has no READY deployment                                                                                                                                                                    | YES              |
| `EMAIL_TRANSPORT=outbox` on Preview, no bypass, Shareable Link, Exception, custom domain or `release` branch (C59)                                                                                                    | YES              |
| `PREVIEW_DEMO_PASSWORD` set, at least 16 characters and unique (C48)                                                                                                                                                  | YES              |

## Checks only you can do

| Check                                                                                                  | Result (pass / fail / not done) | Notes (device, browser, what you saw)                                                   |
| ------------------------------------------------------------------------------------------------------ | ------------------------------- | --------------------------------------------------------------------------------------- |
| NUT-16 H-01 no sideways scroll                                                                         | Pass                            | Windows 11 Laptop                                                                       |
| NUT-16 H-02 dark mode error text                                                                       | Pass                            | Windows 11 Laptop                                                                       |
| NUT-16 H-03 screen reader (VoiceOver or NVDA)                                                          | Pass                            | Windows 11 Laptop                                                                       |
| NUT-16 H-04 reduce motion                                                                              | Pass                            | Windows 11 Laptop                                                                       |
| NUT-16 H-05 high contrast                                                                              | Pass (2026-12-15)               | Desktop browser, `localhost`, `master` `fa4ef99`                                        |
| Safari (Mac or iPhone): Tab to Date of birth on `/register`, a clear focus ring shows (D-036, DEF-026) | Pass                            | iPhone                                                                                  |
| NUT-19 H-01 under 18 blocked, no account                                                               | Pass                            | Windows 11 Laptop                                                                       |
| NUT-19 H-02 phone date picker                                                                          | Pass (2026-12-15)               | Real phone over Wi-Fi, local build of `master` `fa4ef99`; model and system not recorded |
| NUT-19 H-03 exactly 18 today accepted                                                                  | Pass                            | Windows 11 Laptop                                                                       |

## C23 hosted checks (from your Vercel dashboard)

| Item                                                                                                                            | What you saw                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H-01 log order (`prisma migrate deploy`, `prisma db seed`, then the Next.js build; no password or connection string in the log) | Same as described                                                                                                                                                                                                                   |
| "Generated Prisma Client" appears in the install part of the log                                                                | Yes                                                                                                                                                                                                                                 |
| Refusal message text from the first build that ran as Production                                                                | Error: [NEXT_NO_VERSION] No Next.js version detected. Make sure your package.json has "next" in either "dependencies" or "devDependencies". Also check your Root Directory setting matches the directory of your package.json file. |
| C19: does the 308 answer for `/abc/` carry a `Strict-Transport-Security` line?                                                  | Yes                                                                                                                                                                                                                                 |
| "Automatically expose System Environment Variables" is on                                                                       | Yes                                                                                                                                                                                                                                 |

## Problems found

None

## New ideas or changed priorities

None

## Anything else

None

---

## Triage (product-owner, 2026-12-15)

Customer decision: **APPROVED**, all 9 stories ACCEPT (Customer-accepted on the board), no defects, no new ideas.

| # | Item | Class | Action | ID / owner |
|---|------|-------|--------|-----------|
| 1 | Q29 = A: 16 px input text below 768 px | **Change request** | New story STORY-01.10 in Sprint 2 (draft ACs in `docs/05-backlog/pending-story-notes.md`), waits for the ux-expert spec (UX §7 exception to "type sizes never change with width") | CR-S1-01 · STORY-01.10 · scrum-master creates in Jira, ux-expert spec |
| 2 | Problems found: none | none | n/a | n/a |
| 3 | New ideas: none | none | n/a | n/a |
| 4 | Known gap accepted by the customer: fields not announced as "required" (NUT-107, NUT-108) | Existing backlog item | Sprint 2, rank 3 (G8 blocker, C60) | NUT-107 |
| 5 | Pending security conditions carried (not customer feedback) | Existing | NUT-97 throttles (C48, C49), NUT-98 outbox hardening (C45, C42, C46): Sprint 2 ranks 1 and 2 | NUT-97, NUT-98 |
| 6 | C23 answer "refusal message text" | **Observation for QA and master, not a customer defect** | The text recorded is `[NEXT_NO_VERSION] No Next.js version detected ... Root Directory`, not the `vercel-build` guard line (`vercel-build refuses to run when VERCEL_ENV is production`) that NUT-12 AC-4 expects. The Production build failed before reaching the guard. HS-4 still held (nothing READY in Production), but AC-4's wording is not evidenced on the hosted build. Ask Santhosh to check the Production Root Directory setting, and QA to record whether the guard text can still be shown | qa-engineer, master (C23 stays Open) |
| 7 | C23 "Automatically expose System Environment Variables" = Yes | Wording | Vercel's current name is "Enable access to System Environment Variables"; future packages use it (standing lines in `pending-story-notes.md`). Re-ask with the new name only if QA needs it for SEC-12 | product-owner (done in notes) |

Open for the Sprint 2 start: H3 (Resend), C54(a) tripwire (#82), OQ-ARCH-13 (Thu 17 Dec), C41 (Thu 17 Dec), C8 re-forecast (Thu 17 Dec), ux-expert spec for Q29.
