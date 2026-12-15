# Customer Feedback — Sprint 1

> Please fill in this form after trying the sprint build. Plain language is perfect.
> Save it as `docs/08-sprint-reviews/sprint-01-feedback.md` (or send it to the delivery lead), or reply on Jira NUT-1 starting with **APPROVED** or **CHANGES:**.
> Please reply by **Fri 18 Dec 2026**. The review package is `docs/08-sprint-reviews/sprint-01-review.md`.

| Field | Value |
|-------|-------|
| Reviewed by | Santhosh, business sponsor |
| Date | <<YYYY-MM-DD>> |
| **Overall decision** | **APPROVED** / **CHANGES** |

## Story by story

| Story | Decision (Accept / Change / Reject) | What you saw, and what you would like instead |
|-------|-------------------------------------|-----------------------------------------------|
| STORY-01.01 · NUT-11 Project setup, CI, security headers | | |
| STORY-01.02 · NUT-12 Database, first migration, build | | |
| STORY-01.03 · NUT-13 Email transport and test mailbox | | |
| STORY-01.04 · NUT-14 Design tokens and base components | | |
| STORY-01.05 · NUT-15 Responsive app shell and empty Diary | | |
| STORY-01.06 · NUT-16 Four-width checks and accessibility basics | | |
| STORY-02.01 · NUT-17 Create an account | | |
| STORY-02.02 · NUT-18 Log in and log out | | |
| STORY-03.01 · NUT-19 18+ gate on date of birth | | |

## Decision wanted: input text size on phones (Q29)

| Question | Your answer (A or B) |
|----------|----------------------|
| A: inputs use 16 px text below 768 px only (fixes the iPhone zoom; breaks "type sizes never change with width" for inputs). B: keep 14 px, accept the zoom. | |

## Owner checklist (C47, C48, C59)

| Item | Done? (yes / no) |
|------|------------------|
| C47 re-confirmed for the `fa4ef99` sync: Vercel Authentication on; no Shareable Links or Protection Exceptions; automation bypass only for the monitor and only after C46; nothing in Production and no custom domain | |
| Only I register on the preview, with test addresses only (D-032 (5)) | |
| The Production environment has no READY deployment | |
| `EMAIL_TRANSPORT=outbox` on Preview, no bypass, Shareable Link, Exception, custom domain or `release` branch (C59) | |
| `PREVIEW_DEMO_PASSWORD` set, at least 16 characters and unique (C48) | |

## Checks only you can do

| Check | Result (pass / fail / not done) | Notes (device, browser, what you saw) |
|-------|---------------------------------|----------------------------------------|
| NUT-16 H-01 no sideways scroll | | |
| NUT-16 H-02 dark mode error text | | |
| NUT-16 H-03 screen reader (VoiceOver or NVDA) | | |
| NUT-16 H-04 reduce motion | | |
| NUT-16 H-05 high contrast | Pass (2026-12-15) | Desktop browser, `localhost`, `master` `fa4ef99` |
| Safari (Mac or iPhone): Tab to Date of birth on `/register`, a clear focus ring shows (D-036, DEF-026) | | |
| NUT-19 H-01 under 18 blocked, no account | | |
| NUT-19 H-02 phone date picker | Pass (2026-12-15) | Real phone over Wi-Fi, local build of `master` `fa4ef99`; model and system not recorded |
| NUT-19 H-03 exactly 18 today accepted | | |

## C23 hosted checks (from your Vercel dashboard)

| Item | What you saw |
|------|--------------|
| H-01 log order (`prisma migrate deploy`, `prisma db seed`, then the Next.js build; no password or connection string in the log) | |
| "Generated Prisma Client" appears in the install part of the log | |
| Refusal message text from the first build that ran as Production | |
| C19: does the 308 answer for `/abc/` carry a `Strict-Transport-Security` line? | |
| "Automatically expose System Environment Variables" is on | |

## Problems found
<<Anything that did not work. Steps you took, what you expected, what happened. Screenshots welcome (no real personal data).>>

## New ideas or changed priorities
<<Anything you would like added or changed in later sprints, most important first.>>

## Anything else
<<Free text.>>
