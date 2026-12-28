# Sprint NN Review — <<Product name>>

| Field | Value |
|-------|-------|
| Sprint | NN · <<start date>> → <<end date>> |
| Sprint goal | <<one sentence of customer value>> |
| Build to try | Branch `sprint/NN` · commit <<sha>> · preview link: <<URL or "run locally, see below">> |
| Prepared by | product-owner (with qa-engineer evidence) |
| Reviewers | <<CUSTOMER_REVIEWERS>> |
| Please reply by | <<date>> |

---

## Part A — For the customer

### What is new in this sprint
<<2–5 plain-language bullets: what you can now do that you could not before.>>

### How to try it
<<Either the preview link, or numbered steps to run the sprint build on a computer: install,
start command, address to open, test user names (never real passwords — say where to get them).>>

<<If the preview needs a fork sync: syncs are allowed one at a time, only when the orchestrator asks (D-081 ruling 1). Before each sync, list the pre-sync checks for the customer by name, never by value (Branch Tracking, Ignored Build Step, `release` locked, no READY Production entry, Preview variables present). After each sync, say the new deployment must be a Preview and Production must show no READY entry. Until G8, also list this pre-sync check: in Settings > Environment Variables, after a reload, no variable shows Production (D-083). For the first sync after the D-083 Part 1 fix only, add once: the new Preview is Ready and `/api/health` answers `db ok`. Agents never deploy; the sync and the settings are the customer's.>>

### What to check
For each story, follow the steps and tick what you see.

| Story | Try this | You should see | OK? |
|-------|----------|----------------|-----|
| STORY-NN.MM <<title>> | <<simple steps from AC-1>> | <<expected result>> | ☐ |

### Known issues and limits
<<What is not finished or not perfect yet, and when it will be.>>

### How to give feedback
Fill in `docs/08-sprint-reviews/sprint-NN-feedback.md` (or the copy you were sent), or reply on
the review issue/ticket starting with **APPROVED** or **CHANGES:**. The team starts the next
sprint after your answer.

---

## Part B — Evidence (for the delivery lead)

| Story | Reviews (std / qual / perf / sec) | QA result | Defects open |
|-------|-----------------------------------|-----------|--------------|

- Sprint regression on `sprint/NN`: <<command → result>>
- Internal sprint review (product-owner): sprint goal met? <<yes / partly / no — why>>
- Gate log references: <<links>>
