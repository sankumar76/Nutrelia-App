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
