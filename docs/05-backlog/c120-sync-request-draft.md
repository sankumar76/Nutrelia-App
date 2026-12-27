# C120: next fork-sync request (draft)

**DRAFT, do not relay before PR #164 merges and M4 is green.**

Owner: product-owner (draft), orchestrator (relay). Source: `docs/00-governance/gate-log.md` D-084 ruling 9 (a) to (g),
with the D-081 and D-083 standing checks and D-082 (C113).

## Fill in before relay (not part of the message)

| # | Item | State on 2026-12-27 |
|---|------|---------------------|
| 1 | Synced range: `git log 01f4dcf..origin/master`, and the new `master` commit (`<NEW>` below) | `origin/master` is still `01f4dcf`. PR #164 (head `5e5d587`) is open |
| 2 | Migrations in the range: `git diff --stat 01f4dcf origin/master -- prisma/migrations` | None today. PR #164 changes no migration. If one is in the range, use step 9B |
| 3 | New environment variables needed by anything in the range | None known. PR #164 changes only `src/app/globals.css` |
| 4 | C113 scope | PR #164 changes only the touch media query (and its comment), so C1 step 3 is enough (D-082). C2 passed on `01f4dcf`, so it is not repeated |
| 5 | If no sync request is sent before Wed 13 Jan | Text B goes with the H6b request instead (D-084 ruling 6) |

## Keep for a later request (not part of C120)

C76 (NUT-258) is not in this sync. **C124** (D-085 (7); product-owner drafts, orchestrator relays): the **first
fork-sync request that carries NUT-258** must have this line in its pre-sync part, before the purge reaches the preview
(PRD v0.16 A-17; NUT-258 comment 16040):

> Santhosh, before you sync: this version deletes any account on the test version that never confirmed its email and was made more than 7 days ago, including test accounts you made earlier. You can sign up again with the same test address and confirm it; demo accounts are not affected. If there is an account you must keep, do not sync and tell the team.

**Stop rule (C124):** if Santhosh names an account to keep, there is no sync until the A-17 fallback criterion is added
to NUT-258.

Before relaying C120, check that the synced range (row 1) does not include NUT-258. If it does, add the line above to
the "Before the sync" part.

---

## Message to relay

**Santhosh, one fork sync and a few short checks, about 30 minutes in one sitting**

This brings the tablet text-size fix to the test version. New changes: `<commits from git>`. Database changes: `<none / names>`.

**Always**
- Never delete a Canceled or Error deployment.
- Never Promote. No Create Deployment or Redeploy.
- Never push to, unlock or build `release`.
- Never reveal, copy or send a variable value, a connection string, a password or the preview's web address.
- If anything looks different from what is written here, stop, change nothing and tell the team.

### Before the sync

Look at names and states only.

1. Vercel > project `nutrelia` > **Settings > Environments > Production > Branch Tracking**, after a reload: it says `release`.
2. **Settings > Build and Deployment > Ignored Build Step**: it says "Only build pre-production".
3. GitHub, your fork's **Branches**: `release` is listed at `23556ab` with the lock icon.
4. Vercel > **Deployments**, filtered to Production: none is Ready.
5. **Settings > Environment Variables**, after a reload:
   - the variables the build needs are there for Preview, including `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `RATE_LIMIT_HMAC_SECRET` and `DEV_PAGES_KEY`;
   - `EMAIL_TRANSPORT` is still `outbox`;
   - no variable name starts with `SENTRY_`;
   - **no variable shows Production**.
6. Please tick again:
   - Vercel Authentication is on.
   - There are no Shareable Links and no Protection Exceptions.
   - Any automation bypass is for the uptime monitor only.
   - The preview stays behind Vercel Authentication (login and password reset too), and its address is not shared.
7. Once only:

> **A. Before the sync, once: the Preview made after the Neon change**
> Vercel > project `nutrelia` > **Deployments**. Find the Preview at commit `01f4dcf` that appeared after the Neon connection was saved (the newest `01f4dcf` Preview). Note its state only: Ready, Canceled or Error. Ready or Canceled: go on. Error: do not sync, copy nothing from its log, and tell the team. Do not open, redeploy, promote or delete it.

### The sync

8. On GitHub, open your fork's main page with **`master`** selected. Click **Sync fork > Update branch**, **once**. Do nothing else. In Vercel, open **Deployments** and wait until the new deployment stops (about 5 minutes).

### After the sync

9. The new deployment must be a **Preview**, **Ready**, at commit `<NEW>`, and Production must have no Ready entry. Then:
   - **Preview, Error,** and the log lists a missing database variable: stop, change nothing and tell the team.
   - **Preview, Error,** any other reason: copy only the lines starting `vercel-build` and send them. Do not try again.
   - **Preview, Ready, another commit:** stop and tell us the commit.
   - **Any Production entry:** Canceled: leave it, stop and tell us. Error: copy the line starting `vercel-build refuses`, stop and tell us. Ready: note its time and commit, remove it at once, and tell us.
   - **Nothing new after 10 minutes:** tell us, and click nothing.
10. Once only: open the new preview with `/api/health` at the end. It must show `{"status":"ok","db":"ok"}`.
11. Database line in the build log. **Use one of these two (the team deletes the other before sending):**
    - **9A, no database change in this sync:** open the new Preview's **Build Logs**. Pass: it says "No pending migrations to apply" and the build succeeded. Do not Redeploy to test it.
    - **9B, this sync has a database change:** Neon console, project `nutrelia-preview`, branch `preview/master`, **Tables**, `_prisma_migrations`. Pass: `<count>` rows, every row has a value in `finished_at`, `rolled_back_at` is empty in every row, and the newest `migration_name` ends with `<name>`. The "No pending migrations" check moves to the next sync with no database change.

### Pooled connection recheck

Do this in the same sitting, only after steps 9 and 10 pass.

> **B. Pooled connection recheck (about 10 minutes; in the same sitting, only after the after-sync check shows the new Preview Ready and `/api/health` showing `{"status":"ok","db":"ok"}`)**
> 1. Neon console, project `nutrelia-preview`. In the branch menu at the top of the sidebar choose `preview/master`, then open **Monitoring**. In the **Compute** menu on the page keep the compute that is shown. Choose the last hour as the period. Keep this tab open.
> 2. Note the laptop clock time. The charts use UTC, which is India time minus 5 h 30 min (15:00 in India is 09:30 on the chart).
> 3. In a second tab (Chrome, signed in to Vercel), open the preview with `/api/health` at the end. Check that it shows `{"status":"ok","db":"ok"}`.
> 4. Press reload about every 15 seconds for 3 minutes (about 12 reloads). Every reload should show the same text. If one shows anything else, stop, change nothing and tell the team.
> 5. Go back to the Neon tab, wait 2 minutes, then click the page's **Refresh** button.
> 6. Look at **Pooler client connections** at the time noted in step 2 (as UTC) and the 3 minutes after it. Note one of: a line above 0; the message "There is no data to display at the moment"; or an empty chart. Then look at **Postgres connections count** for the same minutes and note whether it is above 0.
> 7. If both are empty, wait 10 more minutes, click **Refresh** once more and look again.
> 8. Do not open the SQL Editor or the Connect dialog, and do not change Sensitive. Send: the time noted in step 2 (India time), what step 6 showed for each of the two charts, whether step 7 was needed and what it showed, and whether every reload showed the same text.

### iPhone, held sideways (C113)

12. On the new preview, iPhone, Safari, with Page Zoom at 100 % (the "aA" menu). Turn the phone sideways and reload. You do not need to submit anything.
    - Open `/register` and tap each box in turn: User ID, Email, Date of birth, Password. Pass: the page never zooms in.
    - Open `/login` and tap both boxes. Pass: no zoom.
    - If you have Chrome for iOS, do the same there.

### What to send back (one message)

Names, states and numbers only. No values, no web address, no screenshots needed.

- **Before the sync:** steps 1 to 6 each OK or different (say which); step 7: Ready, Canceled or Error.
- **After the sync:** the deployment type, state and commit; whether any Production entry is Ready; what `/api/health` showed (ok or not).
- **Database line:** 9A Pass or Fail, or 9B row count and Pass or Fail.
- **Recheck B:** what its step 8 lists.
- **iPhone:** Pass or Fail for each browser, with the iPhone model, iOS version and browser. On a Fail, say which page and which box.
