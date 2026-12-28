# UX Specification: Nutrelia v1 (early preview)

| Field | Value |
|-------|-------|
| Version | 0.9.16 (2026-12-27, documents built copy, no behaviour, token or AC change: 4.8.2 gains the signed-in, not confirmed variant of "Send a new link" with the string `Auth.verification.sendNew.toOwn`, QLT-05 of NUT-117). Earlier: 0.9.15 (2026-12-27, rulings on QA-OQ-1 and QA-OQ-3 of NUT-117, no new string, token, AC or scope: 4.8.2 now says a reload of `/register` shows the empty Register form, and gains the "Link not checked" row for the link page's retry state). Earlier: 0.9.14 (2026-12-22, wording only, no behaviour, token or AC change: 4.7.2 field table no longer says the lock is per account; it says the visible lock is per spelling typed and per IP, as built by the C72 redesign (NUT-219 AC-9, NUT-244); 4.7.4 row "Visible per-spelling lock" updated to match). Earlier: 0.9.13 (2026-12-21, wording and additive, no look-and-feel change: 4.7.1 "Precedence with other errors" now follows the server order of NUT-98 AC-4 as ruled by the product owner (OQ-98-1, Jira NUT-98 comment 15534): Zod errors alone, or the preview message alone, never together; 4.7.1 "Testable" gains the two cases; new 4.7.4 writes the SCR-04 copy and rules for the silent per-account cap of the C72 lockout redesign (C93, SEC-12, D-057): the reply is the existing wrong-credentials text, no extra hint is allowed in it, and what the account owner sees is recorded; SCR-04 points to 4.7.4; no new string, token or AC). Earlier: 0.9.12 (2026-12-16, corrective and additive, from the NUT-115 review (STD-04, QLT-05): 4.6 and 4.6.1 now describe the built token approach (`field-text` utility, `--fs-input` 16 px below 768 px and 14 px from 768 px, 4 px landscape padding under `(pointer: coarse) and (max-height: 500px)`) instead of `text-base md:text-sm` and the 24 px line in a 40 px box; section 7 gains `--field-py`; new 4.6.2 decides that the ellipsis rule stays a UX rule and moves to a follow-up story; no change to any field size or box height). Earlier: 0.9.11 (2026-12-15, additive only: 4.9.4 gains the exact strings and states for the three SCR-05 steps (request form, neutral confirmation with its `RATE_LIMITED` text, new-password form with password rules and errors; routes and revocation of sessions per architecture 1.0.19); no new AC). Earlier: 0.9.10 (2026-12-15, additive only: new section 4.9 rules the unverified-email banner on the Diary (NUT-117), the health disclaimer and privacy consent checkboxes at sign-up and the privacy notice page SCR-32 (NUT-119, NUT-120; legal wording is PLACEHOLDER text), and the password-reset success without a toast (NUT-118, C29); SCR-02, SCR-05, SCR-09 and the screen inventory point to it; no new token, no new AC). Earlier: 0.9.9 (2026-12-15, additive only, follows architecture 1.0.18: 4.8.2 and new 4.8.3 close Q30 with option (c), an in-place "Change your email" step (New email, Password, User ID read-only) opened by "Wrong email? Change it"; the verified page "Go to my diary" branch is now built (an unverified user can sign in, OQ-1); the mail link carries the token in the URL fragment, so the link page has a short "Checking your link" state and the copy no longer says only the newest link works (several links can be live); no new AC). Earlier: 0.9.8 (2026-12-15, additive only: 4.6.1 rules the intended behaviour for iPhones in landscape (NUT-115 AC-8): no focus zoom on a phone in either orientation, one extra media condition on `--fs-input`; 4.5 R-1 gains an axe row (NUT-107 AC-5): `aria-required` stays on every required input, axe-core 4.14.1 reports nothing on `type=date` or `type=password`, and what the developer does if a later axe disagrees). Earlier: 0.9.7 (2026-12-15, additive only: new section 4.8 rules NUT-116 (the root error page reuses the four strings of `error-page.en.json`; the request ID is never shown) and NUT-117 (SCR-03 Check email, verified, expired-link and send-a-new-link copy, "Open my email app" removed, 60 s cooldown, rate-limit text, test-mailbox note, Wrong email? Go back); one line depends on OQ-1; no new AC; new open question Q30). Earlier: 0.9.6 (2026-12-15, additive only: 4.7.2 and 4.7.3 gain the focus rule for mouse and keyboard, the Show password toggle while locked, and re-hiding a shown password after a sign-up refusal; answers NUT-97 QLT-08, QLT-05 and QLT-06; no new AC). Earlier: 0.9.5 (2026-12-15, additive only: 4.7.2 gains a field-by-field table for the locked log-in state and the not-locked Register refusal, answering QA-OQ-5 of NUT-97 (User ID stays editable; clarifies AC-1 and AC-15, no new AC). Earlier: 0.9.4 (2026-12-15, additive only: new section 4.7 settles Sprint 2 inputs: the preview sign-up message for a non-test email address (NUT-98 AC-4), the interim target of the locked-state "Reset my password" (NUT-97) and the sign-up throttle refusal text with the retired library-limiter row (NUT-97 AC-15); SCR-02 and SCR-04 point to it; no look-and-feel change; see change log). Earlier: 0.9.3 (2026-12-15, additive only: new section 4.6 records the delivery lead's Q29 decision, Option A: text inside form fields is 16 px below 768 px only and stays 14 px from 768 px; the "type sizes never change with width" rule in 4.1 and principle 5 carry this one exception; new token `--fs-input` in section 7; risk row in section 10; Q29 closed in section 11; no other look-and-feel change; see change log). Earlier: 0.9.2 (2026-12-14, additive only: section 4.5 required-field convention and press-focus). Earlier: 0.9.1 (2026-12-13, merge only, no content change: union of 0.9 from `master` (NUT-15 and Sprint 1 rulings) and 0.7.2 from PR #31 (toast look and toast focus ring); see change log). Earlier: 0.9 (2026-12-11, additive and one corrective copy fix, no look-and-feel change: new section 4.4 with the Sprint 1 rulings for NUT-17, NUT-18, NUT-19 and NUT-16 (Log out in the rail, page titles, signed-in visitor, links between Log in and Register, `/more` at 768 px and wider, error copy and focus, the under-18 block precedence, reduced motion and the button spinner); tooltip rule added to 4.3; SCR-02, SCR-04, SCR-27 and section 8 Motion aligned; see change log). Earlier: 0.8 (2026-12-11, additive only, no look-and-feel change: new section 4.3 with the app shell details ruled for NUT-15 (menu push, no keyboard shortcut or drag rail, header, bottom-bar tokens, page titles, test-version banner, initials); sections 4.1, 8 and 9.1 row 14 aligned; see change log). Earlier: 0.7.2 (2026-12-05, corrective only, no look-and-feel change: toast surface, font, radius and the focus ring on toast elements written down in sections 7 and 8; NUT-14 review findings QLT-01, QLT-02, QLT-11). Earlier: 0.7.1 (2026-12-04, corrective only, no look-and-feel change: tokens `--on-error`, `--calories` and the dark shadow added to section 7 as drawn in the approved wireframe; breakpoint, toast, logo glow and button-size clarifications; section 8 contrast figures corrected; one proposal recorded as Q29; see change log, GitHub issue 21). Earlier: 0.7 (2026-12-03, additive only, no redesign: designs the TGT-07 safety-rule states in section 6.T and annotates SCR-06, 07, 20, 21 (consistency finding F-01); adds the missing FR IDs to section 9 and acknowledges architecture section 12 rows 10, 11, 13, 14, 15 in section 9.1 (F-02, F-03); change log at the end. Earlier: 0.6 (round 5 after the delivery lead's decisions of 2026-11-19: palette B "Calm Teal" everywhere, light slate side menu with a solid teal Add food button that first asks which meal, merge confirmation in the MyFitnessPal import, 30-day grace period for account deletion, admin tools drawn, recipes in v1, Settings > Diary column chooser. Round 4 before it: designed side menu, unmistakable table headers, full-width three-line food rows. Round 3: smaller type scale, single-line tables, day summary at the bottom, full-page Add food) |
| Owner | ux-expert |
| Status | Draft for customer review. Not a gate decision. G1/G2 artefacts do not exist yet. |
| Inputs | `REQUIREMENTS.md` v1.0 draft (de-facto PRD), `CLAUDE.md`, `docs/templates/ux-spec.md` |
| Visual reference | `docs/03-ux/wireframes/nutrelia-screens.html` (high-fidelity static mock-ups, open in a browser). Website (desktop) frames come first in every section; phone frames are kept collapsed under "Mobile version (for later review)". Responsive behaviour: section 4.1. |
| Decisions needed | `docs/03-ux/review-notes.md` (Q1 to Q28; Q24 to Q28 are new in round 5) |

Terminology follows REQUIREMENTS.md: Guest, User, Friend (viewer), Admin; Public / Personal food database; Diary; Meals are **Breakfast, Lunch, Snacks, Dinner**; "Targets" (not "goals") in the product, "Daily Goal" row only in the diary summary as the requirements name it (LOG-UI-07). Plain-language labels are used in the UI; the formal terms stay in this spec.

Assumptions used throughout (A-nn): see section 11.

---

## 1. Design Principles

1. **One obvious next step.** Every screen has exactly one primary button. Everything else is secondary, ghost or a link.
2. **Say what happened, in words.** Colour never carries meaning alone. Status, "over target" and data source are always written ("1 g over the 22 g limit", "USDA to Personal").
3. **Type like a person.** Free text is the main way in. The app shows what it understood and asks only when it must (LOG-07 to LOG-13).
4. **Safe by default, undoable.** Delete shows an Undo toast, not a confirm box (LOG-UI-04). Destructive account actions need a typed confirmation. Nothing is saved from a parse without a review step (LOG-13).
5. **Calm, readable, Indian-first.** Compact text (14 px body, 12 px small; reduced from 16/14 after review; text typed inside form fields is 16 px below 768 px, section 4.6), generous spacing, Indian foods and units (katori, bowl, piece) in every example, glass effects kept subtle so text always wins.

## 2. Personas & Key Tasks

Personas are derived from the roles in REQUIREMENTS.md section 2.4. No role is invented. The named sample people are placeholders. Persona traits (age, habits) are **assumptions** (A-01) to validate in the usability test.

| Persona | Role | Top tasks | Context of use |
|---------|------|-----------|----------------|
| **Priya S.** (new/regular tracker, 28, wants to lose weight steadily) | User | Register, set up profile and targets, log meals by typing, check calories left, copy a day, log a walk, check weight trend | Mostly phone browser/PWA, several times a day, quick sessions, often on 4G |
| **First-time non-technical user** (any age 18+) | Guest then User | Understand the product from the landing page, register without confusion, finish onboarding, log the first meal | First visit, low patience, no nutrition vocabulary |
| **Rohan K.** (friend/accountability partner) | Friend (viewer) | Accept request, view a shared diary read-only, react and comment, copy a meal | Phone or laptop, a few times a week |
| **Admin (owner / curator)** | Admin | Manage public foods, resolve duplicates, review user-submitted foods, run MyFitnessPal import, view import logs, manage users | Desktop, weekly sessions, data-heavy |

## 3. User Journeys

Each journey lists trigger, steps, recovery paths, success criteria and linked requirements. High-fidelity frames are in the HTML (section numbers in brackets).

### UJ-01 Join and get first targets  [HTML 1 to 5]
- **Persona / trigger:** First-time user opens the landing page.
- **Steps:** 1. Landing, tap "Create free account". 2. Register (User ID, email, date of birth, password, health disclaimer tick). 3. "Check your email" screen; open the link (24 h). 4. Onboarding steps 1 to 4 with progress bar. 5. Review and confirm targets. 6. Lands on the Diary with a first-time hint.
- **Recovery paths:** Safety rule (TGT-07): Lose is disabled with its reason, the advice banner shows, targets are maintenance, and a calorie figure below maintenance is refused with a plain message (6.T). User ID taken or reserved: inline message with how to fix. Under 18: friendly block, nothing stored (PROF-04). Password too common or weak: inline guidance. Verification link expired: "Send me a new link". Browser closed mid-onboarding: resume at the first incomplete step on next login. Unverified user can browse but cannot log food (banner on Diary).
- **Success criteria:** Targets shown within 2 minutes of starting (REQUIREMENTS section 14).
- **Linked FRs:** AUTH-01, 02, 03, 10; PROF-01, 03, 04; TGT-01, 02, 05.

### UJ-02 Log a meal by typing  [HTML 7, 8]
- **Trigger:** User wants to record Dinner.
- **Steps (full page, no pop-up):** 1. Diary: tap "Add food" under Dinner (goes straight to Dinner; the menu button and the page-level "Add food" first show the meal chooser, SCR-28), or type in the Dinner box and press "Check". 2. The page "Add food to Dinner - Wed, 18 Nov 2026" opens with the search box pre-filled with what was typed (`Chapathi-2, Dal 1 cup, paneer butter masala 1 katori`). 3. The list of typed items appears on the left (matched, please choose, not found); the live-filter results for the selected item fill the rest of the page (full width, no detail panel). 4. Edit the search or use the Source filter and tabs; the list updates after about 300 ms with a "Showing N of M foods" line. 5. Every result already shows its calories and nutrients; change Servings or Serving size on the row if needed (the numbers update live). 6. Single food: press the round + on the row (toast "Added Chapathi (whole wheat) x1 to Dinner. Undo", row shows "Added"), or tick several rows with "Select several" and press "Add N foods to Dinner". Several typed items: + on a row chooses that food for the selected item, then "Add N foods to Dinner" (final check page). 7. Back on the Diary, meal tables, subtotal and the bottom summary update.
- **Recovery paths:** Several matches: results list, choice remembered. External source chosen: copied to My Foods, then logged. No match anywhere or filters too narrow: "No foods match ... Clear filters or create a new food" with Create and Try another spelling. Unknown unit: ask grams once, remember. External source down: local results plus a calm notice (NFR-02). Over the daily goal: warning shown on the final check page, user may still save. Leaving mid-way: typed text kept as draft; "Back to diary" asks before discarding resolved items.
- **Success criteria:** `chapathi-2, Dal 1 cup` logs Chapathi x2 and Dal x1 cup in Title Case with correct nutrition.
- **Linked FRs:** LOG-07 to LOG-13, FDB-03, LOG-SRC-01 to 05, UI-CAP-01 to 03.

### UJ-03 Review today and adjust  [HTML 6, 7]
- **Steps:** Dashboard shows calories left; open Diary; edit quantity inline; delete an item and use Undo; add water; add a note; mark day complete.
- **Recovery:** Delete mistake: Undo for 5 s. Failed load: "We could not load your day" with Try again.
- **FRs:** LOG-01 to 06, LOG-UI-01 to 14, WAT-01 to 04, TGT-05.

### UJ-04 Pick another day / copy a day  [HTML 9, 10]
- **Steps:** Tap date, drill Year, Month, Day; or Quick tools, "Copy yesterday's Dinner"; or "Copy from another date" with whole-day or meal mapping and a plain summary before copying.
- **Recovery:** Source day empty: message "Nothing was logged on that day" and the copy button is disabled. Future dates open for planning, shown lighter.
- **FRs:** CAL-01 to 07, LOG-03, LOG-14, LOG-15, WAT-06.

### UJ-05 Find or create a food  [HTML 11, 12]
- **Steps:** Search a name (same live-filter page as UJ-02, opened from the Foods menu without a meal); results in one-line rows grouped Your foods, Nutrelia list, Other databases; narrow with tabs and the Source filter; add; or create a food with the nutrition-label editor; optionally suggest it to Nutrelia (review queue).
- **Recovery:** No results: create option. Calorie check mismatch: warning with fix text. Duplicate warning (admin must merge or rename).
- **FRs:** LOG-08, 10, 11, FDB-01 to 06, 09 to 11, NFR-01, NFR-02.

### UJ-06 Import foods from MyFitnessPal  [HTML 13]
- **Steps:** Foods, Import; upload PDF/HTML; preview with flags; fix or skip flagged rows; for every food already in My Foods choose "Merge with my ..." or "Keep both" (or "Merge all N"), Import stays off until every merge row has a choice; confirm; see result and the import log.
- **Recovery:** Unreadable file: plain explanation and how to get the right file. Day totals mismatch: warning, foods from that day flagged. Nothing merges automatically: each duplicate needs an explicit choice (Q11). Unparsable serving: user types the serving. Same food, two unit names: user chooses one.
- **FRs:** IMP-01 to 06, FDB-05.

### UJ-07 Log activity  [HTML 14]
- **Steps:** Activity tab, "Add activity", pick category, enter minutes and intensity, see estimated calories, optionally override, save; see calories burned feed the Diary and Dashboard.
- **FRs:** ACT-01 to 05, CAL-07.

### UJ-08 Connect with a friend  [HTML 15]
- **Steps:** Friends, Add; type exact User ID; "Send request". Friend sees it in Requests, Accept. Sharing defaults ON; either person can switch it Off per friend. Friend opens the diary read-only, likes or comments.
- **Recovery:** "No user found" is shown for any non-match, without hints. Rate limit reached: "Too many searches. Try again in an hour." Sharing turned off while viewing: permission-denied screen.
- **FRs:** SHR-01 to 09, LOG-16.

### UJ-09 Change profile, targets and security  [HTML 16]
- **Steps:** Settings tabs: Profile, Targets, Diary columns, Water, Sharing, Security, My data. Weight change triggers the targets-recalculation prompt. Choose diary columns (Calories fixed, up to 7). Export data; delete account with typed confirmation: the account is hidden at once and deleted after 30 days; logging back in during that time shows the "Deletion scheduled" banner with Cancel deletion or Continue (SCR-31).
- **FRs:** PROF fields, TGT-02, TGT-03, TGT-07, AUTH-05, AUTH-09, LOG-UI-02, WAT-02. **Recovery path (TGT-07):** a profile change that makes the safety rule apply while the saved goal is Lose is refused with a plain message and the user chooses Stay the same or Gain in the same form; targets saved below maintenance earlier show the notice in 6.T and are never changed silently.

### UJ-10 Recover a password  [HTML 4]
- **Steps:** Log in, "Forgot your password?", enter email, neutral confirmation, open link (30 min, once), choose new password. Other sessions signed out.
- **Recovery:** Expired or used link: "This link has expired", send a new one. Locked out after 5 failed logins: explanation and a reset shortcut.
- **FRs:** AUTH-04, 05, 06.

### UJ-11 Curate the public food database (Admin)  [HTML 18]
- **Steps:** Admin, Public Foods; add or edit with duplicate stop; Review Queue approve, merge or reject with a note; MFP Import to public list; check Import logs; manage Users; Bulk Upload (template, upload, check row errors, import); Duplicates (pairs with similarity %) then Merge (choose surviving values, audit note, confirm); Audit log (filter, before and after).
- **FRs:** ADM-01 to 04, FDB-05, 06, 10, IMP-05, 06.

### UJ-12 Track progress  [HTML 17]
- **Steps:** Progress tab: log weight, read weight trend, calories vs goal by day, water streak, weekly 150 active minutes.
- **FRs:** PROF-02, WAT-05, ACT-05.

### UJ-13 Make a recipe  [HTML 19]
- **Trigger:** The user cooks the same dish often and wants to log it as one food.
- **Steps:** 1. My Foods, "Create recipe". 2. Name it and say how many servings it makes. 3. Search ingredients with the same live search as Add food and press + on each (amount and unit are on the row). 4. Adjust amounts; the per-serving totals (calories, four macros, all seven diary columns) update live. 5. "Save recipe". 6. Later: Add food, tab Recipes, press + (change Servings first if needed); or open the recipe from My Foods and press "Add to diary" (meal chooser).
- **Recovery paths:** No ingredients or no name: Save is off with the reason. Wrong amount: edit on the row. Leaving mid-way: "You have changes that are not saved" guard. Deleting a recipe: dialog "Delete Veg Pulao? Past diary days keep their numbers."
- **Success criteria:** A five-ingredient recipe is saved in under 3 minutes and logged with one press afterwards.
- **Linked FRs:** FDB-12, FDB-09, LOG-08.

## 4. Information Architecture

```
Public (Guest)
  Landing  ->  Register  ->  Check email (Verify)  ->  Onboarding (4 steps)
           ->  Log in    ->  Forgot password -> Reset password
App (User)   [bottom tabs on phone: Home | Diary | Activity | Foods | More]
             [left sidebar on tablet/desktop: all items below]
  Home (Dashboard)
  Diary  (one day)   -> Meal chooser (menu or page-level Add food only) -> Add food (FULL PAGE: live search, items list, amount) -> Final check / Create food
                     -> Calendar picker (Year > Month > Day)
                     -> Copy from another date
                     -> Quick tools (copy yesterday, save as meal, clear meal)
  Activity           -> Add activity (cardio / strength / ...)
  Foods (My Foods)   -> Find a food, Create/Edit food, Create/Edit recipe (builder, detail), Import from MyFitnessPal
  Friends            -> Friends | Requests | Add;  Friend's diary (read-only)
  Progress           (More on phone)
  Settings           (More on phone) Profile | Targets | Diary | Water | Sharing | Security | My data
Admin (Admin only, separate "Admin" group in sidebar)
  Public Foods | Bulk Upload | MFP Import | Review Queue | Duplicates (-> Merge) | Users | Import logs | Audit log
```

- **Entry points:** Landing and Log in for guests; after login the user lands on Home (Dashboard). First login after onboarding lands on Diary with a hint.
- **Deep-link rules:** `/diary/YYYY-MM-DD`, `/diary/YYYY-MM-DD/add-food?meal=dinner&q=chapathi&source=nutrelia,indb&tab=all` (the search text, filters and tab live in the URL so Back, refresh and sharing keep the state), `/friends/<userId>/diary/YYYY-MM-DD`, `/foods`, `/foods/recipes/new`, `/foods/recipes/<id>`, `/settings/diary`, `/admin/bulk-upload`, `/admin/duplicates`, `/admin/duplicates/merge?a=..&b=..`, `/admin/audit`, `/foods/import`, `/admin/*`. Unauthenticated deep link: redirect to Log in, then back. A friend diary link without permission shows the permission-denied screen (SCR-24), never a 404 that reveals existence. Admin routes for non-admins show "You don't have access to this page" with a Home button.
- **Naming:** "Home" (Dashboard), "Foods" on phone and "My Foods" on desktop, "Add food" everywhere food is logged.
- **Phone navigation (Q2):** four primary tabs plus "More". REQUIREMENTS section 12.4 lists seven tabs; seven do not fit a 360 px bottom bar with readable labels.

## 4.1 Responsive rules

Decision (Santhosh): the site must be responsive on any device. Website (desktop) screens are reviewed first; the phone layouts are kept for later review. There are **no separate tablet mock-ups**: tablet widths use the same pages with the rules below.

| Rule | Detail |
|------|--------|
| Fluid, not stepped | Layouts stretch smoothly between widths. Columns use flexible grids (for example `grid-template-columns: 2fr 1fr` that collapses to one column), cards fill their column, content sits in a centred container with a maximum width of 1280 px on very wide screens. No fixed-width page layouts. Fixed sizes are allowed only for components (40 px website and 44 px phone tap targets, the 176 px ring, icon sizes). |
| Below 768 px (phone layout) | Single column. **Bottom navigation bar** with icons and labels (Home, Diary, Activity, Foods, More; Q2). Page padding 16 px. Diary tables become stacked one-line rows (LOG-UI-13). Only a slim "kcal left" bar is pinned at the top (LOG-UI-14); the full day summary is at the bottom, as a Nutrient / Totals / Goal / Remaining table. **Add food is a full screen, not a sheet.** The calendar and confirmation dialogs open as bottom sheets. |
| From 768 px (tablet width) | The bottom bar is replaced by a **collapsible left-hand menu**: shown as a 64 px icon rail (same light slate surface, labels in a tooltip, the Add food button becomes a round + icon), expandable to the full 224 px menu with a menu button (the expanded menu **pushes** the content and never overlays it, see 4.3). Page padding 24 px. Two-column pages (diary plus summary, dashboard plus right rail) stack the second column under the first until 1024 px. Dialogs are centred (max 560 to 860 px). |
| From 1024 px (full desktop layout) | Full left menu (224 px, expanded by default, the user's collapse choice is remembered). Two-column and three-card layouts as drawn in the website frames. Calendar and Quick tools open as dropdowns. |
| Typography and spacing | The four text sizes and the spacing scale never change with width. Only layout changes. **One exception (Q29, decided 2026-12-15, section 4.6):** the text a person types or sees inside a form field is 16 px below 768 px and 14 px from 768 px. Nothing else changes size with width. |
| Wide tables | Every table is wrapped in its own horizontal scroll box and every cell stays on one line (section 7, "Table rule"). Diary and My Foods show all columns from about 1100 px of content width; narrower, the table scrolls sideways inside its box (first column and meal name stay visible, A-17). The page itself never scrolls sideways. |
| Images and charts | Charts resize to their container and keep their text summary. |
| Orientation and zoom | Works in portrait and landscape and at 200% zoom without losing content or functions (WCAG reflow). |

**Test widths** for every screen before sign-off: **360, 768, 1024 and 1440 px**. Also check the widths just below each breakpoint (767 and 1023 px) for smooth stretching with no overlap or clipped text. Per-screen "Responsive" notes elsewhere in this spec that mention 360, 768 and 1280 should be read as phone, tablet width and full desktop; this section takes precedence.

## 4.2 Side navigation (website, every user and admin screen)

Round 4 replaced the plain list with a designed menu. Same structure on every website frame; the phone keeps its bottom bar (last row).

| Part | Specification |
|------|---------------|
| Surface | Light slate: `--nav-bg` #f1f5f9 (dark #0f172a) with a 1 px `--nav-border` line on its right edge. 224 px wide, full height of the app area. (Round 4's deep green gradient is gone.) |
| Text and icons | `--nav-text` #1e293b (13.4:1), icons 20 px, same colour. Group labels use `--nav-muted` #526277 (5.7:1), 12 px semibold, uppercase with letter spacing. Dark theme: #e2e8f0 and #9aa8bd on #0f172a, both above 7:1. |
| Logo | Logo mark and "Nutrelia" at the top, on the surface, in `--nav-text`. |
| Add food button | Directly under the logo: a **solid teal button** (`--nav-cta-bg` #0f766e, text `--nav-cta-text` #ffffff, 5.5:1; dark #2dd4bf with #042f2e), 40 px, + icon, hover `--brand-hover`. It is the app-wide menu control (`aria-haspopup="dialog"`) and **first opens the meal chooser** (SCR-28); it does not guess the meal (Q23c). **Relation to the one-primary rule:** the rule counts primary buttons in a page's content area. The menu button belongs to the app chrome, always sits in the same place and does the same thing as a page-level "Add food" (it opens the same chooser), so a page keeps its own single primary. On the Diary and Dashboard two teal "Add food" buttons are therefore visible; flagged as Q24. Not shown in the admin menu. There is no "on-dark" button style any more. |
| Groups | User menu: **Track** (Home, Diary, Activity, Progress), **Foods** (My Foods), **Social** (Friends). Admin menu: **Admin** (Public Foods, Bulk Upload, MFP Import, Review Queue with a count badge, Duplicates, Users, Import logs, Audit log). Each group is `role="group"` with an `aria-label`; the visible small-caps label is decorative for screen readers. |
| Item | 40 px high, 12 px side padding, 12 px gap between icon and label, 12 px radius, semibold. |
| Hover | Faint teal tint (`--row-hover`). |
| Active | White-teal pill (`--nav-active-bg` #d3efec, text `--nav-active-text` #0b4a45, 8.3:1) with a 4 px teal edge bar (`--nav-bar`) on its left; the link has `aria-current="page"`. Shown by fill, bar and text colour, not colour alone. |
| Focus | 3 px `--brand-ink` outline (offset 2 px), 5.5:1 on the slate surface. |
| User card | Pinned to the bottom, under a divider: avatar with initials ("PS"), name ("Priya S."), a muted "Signed in" line, then two small links side by side: **Settings** (shows the active pill and `aria-current` on Settings screens) and **Log out**. Links are 32 px high (above the 24 px minimum of 2.5.8). The admin card shows "Admin user" with **Back to app** and **Log out**. In the 64 px rail and in a collapsed menu the card shows only the avatar circle and Log out is not rendered until the menu is expanded (4.4). |
| shadcn/ui | Built from the `sidebar` block (SidebarHeader, SidebarGroup with SidebarGroupLabel, SidebarMenu and SidebarMenuButton with `isActive`, SidebarFooter for the user card), themed by mapping the `--sidebar-*` variables to the `--nav-*` tokens in section 7. The Add food button is a `Button` (default variant) with the nav CTA tokens; it opens a `Dialog`. |
| Phone bottom bar | Unchanged: five tabs (Home, Diary, Activity, Foods, More), icon above label. The active tab gets a brand-tinted pill (56 x 32 px, full radius) behind its icon and a brand-coloured label; inactive tabs keep a transparent pill so icons do not jump. Bar height 64 px. |

## 4.3 App shell details (rulings for NUT-15, added in 0.8)

Fills gaps in 4.1 and 4.2 for the first build of the shell. No new token and no new component; everything below uses the tokens of section 7 and the shadcn/ui `sidebar`, `tooltip` and `avatar` components.

| Topic | Ruling |
|-------|--------|
| Expanded menu at 768 to 1023 px (OQ-5c) | The 224 px menu **pushes** the content (the content area is then 544 px wide at 768 px). It does not overlay it. Reason: an overlay is a modal surface (focus trap, scrim, nonce for Radix styles) that 4.1 never draws, and the pages already cope with 544 px (two columns stack, tables scroll inside their own box). Focus stays on the menu button when it toggles. The animation is 200 ms ease-out and is off under `prefers-reduced-motion`. |
| State below 1024 px | In memory only: every load starts as the 64 px rail, and nothing is written to or read from the `sidebar_state` cookie. From 1024 px the cookie decides (AC-9). When the window crosses 1024 px the start state of the new width applies again (cookie value from 1024 px, rail below). |
| Keyboard shortcut and drag rail (OQ-7) | **Removed.** No Ctrl/Cmd+B shortcut (the shadcn key listener is not mounted) and no drag rail (`SidebarRail` is not rendered). Reasons: neither is in 4.2, a hidden shortcut cannot be discovered, it clashes with browser and editor shortcuts, and shadcn writes the cookie on every toggle, which would break the rule that the cookie is untouched below 1024 px. The menu button (Enter, Space) is the only control. A later shortcut is added here and in section 8 together. |
| Header landmark (OQ-6) | One `header` (role banner) in the content area, never inside `main`, 56 px high, background `--bg`, 1 px `--border` line below, not sticky in S1 (the slim "kcal left" bar of LOG-UI-14 makes it sticky in a later story, with scroll padding per section 8). **Below 768 px:** the logo mark and "Nutrelia" at the left (the side menu is not in the page, so the logo lives here). **From 768 px:** the menu button only, at the left (40 px square `ghost` Button with `size="icon"`, lucide `PanelLeft`, `aria-label` "Collapse menu" or "Expand menu", `aria-expanded`, `aria-controls` the menu, `Tooltip` with the same text). The logo then lives at the top of the side menu (mark only in the 64 px rail). The test-version banner is not a `header`. |
| Logo link | The logo (in the header or in the side menu, never both in the page) links to the Diary, the signed-in landing (A-ARCH-04). Accessible name "Nutrelia, go to Diary"; the mark is `aria-hidden`; no `aria-current`. |
| Bottom bar surface (OQ-6) | 64 px high plus the device bottom inset (`env(safe-area-inset-bottom)`), fixed to the bottom, background `--surface-solid` (not glass, so labels never sit on a moving background), 1 px `--border` line on top, no shadow. `main` gets bottom padding equal to the bar so nothing is hidden, and scroll padding so a focused control is not covered (2.4.11). |
| Bottom bar tab (OQ-6) | Icon 20 px above a 12 px label. Inactive: icon and label `--text-2` (7.6:1 on `--surface-solid`). Active: the 56 x 32 px pill is `--nav-active-bg` with the icon in `--nav-active-text` (8.3:1) and the label in `--brand-ink`, semibold (5.5:1); the active tab also has `aria-current="page"` (fill and weight, not colour alone). Dark theme uses the dark values of the same tokens. Inactive tabs keep a transparent pill. Focus: 3 px `--brand-ink` outline, offset 2 px, not clipped by the bar. Cell height 64 px (above the 44 px target). |
| One tab (OQ-6) | Tabs are equal cells (`flex: 1 1 0`, at most 120 px wide) centred as a group. With only Diary enabled the bar shows one centred cell, not a full-width target; tabs added by later stories share the width without a layout change. |
| Navigation names | Phone bar: `nav` named "Main". Side menu: `nav` named "Main". Only one of them is in the page at any width (the other is `display: none`, so it is not in the accessibility tree). |
| Page titles (OQ-4) | Pattern "{page} | Nutrelia", set through the metadata template, text in `en.json`. Diary: "Diary: 18 Nov 2026 | Nutrelia" (the date is included, written as in the H1, so each day is told apart when the title changes on route change, WCAG 2.4.2). Not found: "Page not found | Nutrelia". Error: "Something went wrong | Nutrelia". A page without its own title: "Nutrelia". |
| Test-version banner (OQ-8) | In the page flow above the shell (not fixed, not sticky; the shell uses the remaining height, nothing overlaps, no layout shift). Full width, background `--surface-2`, 1 px `--border` line below, padding 8 px 16 px (8 px 24 px from 768 px), 14 px text in `--text`, a 20 px lucide `Info` icon in `--warning` (decorative, `aria-hidden`). Copy: **"Test version"** (semibold) then " Use made-up names only. Please do not enter real health details." No close button, not a heading, **no `role="status"`** (it is static, present at load and never changes, so a live region adds nothing). It is a labelled landmark so no content sits outside a landmark: `<section aria-label="Test version">`. Size: one line and at most 48 px high from 768 px; at most three lines at 360 and 320 px; no sideways scroll. Shown only when `APP_ENV=preview`; it shows no environment name, version, host or commit. |
| Initials (OQ-9) | Split the name on space, `_`, `.` and `-`, ignore empty parts, take the first character of each of the first two parts in capitals; one part gives one letter; if nothing is left show "?". The avatar is decorative (`aria-hidden`) with the name written beside it. Examples: `priya_s` gives PS, `Priya S.` gives PS, `ab-cd` gives AC, `priya` gives P, `a b c` gives AB, a name of only separators gives ?. |
| Tooltips on menu items (NUT-15 QLT-05) | A menu item shows its Tooltip **only while its label is hidden**, that is, in the 64 px rail. When the menu is expanded the label is visible, so the tooltip never opens (not on hover, not on focus) and the link has no `aria-describedby`; otherwise a screen reader says the name twice. The menu button keeps its tooltip in both states because it has no visible text. |

## 4.4 Sprint 1 rulings for the sign-up, log-in and More screens (added in 0.9)

Fills gaps in SCR-02, SCR-04, SCR-27 and the shell for NUT-17, NUT-18, NUT-19 and NUT-16. No new token and no new component: Field, Input, Button, Alert and Link patterns from section 7 and the NUT-14 gallery. Where a ruling changes text that an earlier version gave, the new text wins.

| Topic | Ruling |
|-------|--------|
| Log out in the rail and a collapsed menu (NUT-18 AC-7) | **Confirmed: Log out shows only when the menu is expanded.** In the 64 px rail (768 to 1023 px, and from 1024 px when the saved state is collapsed) the user card is the avatar circle alone; the name stays as screen-reader-only text so the signed-in person is still named. Settings (S2) and Log out are **not rendered visibly**: use `hidden` (display none), never `sr-only`, opacity 0 or off-screen positioning, so they are absent from the accessibility tree and the tab order (no invisible focus stop, 2.4.7, 2.4.11). The user expands the menu with the menu button; the card then shows name, "Signed in" and **Log out** (32 px high, visible label, last stop in the menu's tab order, 3 px ring not clipped). Collapsing is done with the same button, so focus is already on it and stays there (4.3). If the window is resized across 1024 px while focus is on Log out, focus falls back to the page; no scripted focus move is added. Reasons: 4.2 pairs the link with the name; a Log out icon in the rail would need a tooltip (client JavaScript, `/diary` has about 1 KB of the 200 KB budget left, C31) and sits one mis-tap from the navigation icons; Log out is rare, and one extra press of the menu button is acceptable. Log out has no tooltip, no confirmation dialog and no toast (C29). It is a form that posts to the logout action. At every width from 768 px Log out is therefore reachable in at most two steps; below 768 px it is on More. |
| Page titles (NUT-17, NUT-18, 4.3 pattern) | "Create account | Nutrelia" (`/register`), "Log in | Nutrelia" (`/login`), "More | Nutrelia" (`/more`). Text in `en.json`. Each page has one H1 with the same words as the title's first part: "Create account", "Log in", "More". |
| Signed-in visitor on `/login` and `/register` | The server redirects to the safe `next` target if one is given and passes the same-origin check (NUT-18 AC-5), otherwise to `/diary`, before any form is rendered. No message, no flash of the form. Reason: A-ARCH-04 makes the Diary the signed-in landing in v1.0; "Home" in 4.1 arrives with the Dashboard. A person who wants a second account logs out first. A session cookie whose server session no longer exists counts as signed out and sees the form. The same rule later applies to Forgot password (SCR-05). |
| Landing after log in or sign-up in v1.0 | `/diary` (today). This replaces "Home (Dashboard)" in the 4.1 entry-point line until the Dashboard story ships. |
| Links between the two forms | Below the submit button, one text link, at least 40 px high from 768 px and 44 px below (target size, section 8), after the submit button in the tab order. `/register`: "Already have an account? **Log in**" to `/login`. `/login`: "New to Nutrelia? **Create an account**" to `/register`. The link carries no query (`next` is not forwarded to register). "Forgot password" joins the `/login` form in S2 (SCR-05). |
| `/more` at 768 px and wider (SCR-27) | The page **renders the same list at every width** (S1: Log out only). No redirect, so a bookmark, a deep link or a window resized on `/more` never bounces. At 768 px and wider the side menu is present, the bottom bar is not, More is not a side-menu item and nothing in the menu is `aria-current`. Log out is a button of 44 px height below 768 px and 40 px from 768 px (section 8). Friends, Progress, Settings and Admin appear only when their features exist. Empty-list states do not arise in S1 because Log out is always present. |
| Field messages: one text per field | An empty field shows the same message as an invalid one, except where noted. User ID: **"Use 3 to 20 letters, numbers or underscores."** (corrects 0.8, which omitted the underscore that the rule allows). Email: "Enter an email like name@example.com." Password: "Use at least 8 characters with a letter and a number." (empty, short, no letter or no number). Date of birth: "Enter a valid date of birth." Log in: "Enter your User ID or email." and "Enter your password." (NUT-18 AC-4). Password longer than 128 characters on Register: "Use 128 characters or fewer." |
| Over-length values on Log in | An identifier over 254 characters or a password over 128 characters shows the same wrong-credentials text as any failed log in: "That ID or password is not right. Check both and try again." It says nothing about accounts, and no hash is computed. |
| Too many requests (429) from the library limiter | **Retired in 0.9.4 (4.7.3): nothing produces it any more; Register and Log in use their own refusal texts.** Original ruling, kept for history: A form-level message in the same error summary (`role="alert"`, not a field error, never JSON, code or stack): **"Too many tries in a short time. Wait a few seconds and try again."** Same text on Register and Log in. No lock, no countdown, no disabled form: the button is enabled again at once. It names no seconds because the wait is the library's, not ours. The 15-minute lock text of SCR-04 stays for the S2 lockout (AUTH-06). |
| Server failure (500) | Error summary: **"Something went wrong on our side. Please try again in a moment."** No code, no blame. Values the user typed are kept (the password too, in client state only). |
| Focus after a failed submit | Field errors (empty, invalid, taken User ID or email-format errors): the first invalid field gets focus (global rule). Wrong credentials on Log in: the summary announces (`role="alert"`), the password is cleared, the User ID or email is kept, focus goes to the Password field. 429 and 500: the summary announces and focus stays on the submit button, which is enabled again. After a successful submit the browser navigates and the page H1 receives focus on client navigation (section 8). |
| Button while submitting (NUT-17 AC-10, NUT-18 AC-9) | The button is disabled, has `aria-busy="true"`, and its label changes to "Creating account..." (Register) or "Logging in..." (Log in) with the spinner icon before it. The label change, not the spinner, carries the meaning. The text is not announced as a live region. |
| Under-18 block (NUT-19 OQ-5, AC-2, AC-8) | **Precedence:** if the date of birth is a valid date that makes the person younger than 18, the block message is shown **alone**: no other field error appears or is announced in that submit (not the password, not a taken User ID or email), on the client and on the server (AC-6). If the date is empty, malformed, in the future or before 1900, the block does not apply and all field errors are shown together as usual, "Enter a valid date of birth." among them. **Wording** (verbatim, one sentence pair): "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details." **Place:** an Alert at the top of the form, above the first field (the same place as the error summary, never both at once), with an icon and text so colour is not the only cue, `role="alert"`, and it takes focus on submit (`tabIndex=-1`). The Date of birth field carries `aria-invalid="true"` and `aria-describedby` pointing at the Alert, and shows no second error text, so the message is read once. **Fixing a mistyped date:** the form stays on screen with User ID, Email, the date and the password kept (client state only; the server never returns them), and the show/hide toggle returns to hidden. Changing the date and submitting again re-runs the checks. No countdown, no lock, nothing is stored (NFR-04). |
| Date of birth field (NUT-19) | Order in the form: User ID, Email, **Date of birth**, Password (as the field table in SCR-02), so the tab order is skip link, User ID, Email, Date of birth, Password, show/hide, Create account, Log in link. Native `type="date"` with `autocomplete="bday"` (1.3.5), label above "Date of birth", visible hint ("FieldDescription") **"You must be 18 or older to join."** linked by `aria-describedby`. No `min` or `max` attribute: the server decides on its own clock (AS-SM-03). Typing or the picker both work; the field is at least 40 px high (44 px on phone). A typed full year must work in Chromium, Firefox and WebKit. |
| Reduced motion (NUT-16 AC-5, OQ-3) | **Strict reading confirmed: "0 or none".** Under `prefers-reduced-motion: reduce` every animation is `none` and every transition is `none` (computed duration 0s), and `scroll-behavior` is `auto`. The `0.01ms` idiom is **not** used in this project; `globals.css` already follows this rule (`animation: none; transition: none`) and stays as it is. Menu push, strength-meter fill, tooltip and dialog fades, skeleton shimmer, ring fill and count-up all switch off; the meter's width and text change at once. **Button spinner:** the spinning icon is not essential, because the changed label and `aria-busy` carry the state; under reduce it is a **static** icon (`motion-reduce:animate-none`, or covered by the global rule) beside the label. No exception for "essential motion" is granted in S1. Components must not wait for `animationend` or `transitionend` to finish a state change (they would never fire). |
| 16 px inputs below 768 px (NUT-17 OQ-7, Q29) | **Ruled: Option A, decided by the delivery lead on 2026-12-15.** Full rule, component list and acceptance criteria in section 4.6. Replaces the earlier "not ruled, inputs stay 14 px". |
| OQ-5c and OQ-7 of NUT-15 | **Confirmed unchanged** (already ruled in 0.8 section 4.3): the expanded menu pushes the content at 768 to 1023 px; there is no Ctrl/Cmd+B shortcut and no drag rail. |

## 4.5 Rulings on required-field marking and press-focus (C58, added in 0.9.2)

Closes condition C58 of the NUT-19 story gate (D-033): OBS-1 of the NUT-19 QA report and the DEF-021 side effect named in C50. No new token or component.

### R-1 Required fields (WCAG 2.2 SC 3.3.2, 1.3.1, 4.1.2)

| Topic | Ruling |
|-------|--------|
| Verdict | **Gap, ruled as a Minor deviation from this spec** (SCR-02 and SCR-04 field tables say Required = Yes; the built forms say it nowhere). Not a gate blocker for NUT-19, which is already conditionally accepted. |
| Convention (project-wide) | 1. Every required input carries **`aria-required="true"`**. Not native `required`: the forms are `noValidate` and our own messages (4.4) must stay the only validation UI, so native `required` would add nothing the user sees and could change `:required` styling and some screen-reader wording. 2. **When every field of a form is required** (Register, Log in, Forgot password, Reset password), one plain line of text sits above the first field: **"All fields are required."** It is a visible paragraph inside the form, in the normal text colour, not a live region, not an alert, not an asterisk. Text goes to `en.json`. 3. **When a form mixes required and optional fields** (onboarding, Create food, Add activity), no line and no asterisk: each **optional** field's label ends with "(optional)" (already the pattern in the Create food and Activity fields) and every required field still gets `aria-required="true"`. |
| Why not asterisks | An asterisk needs a legend to be understood, is announced as "star" by some readers, and adds noise to an all-required form. |
| Where | `aria-required` is set once, in the shared field components (`AuthTextField`, `PasswordField`; the same component family later for the disclaimer checkbox, which is a required `role="checkbox"` and accepts `aria-required`), driven by a `required` prop that defaults to true for auth forms. It is **not** set on the show/hide password button. The visible line is added once in each auth form, directly above the first field. When the error summary is shown it stays first in the DOM and the line follows it. |
| Empty-field messages | Unchanged (4.4: one text per field). They do not need the word "required"; the label, `aria-required` and the line carry that. |
| Tab order and focus | No change. The line is not focusable. |
| Tests | Unit: each required input has `aria-required="true"`, the show/hide button does not. E2E or axe: the line is present on `/register` and `/login`, not inside a live region. |
| axe and inputs with no ARIA role (NUT-107 AC-5, added in 0.9.8) | **No conflict today; the convention stands.** Checked on 2026-12-15 with the repo's axe-core 4.14.1 in Chromium on a fixture with `aria-required="true"` on `text`, `email`, `date` and `password` inputs (plus an optional date input as control): rules `aria-allowed-attr` and `aria-prohibited-attr` pass on all of them, no violation, no incomplete. The axe docs say the rule allows an attribute for a role's listed and global attributes, and for an element with no role only restricts it when the element's standard lists `allowedAriaAttrs`; `input` does not restrict it. **Rule for the developer:** (1) keep `aria-required="true"` on every required input, including `type=date` and `type=password`; never switch to native `required` and never drop it from only those two types. (2) NUT-107 AC-5 is met when the e2e axe run is clean on the pinned version. (3) If a later axe upgrade reports `aria-allowed-attr` on `type=date` or `type=password`, stop and raise it to ux-expert and the architect in the PR; do **not** disable the rule project-wide. The only accepted interim is a scoped exclusion of that one rule for those two selectors in `e2e/support/axe.ts`, with a comment and a follow-up issue, because the visible line "All fields are required." and the label already carry the information for every user. (4) ARIA in HTML lists no role for those two types, so an HTML validator (not axe) may warn; that is not a finding. Not verified here: how each screen reader announces `aria-required` on a password or date input; the human a11y pass records it. |

**Where it lands.** The check goes into the **NUT-16 registry** (the accessibility rule list) as a rule for every form: "each required input exposes `aria-required="true"`; an all-required form states it once in visible text". The **code change is a small follow-up** to the auth components (about 4 small edits plus 2 strings plus tests) and does not belong in NUT-16 unless NUT-16 already touches `src/components/auth/`. Recommendation to the scrum-master: raise it as a Sev-4 / Minor story or defect against STORY-02.01 / 03.01, `ux-spec 4.5 R-1`, scheduled in Sprint 1 after NUT-16 so the Sprint 1 review package shows the final form, with the **hard limit of G8** (it must not slip to Sprint 2 forms such as SCR-05 and the disclaimer checkbox, which must be built to this convention from the start).

### R-2 Keeping focus on press (`keepFocusOnPress`, DEF-019 and DEF-021 fix)

| Topic | Ruling |
|-------|--------|
| Verdict | **Acceptable UX and accessible. Confirmed.** C50's UX confirmation is given. |
| What the user sees | A mouse or touch press on **Create account** or on the **Log in** link no longer moves focus first, so the Password message does not appear and push the target away between press and release. The click still happens on release. The visible result is the one the person expected: the first click works. The keyboard is unchanged (Tab to the control gives it focus and its ring as before). |
| Side effects, all accepted | (a) **No mouse text selection or drag-to-select on the Log in link text**, and the link cannot be dragged as a link by mouse. Reasons: the text is 12 characters, nobody selects it, the link is reachable by keyboard and long-press menu, and a copy of the URL is available from the context menu (right click is not affected). (b) **Focus stays in the field the person was typing in** when they press the button; a blur message for that field is therefore shown only if the submit validates it, and a failed submit moves focus to the first invalid field (4.4, AC-2). (c) After a 429 or 500, **focus is placed on the submit button by code** (the button's ref), not by the press, so the 4.4 ruling "focus stays on the submit button" still holds. (d) Touch long-press and the context menu are not affected (only `mousedown` is cancelled). |
| Why it is accessible | **2.5.2 Pointer Cancellation:** the action runs on the up-event (`click`), nothing runs on the down-event and the user can still move away before release. **2.4.7 / 2.4.11 Focus visible and not obscured:** focus stays on a visible, ringed field, nothing is hidden. **3.2.1 On focus:** unchanged. **2.5.8 Target size:** unchanged (44 / 40 px). Screen readers and voice control activate a control with `click`, which is still delivered; the Dragon and VoiceOver "activate" actions are unaffected. The pattern does not change the accessibility tree. |
| Why not "reserve room for the message" instead | Reserving the room would leave a permanent empty gap under Password on a 360 px phone and would not help the next field that sits above a button. The press-cancel costs one line and is already shared. |
| Rules for reuse | Use `keepFocusOnPress` **only on buttons and links that sit below a field whose message appears on blur** and only through the shared helper. **Never** on inputs, selects, checkboxes, tabs or menu items (they need focus to work). A new form must first ask whether its messages can move a target; if not, do not use it. The /login page has no such link below the fields, so it needs nothing now. |
| Test | Keep the held-press tests (DEF-019, DEF-021) in the registry as the standing check for any form that shows messages on blur. |

### Follow-ups raised by this ruling
- developer / scrum-master: R-1 code change and strings, as above (story or defect, Sev-4, hard limit G8).
- NUT-16 (developer): add the R-1 rule to the accessibility registry; add the R-2 reuse rule next to the held-press tests.
- Section 8 "Forms" row already says "Visible label above every input"; this section adds the required convention. The next spec edit should add one sentence to that row (not done here to keep this change additive).

## 4.6 Input text size below 768 px (Q29, decided 2026-12-15, added in 0.9.3)

**Decision (Santhosh, delivery lead): Option A.** Text inside form fields is **16 px below 768 px** and **14 px from 768 px**. Reason: iOS Safari zooms the page when a field with text under 16 px gets focus; 16 px stops that without blocking pinch zoom (WCAG 1.4.4 stays met). The viewport meta must **not** contain `maximum-scale` or `user-scalable=no`. Same 768 px breakpoint as `--tap` and the bottom bar to side menu switch (4.1).

**Amended rule.** "The four text sizes never change with width" (4.1, principle 5) now has exactly one exception: the field text below. No other element, and no new size in the scale: 16 px is only the phone value of one new token, `--fs-input` (section 7).

| Topic | Ruling |
|-------|--------|
| Applies to (16 px below 768 px, 14 px from 768 px) | The **value text and the placeholder** of every control a person types or picks a value in: shadcn/ui `Input` (text, email, number, password, search, tel, url, `date`), `Textarea`, native `<select>` and the `Select` trigger, the search input inside `Command` / combobox / popover lists, `InputGroup` inputs (for example the password field with its show/hide button, the quantity fields), and any future shadcn/ui form control that shows typed or chosen text. In this repo today: SCR-02 Register (User ID, Email, **Date of birth**, Password), SCR-04 Log in (User ID or email, Password); from Sprint 2 on every form in section 6 (onboarding, Add food search and the amount and Serving size controls, Create food, Activity, Friends search, Settings, Admin). |
| Does not apply (unchanged) | Field **labels** (body 14 px, semibold as built), helper text and "(optional)" hints (12 px), error text (12 px), the "All fields are required." line (4.5 R-1, 14 px body), button text, checkbox, radio and switch labels, tabs, toast text, table cells, and the **option list** that opens from a Select (items stay 14 px, they are not a typing field and do not trigger zoom). Native `type="date"` and `<select>` on iOS are included in the 16 px rule because they also zoom. |
| Why the Select trigger is included | The Radix trigger is a button and does not zoom by itself. It is included so a Select that sits beside an Input in the same row never looks smaller than its neighbour. |
| Height and line height | **Box height does not change:** 44 px below 768 px (`--tap`) and 40 px from 768 px. Line height stays 1.5, so the text line is 24 px at 16 px (21 px at 14 px); it is vertically centred in the box. Vertical padding is not fixed: it comes from the token `--field-py` (section 7), 8 px (`--s2`) by default and 4 px (`--s1`) in landscape (4.6.1). At 8 px a 16 px field is 24 + 16 + 2 px border = 42 px (44 px when invalid), which fits the 44 px phone box and does not clip the text; it would not fit the 40 px box, which is why the landscape condition lowers the padding to 4 px (34 px of content). `Textarea` has no fixed height: its minimum height is rows x 24 px plus padding, so a 3-row Textarea is 9 px taller on phone than before; that is accepted and needs no layout change. The compact 28 px Servings and Serving size controls (SCR-10) exist from 768 px only (phone stacks them at 44 px), so they stay 14 px. |
| Width impact | 16 px text is about 14% wider than 14 px. Placeholders and long values stay on one line and never wrap or push the field wider (a Textarea wraps as usual); the ellipsis part of this rule is ruled in 4.6.2 and is not part of NUT-115. No label, hint or placeholder copy is shortened by this decision; if a placeholder is cut at 320 px, shorten the placeholder text and keep the label (hint text goes in the 12 px helper line, not the placeholder). Date of birth: "dd/mm/yyyy" fits at 320 px. |
| Where it is implemented | Once, in the shared field components, through the token `--fs-input` (section 7). As built, every shared field component carries one utility class, `field-text` (`src/app/globals.css`), which sets `font-size: var(--fs-input)`, line height 1.5 and `padding-block: var(--field-py)`. `--fs-input` is 16 px on `:root`, 14 px from 768 px (`min-width: 768px`), and 16 px again under `(pointer: coarse) and (max-height: 500px)` (4.6.1). The Tailwind pair `text-base md:text-sm` is **not** used: this repo maps both sizes to 14 px (NUT-115 OQ-6), so it would give 14 px at every width. The class is deliberately not named `text-*`, so `cn` does not read it as a colour and drop the real text colour. No per-screen override. A control built later gets the size by default. |
| Not affected | Colour and contrast, focus ring, tab order, error timing, 200% zoom and 320 px reflow (still no sideways scroll), dark mode, reduced motion. |
| Interaction with required-field marking (NUT-107, NUT-108, 4.5 R-1) | **No conflict in behaviour, one overlap in files.** R-1 adds `aria-required="true"` and the visible line "All fields are required." in `AuthTextField`, `PasswordField` and the two auth forms; Q29 changes only font size in the base field components (`Input`, `Textarea`, `Select`). The line stays 14 px body at every width (it is not field text). Both stories touch the Register and Log in tests, so: build them in either order, but each story's tests must not assert the other's values, and the final Register and Log in checks run with both in place. The Sprint 1 limit still holds: NUT-107/108 block G8 (D-035); Q29 does not block G8 but must be done before the first Sprint 2 form with phone layout (NUT-17 forms already exist, so it lands as a fix to them). |

### Acceptance criteria for the Sprint 2 story (testable)

Proposed story title: "Form field text is 16 px below 768 px (Q29)". Screens in scope when built: SCR-02 and SCR-04; every later form adds the same checks through the shared components.

| ID | Criterion | How to verify |
|----|-----------|---------------|
| Q29-AC-1 | At viewport widths **360, 390 and 767 px**, the computed `font-size` of the value text of every in-scope control on `/register` (User ID, Email, Date of birth, Password) and `/login` (User ID or email, Password) is exactly **16px**. | Playwright `getComputedStyle(el).fontSize` per width, per browser project (Chromium, Firefox, WebKit). |
| Q29-AC-2 | At **768 and 1280 px** the same controls compute to exactly **14px**. 767 to 768 is the only switch point. | Same test, widths 767 and 768 side by side. |
| Q29-AC-3 | The placeholder of each text field follows the same size (`getComputedStyle(el, "::placeholder")` in Chromium; in Firefox and WebKit the input's own size is asserted). | Playwright. |
| Q29-AC-4 | A Select trigger and a native `<select>` (first one that exists; until then a unit test on the component) compute 16px below 768 px and 14px from 768 px; the opened option list stays 14px. | Unit test on the shared components, plus Playwright when a screen has one. |
| Q29-AC-5 | Labels, helper text, error text and the "All fields are required." line keep their current computed sizes (labels 14px, helper and error 12px, the line 14px) at 360, 767, 768 and 1280 px. | Playwright, same widths. |
| Q29-AC-6 | Control box height is unchanged: 44px below 768 px and 40px from 768 px (`getBoundingClientRect().height`); text is not clipped (`scrollHeight <= clientHeight`); no layout shift on focus. | Playwright at 360 and 1280; CLS check on focus. |
| Q29-AC-7 | The viewport meta contains neither `maximum-scale` nor `user-scalable=no`, and the page still scales to 200% (1.4.4). | Unit or e2e assertion on the rendered head; existing 200% zoom / 320 px reflow check stays green. |
| Q29-AC-8 | **No focus zoom on iPhone:** on a real iPhone in Safari, tapping each field on `/register` and `/login` does not zoom the page (`window.visualViewport.scale` stays 1 after focus), and the page does not need to be pinched back. | **Manual device check**, result recorded in the story and the sprint review checklist. Playwright WebKit with an iPhone profile does not reproduce the zoom, so it cannot replace this check; it may only assert AC-1 to AC-3. |
| Q29-AC-9 | The size is set in the shared components through `--fs-input` only; a grep of `src/` finds no per-screen `text-sm` / `text-base` override on a field. | Review check (reviewer-standards) and one unit test per shared component. |
| Q29-AC-10 | NUT-107/108 behaviour is unchanged by this story: each required input still has `aria-required="true"` and the visible line is present, not in a live region. | Existing R-1 tests stay green. |

### 4.6.1 iPhones in landscape (NUT-115 AC-8, QA open question OQ-2, added in 0.9.8)

QA found that an iPhone in landscape is 667 to 932 CSS px wide, so most current models are 768 px or wider there, get 14 px field text and still zoom on focus. The decision's own reason (4.6: stop iOS focus zoom without blocking pinch zoom) covers this case, so the intended behaviour is ruled here.

| Topic | Ruling |
|-------|--------|
| **Intended behaviour** | **No focus zoom on any phone, in portrait or landscape.** AC-8 is read that way: the human check covers both orientations, and a zoom in landscape is an AC-8 failure, not an open question. |
| How | One more condition on the same token, no new size: `--fs-input` is 16 px below 768 px **and** on a touch device whose viewport is short, `@media (pointer: coarse) and (max-height: 500px)`. Every current phone in landscape is at most 430 px high; tablets in landscape are 768 px high or more and keep 14 px (iPadOS Safari does not zoom on focus; this is the delivery lead's decision to confirm on the Sprint 2 device check), and a desktop window has a fine pointer, so it keeps 14 px at any height. In the same condition `--field-py` drops from 8 px to 4 px (`--s1`) so the box keeps its height. Written once in the stylesheet where `--fs-input` is defined, not per component. **Order matters:** this media block comes after the `min-width: 768px` block, because both set `--fs-input` on `:root` with the same specificity and the later one must win on a touch screen that is 768 px wide or more and at most 500 px high. |
| Unchanged | Control box height (44 px below 768 px, 40 px from 768 px, by width as in 4.1; in landscape the 4 px `--field-py` keeps the 24 px text line plus padding and border at 34 px, inside the 40 px box), labels, helper and error text, the 14 px rule at 768 and 1280 px in a normal window (AC-2), pinch zoom, no `maximum-scale`. |
| Acceptance criteria to add (product-owner words them into NUT-115) | **Q29-AC-11:** with a touch context (`isMobile`, `hasTouch`) at 844 x 390 and 932 x 430 (the new condition) and at 667 x 375 (the width rule), the in-scope controls compute `16px`. **Q29-AC-12:** at 1024 x 768 with touch, and at 768 x 1024 and 1280 x 800 with a mouse, they compute `14px` (so AC-2 holds). **AC-8 device script:** the landscape step becomes a pass criterion. |
| Note to the delivery lead | This widens Option A by one condition without changing its reason or any layout. If you prefer to keep the rule exactly as decided, the fallback is: landscape iPhones stay 14 px, AC-8 is limited to portrait, and the zoom in landscape is accepted as a known limit in the review package. Recommended: the one media condition. |

### 4.6.2 Ellipsis on long field values (NUT-115 review QLT-05, added in 0.9.12)

NUT-115 review finding QLT-05: the 4.6 "Width impact" row asked for an ellipsis on long values and placeholders, but the built `Input` has none, and this is not one of NUT-115 AC-1 to AC-12.

| Topic | Ruling |
|-------|--------|
| **Decision** | **The rule stays a UX rule, narrowed below, and it is delivered by a separate small follow-up story, not by NUT-115.** Reasons: a value cut off with no sign hides that more text exists (a long email looks like a different address); it is cheap (one declaration in the shared `field-text` utility); it is not a regression of NUT-115 (it was equally missing at 14 px) and not a defect against any of its ACs; growing the text 14 % makes it a little more likely, so it should not wait long. Not a G8 blocker for Sprint 2; suggested for Sprint 3 or the first free slot. |
| Narrowed scope | Single-line text controls (`Input` types text, email, search, tel, url, password; Select trigger; single-line `Command` input): value and placeholder end with an ellipsis when they do not fit and the control is not focused (browsers scroll the value with the caret when focused; that is correct). **Not** applied to `type="date"` (its segments cannot show an ellipsis: the check is that `dd/mm/yyyy` fits at 320 px with no horizontal cut), to `Textarea` (wraps), or to labels, helper and error text (these wrap and are never truncated, see 4.7.1). |
| Proposed acceptance criteria (product-owner words them) | **Q29-AC-13:** at 320 px, for Date of birth, `scrollWidth <= clientWidth`. **Q29-AC-14:** the computed `text-overflow` of each single-line text control and its placeholder is `ellipsis` (unit test on the shared components, one assertion per component, also checking that `text-foreground` survives `cn` next to `field-text`). **Q29-AC-15:** the full value is still available: the DOM keeps the whole value (no truncation by script) and a screen reader reads it whole. |
| Stays unchanged | Sizes, box heights, padding tokens, no label shortening (4.6: shorten only the placeholder text if it is cut at 320 px). |

## 4.7 Sprint 2 planning rulings: preview sign-up message and interim reset link (added in 0.9.4)

Settles two copy and behaviour inputs for NUT-98 (STORY-02.11, AC-4) and NUT-97 (STORY-02.05, AC-1). No new token or component: Field, Input, Alert and Button patterns of section 7. Where this section differs from the proposed wording in a story, this section wins.

### 4.7.1 Preview sign-up with a non-test email address (NUT-98 AC-4, D-030, A-ARCH-12)

| Topic | Ruling |
|-------|--------|
| **Final text (en.json, NFR-10)** | **"This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address."** Replaces the proposed "This is a test version of Nutrelia. Please use a test address such as name@example.com." Reasons: it says why (test version), names the one thing to do (use a test address, with the example), does not call the address wrong or invalid, and tells a person who typed a real address that it was not stored (true: AC-4 writes no row). It does not list the accepted domains, so the policy is not published in the UI. The key name is the developer's; the text is one plain string, no HTML. |
| Account enumeration | **Nothing is revealed.** The message depends only on the domain of the typed address (the C45 predicate), never on whether the address or any account exists. A registered and an unregistered address on the same domain get the same answer, status and timing class. The check runs before any lookup and any write, so it cannot be combined with a lookup to leak registration. Shown on the preview only; production, local and CI never show it (the predicate is not applied). The existing rule stays: an email that is already used gets the neutral text of SCR-02 and never names the account. |
| Place | A field error under the **Email** field (same pattern as other field errors: text below the input with an alert icon, `aria-invalid="true"` on the input, `aria-describedby` pointing at the message) and one entry in the form's error summary (`role="alert"`) that links to the field. Not a toast, not a form-level banner. |
| When | **On submit only.** The predicate and `APP_ENV` are server-side; the client does not pre-check on blur, so the preview domain rule is not in the client bundle and there is one function, not two. The blur message for a badly formed address ("Enter an email like name@example.com.") is unchanged and takes precedence: a malformed address gets the format message, not this one. |
| Precedence with other errors | **Ruled by the product owner (OQ-98-1, Jira NUT-98 comment 15534): the server order of AC-4 wins, so the preview message is never shown together with other field errors.** The under-18 block (4.4) still shows alone and wins over everything, and the throttle copy (4.7.3) still wins over this message. Apart from those two, one submit shows exactly one of these: (1) **Zod fails:** only the Zod errors show (one message per field, as in 4.4). The preview check has not run, so this message does not appear, even if the address is well formed and not a test address. (2) **Zod passes and the preview check refuses the address:** this message is the **only** error on the screen: the one Email field error and its one entry in the error summary, and no other field message (the later checks, such as common password or taken User ID, have not run). After the person fixes the address and submits again, the server order runs again from the start, so a later check can then show its own message, one step at a time. For a well-formed address on the preview, this is the only message the Email field can show. Server order is the architect's (Zod, throttle, preview address check, common-password, lookups, hash); UX asks that the preview check runs before any lookup, as AC-4 says. |
| Focus and values | The first invalid field takes focus (global rule), so a lone preview error focuses Email. All typed values are kept (password in client state only) and the show/hide toggle returns to hidden, as for the under-18 block. Fixing the address and submitting again re-runs all checks. |
| Throttle | A refused preview address still counts as a sign-up attempt that passed Zod validation (NUT-97 AC-9), so the message is not an unlimited probe. When throttled, the throttle copy (SCR-02 refused state) wins. |
| Not added | No permanent hint line under Email on the preview (a preview-only layout variant; the test-version banner of 4.3 already says it is a test version). No countdown, no lock, no disabled button. |
| Accessibility | Plain text, 4.5:1 on `--bg` and `--surface` in light and dark (same token as other field errors); announced once through the summary alert, not twice; wraps at 320 px and must not be clipped or truncated (it is the longest field message); text size follows 4.6. |
| Testable | e2e on the preview build: submit `name@gmail.com`, expect the exact string above under Email, `aria-invalid`, focus on Email, no navigation, no `app_user` row. Submit `name@example.com`: registration proceeds. Same input with `APP_ENV` not preview: no such message. Precedence (OQ-98-1): submit `name@gmail.com` with an invalid password (for example 3 characters): only the Zod error under Password shows, no Email message. Submit `name@gmail.com` with a valid password and every other field valid: only the preview message shows, and no other field has an error. Submit it with a date of birth under 18: only the under-18 block shows. |

### 4.7.2 Locked log-in state before the reset page exists (NUT-97 AC-1)

| Topic | Ruling |
|-------|--------|
| **Interim ruling** | **Until SCR-05 (STORY-02.04, route `/forgot-password`) is on `master`, the locked state shows the lock text only: no "Reset my password" button or link.** A button that leads to a 404, a disabled button that can never be enabled, or a mailto to a person's address are all worse than no button (a control that cannot do what its label says; a real address on a test preview). Nothing else on the form changes. |
| Locked text (unchanged, final) | "Too many tries. For your safety, log in is paused for 15 minutes." In the `role="alert"` Alert of SCR-04. Password input and Log in button disabled, with the Alert as the visible reason (global rule "Disabled"). No countdown. |
| What the user can do | Wait and try again; the form works again after the window passes. No sentence about reset is added, because nothing can be promised in the interim. |
| When 02.04 lands | STORY-02.04 adds, in one change, the "Reset my password" button inside the locked Alert (secondary Button, 44 px high below 768 px and 40 px from 768 px, label exactly "Reset my password", links to `/forgot-password`, last stop in the form's tab order) **and** the "Forgot your password?" link on the log-in form. Both arrive with the page, so no link exists before its target. The button stays usable while the fields are disabled (it is a link, not a form control). Add this to STORY-02.04's acceptance criteria. |
| Effect on NUT-97 AC-1 | Reword AC-1 to end: "...the SCR-04 locked state shows 'Too many tries. For your safety, log in is paused for 15 minutes.'; the password input and button are disabled. The 'Reset my password' button is added by STORY-02.04." Tests that assert the button belong to 02.04. This is a product-owner edit of the story, not a scope cut: the lock itself (AUTH-06) is complete. |
| Risk | 02.04 is first in the Sprint 2 cut order. If it moves to Sprint 3, a locked tester has no self-service reset for up to 15 minutes. Accepted for an invite-only preview with synthetic accounts; the lock clears by itself. Noted here, no new risk ID. |
| Accessibility | The locked Alert is announced once on render (`role="alert"`), not re-announced. Focus is not trapped. The user has just pressed Log in, so the button becomes disabled while focused: follow the focus-retention rule of 4.5 R-2 (use `aria-disabled` or move focus to the Alert) so focus is not lost to the page. Contrast 4.5:1, readable at 320 px, light and dark. |

**Field-by-field ruling for the locked state (answers QA-OQ-5; clarifies NUT-97 AC-1 and AC-15, adds no AC).** Where the story's UX line says "inputs and button disabled", AC-1 and this table win: only the password input and the Log in button are disabled.

| Element | Locked Log in (SCR-04) | Refused Register (4.7.3) |
|---------|------------------------|--------------------------|
| User ID or email field | **Editable.** Not `disabled`, not `readOnly`. Reasons: nothing is gained by freezing it (the visible lock is per spelling typed and per IP on the server, so the same spelling is refused again whatever the page shows, and a different spelling is judged on its own by the server, not by this page), a person who mistyped it can still correct it, and a disabled field hides the value from assistive technology and copy. Editing it does **not** clear the locked state. | Editable |
| Password input | **Disabled** (native `disabled`), value left as typed, not cleared. Reason is given by the Alert (never by the disabled look alone) and the input has `aria-describedby` pointing at the Alert. | Editable |
| Log in button | **Disabled in the accessible sense, but kept focusable:** `aria-disabled="true"` and the click and Enter are ignored (no request). Label unchanged, no spinner. `aria-describedby` points at the Alert. Playwright `toBeDisabled()` passes for `aria-disabled`; the unit or DOM check is `aria-disabled="true"`. | Create account button enabled at once (4.7.3) |
| Alert | `role="alert"`, rendered once, text of 4.7.2, not re-announced when focus moves. | Alert of 4.7.3 |
| Focus | **The rule depends on where focus is when the lock engages, not on how Log in was activated (QLT-08).** (1) Focus on the Log in button (Enter or Space on it, or a mouse click that did focus it): stays on the button. (2) Focus in the password input (Enter to submit, **or a mouse click on Log in**, because `keepFocusOnPress` of 4.5 R-2 stops the press from moving focus, so focus is still in the password input): moves to the User ID field, because a disabled input cannot keep focus. (3) Focus in the User ID field: stays. Focus is never dropped to the page and never moved to the Alert (that would read the text twice). A mouse click does **not** move focus to the button; DEF-019 wins over any wording that implied it. | Stays on Create account |
| Show password toggle (QLT-05) | **Disabled while locked** (native `disabled`, so out of the tab order and not clickable), and a password that was shown is **re-hidden** (input type `password`, toggle label back to "Show password") at the moment the lock engages, so the disabled input does not keep displaying the value. Enabled again, still hidden, on the next page load. | Enabled; hidden after a refusal (4.7.3) |
| Tab order | User ID, then (password and Show password toggle skipped while disabled), then Log in button (focusable), then links. Tab reaches the button so a keyboard user can read its disabled state and description. | Unchanged |
| Ending the lock | No timer and no countdown. The form works again when the page is loaded again (reload, or leaving and coming back); the server decides on the next submit. Typed values are not restored by the lock. | Not applicable, nothing is locked |
| Testable | e2e on all three engines after the 6th failed attempt: `#user-id` (or the field's label "User ID or email") is enabled, not read-only, accepts typing, and the locked Alert is still present afterwards; password input is disabled; Log in button has `aria-disabled="true"` and a click sends no request; both have `aria-describedby` equal to the Alert's id; Alert text equals the 4.7.2 string and `role="alert"` appears once; the Show password toggle is `disabled`, is skipped by Tab (order: User ID, Log in) and the password input has type `password` even if it was shown before the lock; after submit by Enter in the password input, `document.activeElement` is the User ID field; after a **mouse click** on Log in with focus in the password input, `document.activeElement` is also the User ID field (not the button); after Enter or Space on the focused button, it is the button; with focus in User ID, it stays there; axe clean in light and dark at 320 px. For Register, every field and the button are enabled after the refusal. |

### 4.7.3 Sign-up throttle refusal and the retired library-limiter row (NUT-97 AC-15, consistency G-3 and G-4)

| Topic | Ruling |
|-------|--------|
| **Final text (en.json, NFR-10)** | **"Too many sign-up attempts for now. We have not created an account. Please wait a while and try again."** Used for every `RATE_LIMITED` result of the register action, whichever key tripped (IP, email, User ID or the hosted daily cap). |
| Why no duration | The four keys have different windows (60 minutes for three, 24 hours for the hosted cap) and the answer must be identical for all of them (architecture section 8, AC-15). "A few seconds" is wrong for every key, and any number would be wrong for some. "A while" is true for all and promises nothing. |
| No enumeration, no limits shown | The text names no email, User ID or key, and does not say what was counted, how many tries are allowed, or which limit fired. Attackers learn nothing they would not learn from the refusal itself. A real person learns the one thing they need: nothing was created and waiting helps. `retryAfter` stays in the result for tests and the `Retry-After` header; it is **not** shown, no countdown, no minutes. |
| Place | Form-level Alert at the top of the form, the place of the error summary (never both at once), icon plus text, `role="alert"`. Not a field error and not a toast. |
| Behaviour | The form is not locked: the button is enabled again at once (the server decides, the client does not guess a wait). All typed values are kept (password in client state only). **After every server refusal of the register action (this one included), a password that was shown is re-hidden** (input type `password`, toggle label "Show password", `aria-pressed` false) and the value stays; no announcement for the re-hide (QLT-06). The user can show it again. Focus stays on the Create account button, which is enabled again, as for 429 and 500 in 4.4; the Alert announces once. |
| Precedence | Zod validation errors (including the under-18 block, which wins alone as in 4.4) come first, because the throttle only counts submissions that passed validation. After that, the throttle message wins over the preview address message of 4.7.1 and over every later server result, because the throttle runs before them (architecture section 8 order). Only the Alert shows, not a field error. |
| Login is different | The Log in lock keeps its own text and locked state (SCR-04). It names 15 minutes because AUTH-06 has one fixed window for the one account or IP, and it was approved in 4.4. |
| Accessibility | 4.5:1 text and icon in light and dark, wraps at 320 px without clipping, text size follows 4.6, announced once, no focus trap. |
| Testable | e2e (Chromium only, request-only specs allowed; one rendering check on all engines): after the limit, the exact string appears in a `role="alert"` Alert, the button is enabled, the typed email, User ID and date stay, no `app_user` row, no number of minutes in the text. Same string for the IP, email and User ID keys. |
| **G-4: "Too many requests (429) from the library limiter" row of 4.4** | **Retired.** Better Auth `rateLimit` is off (architecture section 8 rule 3), so nothing produces "Too many tries in a short time. Wait a few seconds and try again." Once NUT-97 lands, a rate-limited Register shows the text above and a rate-limited Log in shows the SCR-04 locked state. The developer deletes the old string from `en.json` and any test that asserts it in NUT-97 (verify with a search of `src/` and `e2e/`; nothing is edited in this spec's docs-only branch). A 429 that does not come from our actions (for example a platform or edge limit, no mapped result) is shown as the 500 text of 4.4, "Something went wrong on our side. Please try again in a moment.", never as JSON or a code. |

### 4.7.4 Log in: the silent per-account cap (C93, SEC-12, D-057; for the C72 lockout redesign)

**Status:** design copy for a story that is not built. Nothing changes in the code that exists today; 4.7.2 holds until that story ships. Source: `docs/06-reviews/NUT-97/security-r3-enumeration.md` (Remedy rules 2 and 5), D-057 (5). No new string, key, state, token or component.

| Topic | Ruling |
|-------|--------|
| What the case is | The per-account cap (AC-3, 5 failures per 15 minutes across both spellings of one account) is **silent**: when it trips and the spelling typed is not itself locked, the server answers as it does for an unknown identifier or a wrong password (`UNAUTHENTICATED`; no password is tested). The visible lock (4.7.2) is per spelling, keyed on what was typed, the same for known and unknown identifiers. |
| **Reply text** | **"That ID or password is not right. Check both and try again."** This is the existing wrong-credentials string of SCR-04 and 4.4 (its first sentence is "That ID or password is not right."), the same en.json key, not a copy of it. The silent cap must not get a key of its own, so that nobody can give it different wording later. |
| Identical in everything a person or script can see | Same Alert (`role="alert"`, icon and text), same single announcement, same position and wrapping; password cleared, User ID or email kept, focus to the Password field (4.4); button enabled again at once; no disabled field, no `aria-disabled`, no countdown, no "Reset my password" button inside the Alert; no `retryAfter`, no extra field in the result. The client receives only `UNAUTHENTICATED` and has **no code path** for the silent cap: it cannot tell it from a wrong password, so it cannot render it differently by accident. The button label while submitting ("Logging in...") and the time before the Alert appears are not changed by the UI (the server keeps the timing class, architecture section 8 rule 4). |
| **Is an extra hint allowed?** | **No hint in the reply, in any form** (sentence, link, icon, title, tooltip, `aria-describedby` text, style). Any sentence that appears only in this case tells the attacker that the pair belongs to one real account, which is the oracle SEC-12 closes. The same applies to a hint that depends on the account, the spelling typed, the number of failures or the time since the last one. **Allowed only if it is static:** shown to every visitor on every wrong-credentials reply, whatever the cause. Today that is the "Forgot your password?" link on the form that STORY-02.04 adds (4.7.2); it is always on the form, not part of the reply. It stays as it is. Nothing is added to the Alert text. |
| What the account owner sees | The owner who types the **other spelling with the right password** while an attacker holds the cap sees the same "That ID or password is not right. Check both and try again.", with no sign of an attack. They cannot log in with either spelling until the cap window slides, up to 15 minutes after the last counted failure (AC-6), or until the attacker stops. This is the accepted price of closing the oracle (security-r3, Remedy rule 5), not a defect to design around in this reply. The owner can retry later, or use the always-visible "Forgot your password?" link. **Do not write copy that promises the link helps:** whether a completed reset clears the per-account counter is open (OQ-C93-1). If it does not, the link does not unlock anything during an attack. |
| Visible per-spelling lock | Unchanged: the text and state of 4.7.2. It now depends on the spelling typed, so a person who has locked `e` and reloads the page, then types `u`, gets the wrong-credentials reply (or logs in), the same as for any unknown identifier. 4.7.2 says "Editing it does not clear the locked state" and gave "the lock is per account" as the reason. The behaviour stays (the page keeps its disabled fields until reload); **the reason was corrected in 0.9.14** to "the visible lock is per spelling typed and per IP" (NUT-219 AC-9, NUT-244). The "Reset my password" button inside the locked Alert (02.04) is kept: the visible lock is the same for known and unknown spellings, so the button reveals nothing. |
| Not to publish | Help text, FAQ, tooltips and error pages must not state that two spellings share a cap, the number 5, or the window length for wrong credentials. The 15 minutes in the visible-lock text (4.7.2) stays as approved. |
| Out-of-band notice (recommendation, not part of this spec) | The one safe way to tell the owner is a message to the account's own verified email address when the silent cap trips ("There were several failed log-in attempts on your account"), at most once per window. The attacker never sees it, so it adds no oracle. It is a new feature (mail, copy, rate limit, consent), so it needs a decision by the product owner and product manager and its own story. SEC-12 does not need it to close. UX will write its copy on request. |
| Accessibility | Same as any wrong-credentials reply: announced once, focus to Password, 4.5:1 text and icon in light and dark, wraps at 320 px without clipping, text size per 4.6, target sizes unchanged, nothing new for a screen reader to learn. Because nothing differs, assistive-technology users cannot be told apart from other visitors either. |
| Testable | (UI, component or e2e with a stubbed action) the same `UNAUTHENTICATED` result for a wrong password and for the silent cap renders the same DOM after normalising ids, the same Alert text, the same focus target (Password), an enabled button and enabled fields. `en.json` has no new key for this case, and a search of `src/` finds no branch on a silent-cap flag. (Server) T-ENUM-1, T-ENUM-3 and T-ENUM-5 of `security-r3-enumeration.md` prove the answer is identical; a correct password during the cap gives no session. e2e must not assert any difference between the two cases. |
| Open question OQ-C93-1 | **To solution-architect, needed before the fix story is Ready:** does a completed password reset (STORY-02.04) clear or lower the per-account counter? If yes, the static link is a real way out for the owner and the story may say so in its description (not in the UI copy). If no, the owner waits, and the story records that. The answer does not change any string here. |

## 4.8 Sprint 2 rulings: observability error page and email verification (added in 0.9.7)

Settles the copy and interaction questions of NUT-116 (STORY-01.08) and NUT-117 (STORY-02.03, SCR-03). No new token, no new component: Alert, Button, Field, Input, Link and the `MessagePage` pattern of SCR-24. Where this section differs from a story's proposed wording, this section wins.

### 4.8.1 Error page for a root-layout fault and the request ID (NUT-116 AC-8, UX questions 1 and 2)

| Topic | Ruling |
|-------|--------|
| `global-error` strings | **Accepted unchanged.** `global-error.tsx` uses the four strings of `src/messages/error-page.en.json` and no others: document title "Something went wrong \| Nutrelia", H1 "Something went wrong", body "We could not show this page, but your saved entries are safe. Please try again.", button "Try again". Same words as `error.tsx` so a person sees one error in the product, whichever layer failed. No second copy of the strings: both files import the one JSON. |
| Page structure | Same as `error.tsx` (SCR-24): icon, one H1, one sentence, one primary button; `<html lang="en">`, `<body>`, no providers. The title is set with the React 19 `<title>` element, as `error.tsx` does (a `global-error` client component cannot export metadata). The same global stylesheet is imported so light and dark, type sizes and the 44 px button below 768 px match. Because there is no theme provider, dark follows the same mechanism the root layout uses; if that is a class set by a provider, fall back to `prefers-color-scheme`, and the developer states which in the PR. Contrast 4.5:1 in both. |
| Behaviour | "Try again" is a native `button type="button"` that reloads the page (`window.location.reload()` is acceptable here: the root layout failed, so there is no route to refresh). Visible focus ring, keyboard operable. No focus is scripted on arrival (the whole document is replaced and the browser starts at the top); H1 is the first heading and the page has one `main`. |
| Never shown | Stack, error message, digest, status code, request ID, route. |
| **Request ID of an `INTERNAL` result: not shown to the user** | **Ruled: never displayed, not even as small print, not in the DOM (no hidden element, no `data-` attribute, no `aria` text).** It lives in the `x-request-id` response header, the logs and the Sentry event only. Reasons: (1) the audience today is a few named testers who report to the delivery lead in words ("I pressed Create account at about 14:05"), and the time plus the user's description finds the log line; a code on screen asks them to copy 20 to 40 characters they will not understand. (2) Every other error text in this spec says "Never show codes" (global rule, Error row), and an exception here would need the same exception on every error. (3) The ID is derived from the platform ID (`x-vercel-id`), which carries the region and is not meant for end users. (4) It adds a string to every error surface (translation, wrapping at 320 px, a copy control, screen-reader text) for no user benefit. **Revisit** when there are users outside the delivery group: the replacement would be a plain-language "Reference: {id}" line under the 500 Alert with a Copy button, designed with the support process, not added now. Test: no element on any error surface contains the request ID (NUT-116 AC-7/AC-8 e2e: the ID read from the header is absent from the page text and HTML). |
| Accessibility | One H1, native button, 3 px focus ring not clipped, 44 px high below 768 px, axe clean in light and dark (AC-8 as written). |

### 4.8.2 Check email, verified and expired-link pages (NUT-117, SCR-03)

**One rule for the whole screen: it never depends on whether the address has an account.** Every sentence below is true and identical for a new address, an address that already has an account, and an address on the preview that is not a test address after the 4.7.1 check has passed. SCR-03 needs no session. An unverified user can also be signed in (architecture 1.0.18, OQ-1 ruled); the screen is the same for both, with one exception: the Send a new link state states that visitor's own address instead of asking for one (the row below).

**Where SCR-03 appears and how it knows the address (OQ-2, UX side).** Shown **in place** on `/register` after a successful submit: the form is replaced by this screen, the address comes from client state and never from a URL, cookie or storage (NFR-04). The page title becomes "Check your email | Nutrelia". **Reloading `/register` after a successful submit shows the empty Register form** (ruled 0.9.15, QA-OQ-1 of NUT-117): the client state is gone and nothing is stored to tell this visit from a new one. No redirect and no notice. The person can still finish: the link already sent keeps working, and an unverified person can log in and use "Send the link again" on the Diary banner (4.9.1). The link in the mail is `/verify-email#token=...` (the token is in the URL fragment, architecture 1.0.18 rule 2). The page reads the fragment, removes it from the address bar, and shows the Checking, Verified or Expired state. With no fragment it shows the Send a new link state.

| State | Route and title | Content (exact en.json text) |
|-------|-----------------|------------------------------|
| **Check your email** (default) | `/register` in place, "Check your email \| Nutrelia" | H1 **"Check your email"**. Paragraph 1: **"If this email address can be used, we have sent a link to {email}. The link works for 24 hours."** ({email} in bold, `overflow-wrap: anywhere`.) Paragraph 2: **"Open the link to finish. Cannot find it? Look in your spam folder, or ask for a new link below."** Primary-weight actions below: secondary Button **"Send the link again"**; line under it (see countdown); text button **"Wrong email? Change it"** (opens the change-email step, 4.8.3). |
| **Send a new link** (no address; reached from the Expired page, or by opening or reloading `/verify-email` with no fragment) | `/verify-email`, "Send a new link \| Nutrelia" | H1 **"Send a new link"**. Paragraph: **"Enter the email address you signed up with. If it can be used, we will send a new link."** Field **Email** (label above, `type="email"`, `autocomplete="email"`, required, R-1 convention). Primary Button **"Send me a new link"**. Link **"Already confirmed? Log in"** to `/login`. Field error on blur and submit: **"Enter an email like name@example.com."** (4.4). Submit shows the Check your email state with that address, with the same neutral text (nothing says whether an account exists). |
| **Send a new link, signed in and not confirmed** (the same state for a visitor who has a session and an unconfirmed address; added 0.9.16, QLT-05 of NUT-117) | `/verify-email`, "Send a new link \| Nutrelia" | H1 **"Send a new link"**. Paragraph: **"We will send a new link to {email}."** (`Auth.verification.sendNew.toOwn`; {email} is the session address, in bold, `overflow-wrap: anywhere`; never read from the URL.) **No Email field and no "All fields are required" line**, because the link can only go to that address (AC-6). Primary Button **"Send me a new link"**; Link **"Already confirmed? Log in"** to `/login`. Sending, Rate limited and Error as in the table below, with no cooldown line before the first press. Submit shows the Check your email state with the session address. A guest, and a signed-in visitor whose address is confirmed, get the row above. |
| **Email confirmed** | `/verify-email#token=...`, "Email confirmed \| Nutrelia" | H1 **"Your email is confirmed"**. Paragraph: **"Thank you. You can now save food in your diary."** Primary Button/link: **"Go to my diary"** (to `/diary`) for a visitor who has a session, **"Log in"** (to `/login`) for one who has not. Both exist (OQ-1 ruled: an unverified user can sign in; verifying never signs anyone in). No toast (C29), no auto-redirect, no timer. A second use of the same link shows exactly this page. |
| **Link expired** (expired, malformed, unknown, tampered, purged: one page, AC-5) | `/verify-email#token=...`, "This link has expired \| Nutrelia" | H1 **"This link has expired"** (same words as SCR-05). Paragraph: **"This link may be more than 24 hours old, or it may not be valid any more. We can send you a new one."** Primary Button **"Send me a new link"**, which goes to `/verify-email` (the Send a new link state; the fragment is already removed from the address bar). The paragraph names the two common reasons and does not say which one happened. The same status code and text for every cause. |
| **Checking your link** (while the page posts the token) | `/verify-email#token=...`, title unchanged until the result | Nothing is shown for the first 300 ms (global loading rule). After that: H1 **"Checking your link..."** with a spinner icon before it, in the same place as the result H1. The result replaces it and **its H1 receives focus** (programmatic, visible ring), because this content arrives by script, not by a page load. Never a toast. |
| **Link not checked** (server failure or network error while posting the token; added 0.9.15, QA-OQ-3 of NUT-117) | `/verify-email#token=...`, "Something went wrong \| Nutrelia" | H1 **"Something went wrong"**, which receives focus as the other results do. Paragraph: **"Something went wrong on our side. Please try again in a moment."** Primary Button **"Try again"** (full width below 768 px; 44 px high below 768 px, 40 px from 768 px). It posts the same token again, held in memory only, and runs the Checking state as on arrival (nothing for 300 ms, then "Checking your link..."); the result H1 takes focus, also when it is this state again. No automatic retry, no countdown, no toast. A reload here shows Send a new link (the fragment is already removed); opening the link in the mail again also works. This state never says that the link is bad: a refused link is **Link expired**. |

**Check your email: controls, countdown and messages**

| Topic | Ruling |
|-------|--------|
| "Open my email app" | **Removed.** Every option fails someone: `mailto:` with no address opens a blank compose window (or nothing when no mail program is set) rather than the inbox; a provider list guesses a provider from the domain, is wrong for work and custom domains, and on the preview the addresses are `example.test` or `resend.dev` with no inbox at all; both add a control that cannot do what its label promises (same reasoning as the removed "Reset my password" in 4.7.2). The paragraph tells the user what to do. Update NUT-117 AC-8 and the SCR-02/03 line (done in this version): the controls are "Send the link again" and "Wrong email? Go back". |
| Cooldown start | The 60 s cooldown **starts on arrival**, because the first mail was just sent. The server stays the authority (NUT-97 helper). |
| Button during cooldown | Label stays **"Send the link again"**. It uses `aria-disabled="true"`, not `disabled`, at 50% opacity, stays focusable (a pressed button must not drop focus, 2.4.3, same pattern as 4.7.2) and a press does nothing. The visible reason is the line under it: **"You can ask again in {n} seconds."** ("in 1 second" at one). The line counts down visibly once a second; its text node is `aria-hidden="true"` so it is **not announced every second**. The countdown is computed from an end time (`Date.now()`), not by subtracting, so a hidden tab shows the right number on return. Under `prefers-reduced-motion` nothing changes (text only). |
| Announcements (one polite live region, `role="status"`, always in the DOM, text visible) | After a successful send: **"We have sent a new link if this email address can be used."** (identical for a new, known, unknown or already-confirmed address). When the cooldown ends: **"You can send the link again."** The button returns to enabled (`aria-disabled` removed) and focus does not move. Nothing is announced at the 1 s ticks. |
| Sending | Button disabled-looking, `aria-busy="true"`, label **"Sending..."** with the spinner icon before it (4.4 button pattern); focus stays on the button; not a live region. |
| `RATE_LIMITED` on resend (align with NUT-97 4.7.3) | Form-level Alert (`role="alert"`, icon plus text, above the buttons, not a toast): **"Too many requests for a new link for now. We have not sent another one. Please wait a while and try again."** No number, no minutes, no key named: the same reason as 4.7.3 (the IP and email keys can have different windows, and the answer must be the same for all). `retryAfter` stays in the result and header, not on screen. The button is enabled again at once (the server decides), typed values stay, focus stays on the button, announced once. In normal use the client cooldown prevents this; it appears with two tabs or a script. |
| Server failure or network error | Alert: **"Something went wrong on our side. Please try again in a moment."** (4.4). Button enabled, focus stays on it. No cooldown starts when nothing was sent. |
| "Wrong email? Change it" | A button styled as a text link (it changes screen state, it is not a page link), 44 px high below 768 px. It opens the in-place **Change your email** step (4.8.3); it does **not** return to the Register form (Q30 closed, option (c)). Shown only while the register form state (User ID) still exists in the page; in the "Send a new link" state it is not shown (that state has "Already confirmed? Log in"). **If the change-email step is built as its own story** (the product-owner decides), the button is not rendered until that story ships. |
| Preview "test mailbox" hint | **Yes, shown only while the outbox transport is active** (the server passes a boolean to the component; no env or domain check in the client bundle; never in production, where the outbox is closed). A plain note, not an Alert and not a live region, under the second paragraph, in `--surface-2` with the text colour of body text: **"Test version: no real email is sent. Your link is in the test mailbox."** where **"test mailbox"** is a link to `/dev/outbox` (opens in the same tab; if the developer pages key gate is closed the link leads to the unknown-URL page, which is correct). When `EMAIL_TRANSPORT` is switched to `resend` (C59) the note disappears with no code change. This is not the permanent form hint that 4.7.1 rejects: it is on the Check email screen only, appears only after a mail was queued, and tells the tester where to read it. Show it on the Check your email state only, not on the Expired or Verified pages. |
| Accessibility | H1 receives focus on arrival at Check your email (programmatic `tabIndex=-1`, visible ring) and on the Send a new link state when reached by an in-page change; full page loads (Verified, Expired) start at the top and have no scripted focus. One `main`, one H1 per state. Tab order: H1 is not a stop; Send the link again, Wrong email? Change it, test-mailbox link (preview). In the Send a new link state: Email, Send me a new link, Log in link (signed in and not confirmed: Send me a new link, Log in link). All targets 44 px high below 768 px and 40 px from 768 px. Text 4.5:1 and the disabled button label at least 3:1 in light and dark (the 50% opacity rule in the global table applies; the reason line carries the meaning). Field text follows 4.6 (`--fs-input`). The address is announced as part of the paragraph. Wraps at 320 px without clipping. |
| Responsive | Content column max 400 px centred from 768 px, as SCR-02; below 768 px the buttons are full width and 44 px high, stacked in the order above; at 320 px the address wraps anywhere. |
| Not added | No "Open my email app", no spinner page, no toast for any state (C29), no auto-redirect after verifying, no countdown on the Rate-limited alert, no request ID. |

**States summary (SCR-03 and the link landing).** Default, Sending, Cooldown, Rate limited, Error, Send a new link (empty), Checking, Verified, Expired, Link not checked (retry), and the change-email step (4.8.3). Loading: a link landing is a server page with no skeleton. Permission denied: not applicable (no session needed, no information revealed). Offline: the global offline banner applies; Send the link again fails to the Error text.

**Testable.** (1) The Check email paragraph is byte-identical for a new and an existing address. (2) No "Open my email app" in the DOM. (3) During cooldown the button has `aria-disabled="true"`, keeps focus after a press and no element in the live region changes between ticks (assert the region text is unchanged for 3 s). (4) The expired page text is identical for an expired, a malformed and an unknown token. (5) The test-mailbox note exists only with the outbox transport. (6) "Wrong email? Change it" opens the step of 4.8.3 and nothing is posted by opening it; the register form is not shown again. (7) A link whose fragment is removed shows Send a new link; one with a token shows Checking, then Verified or Expired, with focus on the result H1. (8) No text anywhere says that only the newest link works. (9) After a successful submit, reloading `/register` shows the empty Register form. (10) A server or network fault while the token is posted shows Link not checked, not Link expired; "Try again" posts the same token and focus lands on the next result H1. (11) For a signed-in unverified visitor, Send a new link has no `input[type=email]` and its paragraph names the session address; for a guest it has the field and names no address.

### 4.8.3 Change your email: the "Wrong email?" step (NUT-117, Q30 option (c), architecture 1.0.18 rule 4)

An in-place step of SCR-03, with the same shell as Check your email: no navigation, no new route, no modal. The person is proving who they are with their password, so it is not possible to change someone else's account; the screen therefore needs no neutral wording beyond the rules below.

| Topic | Ruling |
|-------|--------|
| Title and H1 | Title "Change your email \| Nutrelia"; H1 **"Change your email"**; focus goes to the H1 on opening (programmatic, visible ring). |
| Intro | **"Enter the right email address and your password. If the new address can be used, we will send the link there."** No sentence about the old link (it stops working only when the change happens, and the answer must not show whether it did). |
| Fields (top to bottom) | The line **"All fields are required."** (4.5 R-1). **User ID**: label above, the person's User ID from the form state in a read-only input (`readonly`, muted surface, `autocomplete="username"` so a password manager pairs it, still a tab stop; no `aria-required`, no error). **New email**: `type="email"`, `autocomplete="email"`, `aria-required="true"`, prefilled with the address just used so a typo can be corrected, `--fs-input` size. **Password**: `autocomplete="current-password"`, `aria-required="true"`, empty, with the Show password toggle exactly as on Register (`aria-pressed`, re-hidden after any refusal). |
| Buttons | Primary **"Change email and send link"** (44 px below 768 px; while submitting: disabled-looking, `aria-busy="true"`, label **"Changing email..."** with the spinner, as 4.4). Secondary **"Cancel"** (returns to Check your email for the **old** address, nothing posted; focus returns to the "Wrong email? Change it" button). Tab order: User ID, New email, Password, Show password, Change email and send link, Cancel. |
| Validation | On blur (first time) and on submit, as 4.4. New email: empty or malformed **"Enter an email like name@example.com."** Password: empty **"Enter your password."** The first invalid field takes focus after submit. On the preview a non-test address gets the 4.7.1 text under New email, on submit only; it appears after the password check, so it reveals nothing about any account. |
| Success | The step is replaced by **Check your email** for the **new** address (same neutral text, same 24 h line), the password is cleared from state, the 60 s cooldown starts on arrival, and the H1 receives focus. The response is the same whether or not the new address already belongs to someone else (architecture rule 4), so no sentence differs. The person now has a session as an unverified user, which needs no message here. |
| Account already confirmed (another tab) | The action behaves like Log in and the browser goes to `/diary` (4.4 landing). No message and no toast. |
| Wrong credentials or no such account | Form-level Alert (`role="alert"`, above the fields): **"We could not change your email. Check your password and try again."** One text for every failure of the login path, including a User ID that has no account (a duplicate-email sign-up never created one), so it never says which part was wrong. The password is cleared and re-hidden, New email and typed values are kept, and focus goes to the Password field (the 4.4 rule for wrong credentials). |
| Too many tries (`RATE_LIMITED`, from the login throttle or the verification throttle) | Form-level Alert: **"Too many tries for now. We have not changed your email. Please wait a while and try again."** Same pattern as 4.7.3: no number, no key named, the same text for both throttles. The button is enabled again at once (the server decides), values kept, password re-hidden, focus stays on the primary button, announced once. |
| Server failure or network error | Alert **"Something went wrong on our side. Please try again in a moment."** (4.4). Values kept, focus stays on the primary button. |
| Accessibility | One `main`, one H1, labels above inputs, error summary `role="alert"` announced once, no live region for the step change (the focused H1 is read), targets 44 px high below 768 px and 40 px from 768 px, contrast 4.5:1 light and dark, wraps at 320 px, no timer, no motion. |
| Responsive | As SCR-02: column max 400 px centred from 768 px; below 768 px the buttons are full width, stacked, primary first. |
| Testable | (1) Opening the step sends no request and keeps the old address for Cancel. (2) User ID is read-only, shown, and posted from state. (3) Wrong password and unknown account show the identical Alert, with focus in Password and the password cleared. (4) Success shows Check your email for the new address, cooldown running, focus on H1. (5) A `RATE_LIMITED` result from either throttle shows the one text above and an enabled button. (6) axe clean in light and dark. |

## 4.9 Sprint 2 rulings: unverified banner, consent and health disclaimer, privacy notice, reset success (added in 0.9.10)

Settles the UX items of NUT-117 (SCR-09 banner), NUT-119 and NUT-120 (SCR-02, new SCR-32) and NUT-118 (SCR-05). Components are existing shadcn/ui ones (Alert, Button, Checkbox, Label, Form description and message, Link); no new token. **Legal and health wording below is PLACEHOLDER text:** it shows length and tone only, it is not approved, and the developer must not ship it as final (condition at the end of 4.9.3).

### 4.9.1 Unverified-email banner on the Diary (NUT-117, EAC-1, SCR-09; replaces the one-line "Warning banner" state)

| Topic | Ruling |
|-------|--------|
| Who and where | A signed-in user whose email is not confirmed (an unverified user can sign in, architecture 1.0.18). Shown at the top of the content on the **Diary** and the **Add food page** (the two screens where the blocked action lives), directly under the page header and before the meals, one per page. Not on Settings, More or Friends. Not dismissible. It disappears on the first page load after the email is confirmed (no polling, no live update). |
| Component | `Alert`, warning styling as SCR-31 and 6.T (`--warning` accent on border and icon, body text in the normal text colour, lucide `Info` icon). It is **not** `role="alert"`: it is a standing state, announcing it on every Diary load would be noise. It is a `section` named by its title (`aria-labelledby`), in reading order before the meals. |
| Title | **"Confirm your email to save food"** |
| Body | **"We sent a link to {email}. Open it to confirm your address, then you can add food to your diary."** ({email} is the user's own address, bold, `overflow-wrap: anywhere`; no neutral wording is needed because it is their own session.) |
| Resend button | Secondary Button **"Send the link again"** (44 px below 768 px, 40 px from 768 px). It behaves as in 4.8.2: sending ("Sending...", `aria-busy`), then a 60 s cooldown with `aria-disabled="true"` (focusable, press does nothing), the visible line **"You can ask again in {n} seconds."** is `aria-hidden` and not announced per second. Unlike SCR-03 the cooldown starts **only after a press** (no mail was just sent by this page). The address comes from the session; the action ignores any other. |
| Messages | One polite status region (`role="status"`) inside the banner, always in the DOM. After a send: **"A new link is on its way to {email}."** At the end of the cooldown: **"You can send the link again."** `RATE_LIMITED`: **"Too many requests for a new link for now. We have not sent another one. Please wait a while and try again."** (same text and behaviour as 4.8.2: no number, button enabled at once, focus stays on the button). Server or network failure: **"Something went wrong on our side. Please try again in a moment."** Edge case accepted: if the email was confirmed in another tab, the status still says a link is on its way until the page reloads. |
| Test-mailbox note | Same note and condition as 4.8.2 (outbox transport only): "Test version: no real email is sent. Your link is in the test mailbox." with the link to `/dev/outbox`. |
| Blocked controls | On every screen where Add food is blocked (Diary, Add food page, meal chooser SCR-28 and the menu button): the controls stay visible at 50% opacity, use `aria-disabled="true"` (focusable, press does nothing), and carry the hint **"Confirm your email first"** as visible text beside or under the control, linked by `aria-describedby`. They are never removed from the tab order and never silently ignored without the hint. A direct URL to the Add food page shows the page with the banner and the blocked controls (as the SCR-10 state row says). |
| Not in this story | No "Wrong email? Change it" in the banner (the step needs the registration form state; 4.8.3). A person who mistyped and reloaded cannot change the address from the banner. **Follow-up for the product-owner:** a "Change my email" action in Settings, Security, or the banner. |
| Accessibility | 4.5:1 text and icon in light and dark, wraps at 320 px, no focus trap, the banner heading is not a landmark, targets as above, no motion. At 320 px the button is full width under the text. |
| Testable | Banner present and `role` is not `alert` for an unverified user; absent for a verified one; blocked controls are focusable with `aria-disabled` and the hint; resend cooldown as 4.8.2 tests (3) to (5). |

### 4.9.2 Sign-up: health disclaimer and privacy consent (NUT-120 PROF-03 / BR-013, NUT-119 NFR-14, SCR-02)

**Two checkboxes, two blocks, not one.** They record different things (`disclaimer_at`; `consent_version` and `consent_at`), have different owners and wording that changes at different times, and a person must be able to agree to one knowingly. Bundling them in one tick would also hide the privacy notice behind a health sentence. Both are required, both are separate fields, each with its own error. Order in the form, which is also the tab order: User ID, Email, Date of birth, Password, Show password, **Health disclaimer text and checkbox, Privacy consent checkbox (and its notice link)**, Create account, Log in link.

| Part | Content (en.json; all PLACEHOLDER legal wording marked) |
|------|------|
| Disclaimer text (a paragraph above its checkbox, always visible, **not** behind a link or a tooltip) | Lead in bold: **"Health disclaimer"**. Then: **[PLACEHOLDER, not approved: "Nutrelia gives general nutrition information. It is not medical advice and does not replace a doctor or a dietitian. Talk to a health professional before you change your diet, especially if you are pregnant, breastfeeding or have a health condition."]** About 3 lines at 400 px, 6 lines at 320 px. 14 px body text, normal text colour. |
| Disclaimer checkbox label | **"I understand that Nutrelia is not medical advice."** |
| Disclaimer error (replaces "Please tick the box to continue.") | **"Please tick the box to say you understand the health disclaimer."** |
| Consent checkbox label | **"I agree to how Nutrelia uses my data."** |
| Consent description (12 px, under the label, `aria-describedby`) | **"Read the privacy notice first. It is a draft for this test version."** where **"privacy notice"** is a link to `/privacy`, same tab. The link is in the description, not inside the label, so the checkbox's accessible name stays "I agree to how Nutrelia uses my data." and the link is its own tab stop. |
| Consent error | **"Please tick the box to agree to how we use your data."** |

| Topic | Ruling |
|-------|--------|
| Component | The shared shadcn/ui `Checkbox` (Radix, `role="checkbox"`) with `Label`, a description line and the field's `FormMessage`, in the auth field family (NUT-119 builds it, NUT-120 reuses it). `aria-required="true"` on the checkbox (R-1); the "All fields are required." line still holds and stays above the first field. The visible box is 20 px; the whole row (box and label text) is the target, 44 px high below 768 px and 40 px from 768 px, and a click on the label toggles. Space toggles. Label text is 14 px (4.6 does not change checkbox labels). |
| Validation timing | **On submit only.** A checkbox has no meaningful blur error. After a failed submit the error clears the moment the box is ticked. Error: text below the description with the alert icon, `aria-invalid="true"` on the checkbox, `aria-describedby` = description then error. |
| Error summary and focus | Both messages join the form's error summary (`role="alert"`, announced once), each linking to its checkbox; the summary lists errors in form order. The first invalid field in DOM order takes focus, so a lone missing tick focuses that checkbox. The summary text for the two is distinct (see the two error texts above) so a screen-reader user can tell them apart. |
| Precedence | The under-18 block (4.4) shows **alone**: no checkbox error appears or is announced with it, and ticked boxes stay ticked. Throttle and 500 refusals (4.4, 4.7.3) show their Alert; ticked state, typed values and the cleared or re-hidden password follow those rules; focus stays on Create account. |
| State kept | Both ticks are kept after any refusal (the user agreed once; the password is the only value that is cleared). Returning from `/privacy` with the browser Back button keeps whatever the browser and the form state restore; the form must not clear the ticks on its own. |
| While submitting | Both checkboxes are disabled (50% opacity) with the button spinner of 4.4; focus is on the button. |
| Server | Missing, `false` or any other value is refused by the schema (C30) with the same error texts (one per field), through the same summary. Nothing is created. |
| After sign-up | No tick is carried to Check your email; "Wrong email? Change it" (4.8.3) needs no re-tick because the account already exists. |
| Field table | The SCR-02 table rows are updated in this version: Health disclaimer (above) and a new Privacy consent row. |
| Accessibility | No fieldset or legend is used; each checkbox is its own labelled control. The disclaimer paragraph is linked to its checkbox with `aria-describedby`. 4.5:1 for text, 3:1 for the box border and checked mark in light and dark, visible 3 px focus ring on the box, wraps at 320 px without clipping, forced-colors shows the box. |
| Testable | Both appear in the order above on `/register`; each has `aria-required="true"`; neither is native `required`; empty submit with only the consent missing shows only the consent error and focuses it; the link opens `/privacy` in the same tab; under-18 shows alone; crafted POST cases per the stories. |

### 4.9.3 Privacy notice page, SCR-32 `/privacy` (NUT-119 AC-6)

| Topic | Ruling |
|-------|--------|
| Route and shell | `/privacy`, route group `(legal)`, static, public (signed in or out), the signed-out shell of the auth pages (logo header linking to the landing page, no side menu), content column **max 720 px** (about 70 characters per line) centred from 768 px, full width with 16 px padding below. Title **"Privacy notice \| Nutrelia"**. One H1 **"Privacy notice"**, H2 per section, no H1 or H2 skipped, H3 only inside a section if needed. No JavaScript is required to read it; no cookie, no third-party resource, no form. |
| Top of the page | Directly under the H1: an `Alert` (warning styling, not `role="alert"`), text exactly **"Draft: not yet legally reviewed"** (NUT-119 AC-6), then the line **"This notice is for the test version of Nutrelia and may change before launch."** then a line **"Version: {CONSENT_VERSION}"** (the same value stored with a person's consent). Then an `nav` named "On this page" with a short list of in-page links to the H2 sections (skip it if the page has fewer than five sections). |
| Sections (H2, in this order) | 1 **What this notice covers.** 2 **The data we hold** (account details; profile and body measurements, which are health data; food diary and water; technical data such as IP address for abuse limits and error reports). 3 **Why we use it.** 4 **Who handles it for us** (Vercel hosting; Neon database; Resend email; Sentry error reports; GitHub backups; each with what it does and where). 5 **Where it is stored** (hosting region Singapore, from the architecture). 6 **How long we keep it** (retention rules stated in the architecture; the 30-day grace period for deleting an account). 7 **Cookies** (the architecture section 8 cookie inventory: name, what it is for, how long it lasts; first-party only, no analytics). 8 **Your choices** (delete your account, export your data, change what friends see, where in Settings). 9 **Contact.** The list of data, processors, region and cookies is **taken from the architecture and the developer does not invent entries**; every prose paragraph is **[PLACEHOLDER: text from the content owner]** until supplied. |
| How lists are shown | Processors, data items and cookies are **description lists** (`dl`) or plain lists, **not tables**: the entries have long text that must wrap, and the table rule of single-line cells (section 6, global rules) would force sideways scrolling at 320 px. Each cookie entry reads "Name, then purpose, then lifetime" as three labelled lines. |
| End of the page | A secondary link **"Create an account"** to `/register` and a link **"Log in"** to `/login` (signed-out visitors only). No back button: the browser's Back returns to the form. |
| States | Default only (static page). Loading, empty, error and permission-denied do not apply; a failed request shows the standard error page. Print is not designed. |
| Accessibility | One `main`, one H1, headings in order, links underlined and 4.5:1 in light and dark, link targets 24 px at least inside text and 44 px high below 768 px for the end-of-page links, reads at 320 px without sideways scroll, text 14 px body with 1.6 line height, no motion, in the e2e route registry with axe in both themes. |
| **Condition on the PLACEHOLDER text** | The product-manager names the content owner. Until the owner supplies and approves the disclaimer text (NUT-120), the consent label and the privacy notice prose, the story may merge for the **preview only**, and **G8 and any production `APP_ENV` are blocked** while any string still marked PLACEHOLDER remains. Suggested guard for the developer: keep the three texts in one `en.json` group so the review can see at a glance which strings are placeholders. |
| Not designed | Re-asking existing users to consent again when `CONSENT_VERSION` changes. No banner or gate exists; raise it when the first material change is planned. |

### 4.9.4 Password reset success without a toast (NUT-118, SCR-05 step 3; replaces "Success toast on step 3 then redirect")

| Topic | Ruling |
|-------|--------|
| Conflict | SCR-05 said "Success toast on step 3 then redirect to Log in with a message". C29 and DEF-005 block any toast in a product screen, and the global rule already says a page-level action gets an inline confirmation. A redirect with a message also needs a message to cross a page change (a query flag or a cookie). |
| Ruling | **No toast and no redirect.** On success the reset page is **replaced in place** by a confirmation state, the pattern of the Email confirmed page (4.8.2). Title **"Password changed \| Nutrelia"**. H1 **"Your password is changed"**, which takes focus (the content arrives by script, programmatic focus with a visible ring). Paragraph **"You can now log in with your new password. For your safety, we have signed you out on every device."** Primary button/link **"Log in"** to `/login`. No timer, no auto-redirect. The log-in page shows no extra message. |
| Link states in this flow | Expired or already used reset link: H1 **"This link has expired"**, paragraph **"This link may be more than 30 minutes old, or it may already have been used. We can send you a new one."**, primary **"Send me a new link"** to `/forgot-password`. (The reset link lasts 30 minutes and works once, NUT-118; the 24 hour text of 4.8.2 must not be copied.) Same page for every cause, no oracle. |
| Request confirmation (step 2) | Stays an inline, neutral confirmation, identical for every email (AUTH-04), in a polite live region, as SCR-05 already says. Exact strings: see "Strings and states for the three steps" below. |
| Accessibility | One H1 per state, focus to the H1 on each state change, no live region needed for the success state (the focused H1 is read), 44 px / 40 px targets, 4.5:1. |
| Testable | After a successful reset no element with a toast role or the Sonner container appears; the URL is unchanged; the "Log in" action leads to `/login`; the expired text says 30 minutes. |

**Strings and states for the three steps (added in 0.9.11; routes `/forgot-password` and `/reset-password`, architecture 1.0.19).** All text goes to `en.json`. Shared rules: labels above inputs, validation on blur (first time) and on submit, first invalid field takes focus after submit, 429 and 500 keep focus on the button (4.4), field text follows 4.6, targets 44 px below 768 px and 40 px from 768 px, 4.5:1 in light and dark, wraps at 320 px, no toast.

**Step 1: request form (`/forgot-password`)**

| Part | Ruling |
|------|--------|
| Title and H1 | "Forgot your password? \| Nutrelia" and H1 **"Forgot your password?"** |
| Intro | **"Enter the email address you signed up with. If it can be used, we will send you a link to choose a new password. The link works for 30 minutes and only once."** |
| Fields | The line **"All fields are required."** (4.5 R-1), then **Email** (`type="email"`, `autocomplete="email"`, `aria-required="true"`). Error on blur and submit: **"Enter an email like name@example.com."** (4.4). |
| Buttons and links | Primary **"Send reset link"**; while sending **"Sending..."** with the spinner (4.4 pattern). Below it one text link **"Remembered it? Log in"** to `/login`. |
| Neutral behaviour | Every well-formed address gets the same step 2 answer, whether or not an account exists. The preview test-address message of 4.7.1 is **not** used here (a reset request creates nothing and sends nothing to an unknown address, so the check would add a domain hint for no benefit). |
| `RATE_LIMITED` | Form-level Alert (`role="alert"`, above the field): **"Too many requests for a reset link for now. We have not sent one. Please wait a while and try again."** No number (the keys have one window of 60 minutes but the text stays as 4.7.3 and 4.8.2), no key named, identical for every key. Button enabled again at once, email kept, focus stays on the button. |
| Server failure or network | Alert **"Something went wrong on our side. Please try again in a moment."** (4.4). |

**Step 2: neutral confirmation (in place on `/forgot-password`)**

| Part | Ruling |
|------|--------|
| Title and H1 | "Check your email \| Nutrelia" and H1 **"Check your email"**; the H1 takes focus (content arrives by script). No separate live region: the focused heading is read and the paragraphs follow in reading order. |
| Text | Paragraph 1: **"If this email address can be used, we have sent a link to {email} to choose a new password. The link works for 30 minutes and only once."** ({email} is what the person typed, bold, wraps anywhere; the sentence is identical for every address.) Paragraph 2: **"Cannot find it? Look in your spam folder. If it has not arrived after a few minutes, you can ask again."** |
| Buttons | Secondary **"Use a different email"**: returns to step 1 with the typed address kept and focus on the Email field. No "Send the link again" button and no countdown: the server's hourly limit (`RESET_REQUEST`) is the control, and asking again is the same form. |
| Test-mailbox note | Same note and condition as 4.8.2: "Test version: no real email is sent. Your link is in the test mailbox." with the link to `/dev/outbox`, shown only while the outbox transport is active. |

**Step 3: new password (`/reset-password#token=...`)**

| Part | Ruling |
|------|--------|
| States on opening | The page reads the fragment and removes it from the address bar. After 300 ms it shows H1 **"Checking your link..."** (as 4.8.2). A valid link shows the form; a missing, malformed, unknown, used or expired link shows the **"This link has expired"** state above. The result H1 takes focus. |
| Title and H1 | "Choose a new password \| Nutrelia" and H1 **"Choose a new password"**. |
| Fields | The line **"All fields are required."**, then **New password** (`autocomplete="new-password"`, `aria-required="true"`) and **Repeat new password** (same attributes). One **Show password** toggle (same component, label, `aria-pressed` and 44 px target as Register) shows or hides **both** fields. Under New password: the strength meter and its text **"Strength: {Weak, Fair, Good or Strong}"** exactly as Register (same component and rules; not announced on each keystroke), and the helper line (12 px, `aria-describedby`) **"At least 8 characters, with a letter and a number."** |
| Button | Primary **"Change password"**; while sending **"Changing password..."** with the spinner (4.4). |
| Field errors | New password empty, short, or missing a letter or a number: **"Use at least 8 characters with a letter and a number."** (4.4). Over the maximum length (only if the schema sets one, 128 as for Log in): **"Use 128 characters or fewer."** Too common (server, on submit): **"That password is too common. Try a longer one that mixes words and numbers."** (4.4, SCR-02). Repeat empty: **"Repeat your new password."** The two differ (checked on blur of Repeat when New is filled, and on submit): **"The two passwords are different. Type the same password in both boxes."** (the existing SCR-05 text). |
| After a server refusal | The error summary (`role="alert"`) announces once. Focus goes to New password for the common-password refusal. Both passwords stay in client state, are re-hidden and the toggle returns to "Show password" (the 4.7.3 rule). 500 and network failure: Alert "Something went wrong on our side. Please try again in a moment.", focus stays on the button. |
| Link used or expired while the form is open | The refusal replaces the form with the **"This link has expired"** state (same text, no field error, passwords dropped), and the H1 takes focus. |
| Success | The page of 4.9.4 above, with one added sentence: **"You can now log in with your new password. For your safety, we have signed you out on every device."** (architecture 1.0.19: sessions are revoked, nobody is signed in by a reset). |
| Not added | No toast, no countdown, no password rules list beyond the one helper line, no "show strength tips", no auto sign-in, no User ID field. |
| Testable | (1) Step 2 text is identical for a known and an unknown address. (2) Step 1 shows no 4.7.1 message for a non-test address. (3) One Show password toggle controls both fields. (4) Each error text above appears under the right field, and the mismatch text appears under Repeat. (5) A reused link shows the expired state with the 30-minute text. (6) After success the log-in page shows no message and the person is signed out. |

## 5. Screen Inventory

HTML column: section in `nutrelia-screens.html`. Fidelity: **H** = high-fidelity mock-up in the HTML, **W** = written wireframe and specification in section 6 only.

| ID | Screen | Purpose | Persona | Journeys | Requirements | Fidelity |
|----|--------|---------|---------|----------|--------------|----------|
| SCR-01 | Landing | Explain value, one CTA | Guest | UJ-01 | Section 2.4, 12.3, PROF-03 | H (1) |
| SCR-02 | Register | Create account | Guest | UJ-01 | AUTH-01, 02, 10, 12; PROF-03, 04 | H (2) |
| SCR-03 | Check email / Verify | Confirm email | Guest | UJ-01 | AUTH-03 | H (2) |
| SCR-04 | Log in | Sign in with ID or email | Guest | UJ-10 | AUTH-06, 07, 11 | H (3) |
| SCR-05 | Forgot / Reset password | Recover access | Guest | UJ-10 | AUTH-04, 02 | H (4) |
| SCR-06 | Onboarding steps 1 to 3 | Collect health profile | User | UJ-01 | PROF-01, PROF-05, TGT-06, TGT-07 | H (5) |
| SCR-07 | Onboarding step 4: targets | Review and edit targets | User | UJ-01 | TGT-01, 02, 05, 06, 07 | H (5) |
| SCR-08 | Dashboard (Home) | Today at a glance | User | UJ-03 | LOG-02, TGT-05, PROF-02, ACT-03, SHR-07 | H (6) |
| SCR-09 | Diary (day) | Log, view and edit food | User | UJ-02, 03 | LOG-01 to 06, LOG-UI-01 to 14, LOG-SRC, WAT-01 to 04 | H (7) |
| SCR-10 | Add food page (full page): live search, typed-items list, amount, final check, create | Free-text and search logging | User | UJ-02 | LOG-07 to 13, FDB-03, LOG-SRC | H (8, 19) |
| SCR-11 | Calendar picker | Choose a date | User | UJ-04 | CAL-01 to 07 | H (9) |
| SCR-12 | Copy from another date + Quick tools | Reuse meals | User | UJ-04 | LOG-14, 15, WAT-06 | H (10) |
| SCR-13 | Find a food (same page as SCR-10, no meal preselected) | Search all tiers | User | UJ-05 | LOG-08, 10, LOG-SRC, NFR-01, 02 | H (11) |
| SCR-14 | My Foods | Manage personal foods | User | UJ-05 | FDB-09, 10, 11, LOG-05 | H (11, 19) |
| SCR-15 | Create / edit food | Shared food editor | User, Admin | UJ-05, 11 | FDB-01 to 06, FDB-11, section 4.1 | H (12) |
| SCR-16 | MFP import: upload, preview with merge choices, result | Import foods | User, Admin | UJ-06 | IMP-01 to 06 | H (13) |
| SCR-17 | Activity | Log exercise | User | UJ-07 | ACT-01 to 05 | H (14) |
| SCR-18 | Friends: list, requests, add | Manage friends and sharing | User | UJ-08 | SHR-01 to 05, 09 | H (15) |
| SCR-19 | Friend's diary (read-only) | View, react, comment, copy | Friend | UJ-08 | SHR-06, 07, 08, LOG-16 | H (15) |
| SCR-20 | Settings: Profile, Security, My data (30-day deletion) | Profile and account | User | UJ-09 | PROF-01, 05, TGT-06, TGT-07, AUTH-05, 09 | H (16) |
| SCR-21 | Settings: Targets, Diary (choose columns), Water, Sharing | Preferences | User | UJ-09 | TGT-02, 03, 04, 07, LOG-UI-02, WAT-02, SHR-03 | H (16, Diary) and W (6.21) |
| SCR-22 | Progress | Trends | User | UJ-12 | PROF-02, WAT-05, ACT-05 | H (17) |
| SCR-23 | Admin: Public Foods, Review Queue, Import logs, Users | Curate | Admin | UJ-11 | ADM-01, 04, FDB-05, 06, 10, IMP-05, 06 | H (18) |
| SCR-24 | Permission denied / Not found / Offline | Safe failure pages | All | all | NFR-02, SHR-02, SHR-03 | H (15) and W |
| SCR-25 | Admin: Bulk Upload, Duplicates report, Audit log, Merge tool | Data quality | Admin | UJ-11 | Section 4.1, FDB-06, ADM-02, ADM-03 | H (18) |
| SCR-26 | Notifications panel | See likes and comments | User | UJ-08 | SHR-07 | W (6.26) |
| SCR-27 | More (phone) | Overflow menu | User | all | Section 12.4 | H (16) |
| SCR-28 | Meal chooser (menu and page-level Add food) | Ask which meal before Add food | User | UJ-02 | LOG-07, LOG-UI-03 | H (8) |
| SCR-29 | Recipe builder (and empty state) | Make a recipe from ingredients | User | UJ-13 | FDB-12 | H (19) |
| SCR-30 | Recipe detail | View, edit, add a saved recipe | User | UJ-13 | FDB-12 | H (19) |
| SCR-31 | Deletion scheduled banner | Cancel or continue a pending account deletion | User | UJ-09 | AUTH-09 | H (16) |
| SCR-32 | Privacy notice (`/privacy`) | Read how data is used before consenting | Guest, User | UJ-01 | NFR-14 | none (text, 4.9.3) |

## 6. Screen Specifications

### Global rules (apply to every screen unless a screen overrides them)

| Topic | Rule |
|-------|------|
| Loading | Skeleton rows that match the final layout for lists, cards and search (NFR-01). Spinners only inside a button after a press. Show skeletons only if loading takes longer than 300 ms. |
| Empty | Illustration or icon, one sentence on what goes here, one primary action, and an example where typing is involved. |
| Error | Plain words: what happened, that data is safe if true, what to do. Button "Try again" where retrying helps. Never show codes or blame. Errors beside fields appear on blur (first time) and on submit; the first invalid field receives focus after submit. |
| Success | Toast (5 s, polite live region) for saves; inline confirmation for page-level actions. |
| Disabled | Controls stay visible, 50% opacity, and a hint says why (for example "Fix 2 items to continue"). |
| Permission denied | Dedicated message with a way back; never reveals whether another user or page exists. |
| Offline (PWA) | Banner "You are offline. Showing your saved diary. New entries will be saved when you are back online." (A-06) |
| Delete | Undo toast 5 s for diary items (LOG-UI-04). Destructive account or database actions use a dialog with a typed or explicit confirmation. |
| Numbers | Tabular figures, right-aligned in tables, whole numbers in tables, one decimal in detail view (LOG-UI-05). |
| Table style (round 4) | Every table has an unmistakable header: a **solid slate header band** (`--th-bg` #1e293b, text `--th-text` #f8fafc, with a 3 px `--th-line` teal underline; dark #26354f) with semibold 12 px text, not uppercase. Macro columns (Carbs, Fat, Protein, Fiber) show their colour as a small dot with a light ring and a 3 px line along the bottom of the header cell; the name is always written. **Meal tables** (diary, copy preview, friend's diary) add a **meal band** above the column header: tinted `--band-bg` with a 4 px brand edge, meal name bold on the left and meal calories bold on the right ("Breakfast ... 321 kcal"); the column header then starts with "Food". The day summary table starts with a "Summary" header. Body rows: subtle zebra tint on even rows (`--zebra`), 1 px row dividers, hover tint (`--row-hover`), numbers right-aligned with tabular figures. **Total rows** (meal total, Remaining) are bold on `--foot-bg` with a 2 px top border; Remaining keeps the green, amber and crimson words (`--success`, `--warning`, `--error`) ("742 left", "1 over"). Applies to every table in every section, website and phone (on phone a meal card's title bar is the meal band). Header text is at least 9.9:1 on its band; success, warning and error text on the total row tint stays above 4.5:1. |
| Table rule (single line) | Every table cell, header cells included, stays on one line (`white-space: nowrap` on `th` and `td`). Numeric columns are right-aligned. Header labels are short with units in brackets ("Carbs (g)", "Protein (g)", "Sodium (mg)", "Calories"). Long text (food names, notes) is truncated with an ellipsis (`max-width`, `overflow: hidden`, `text-overflow: ellipsis`) and the full text is in a `title` tooltip and available to screen readers. Each table sits in its own scroll wrapper (`overflow-x: auto`); a table wider than its container scrolls inside the wrapper, never the page. No two-line headers ("Calories / kcal" is not allowed). |
| Summary at the bottom | A daily or day summary ("Today so far", totals vs goals) sits **below** the list it summarises, never above or beside it. The header may carry one slim line ("742 kcal left" with a thin bar). Applies to Diary, Activity and the friend's diary; the Dashboard is itself a summary page and is unchanged (Q20). |
| Food rows | Search result lists (Add food, Find a food) use the three-line food row in section 7 and SCR-10: everything visible at once, quick-add + on the row, no detail panel. Diary line items stay one-line table rows. |
| Names | Title Case on save and display (UI-CAP-01 to 03). |

### SCR-01 Landing
```
+---------------------------------------------+
| (logo) Nutrelia                   [Log in]  |
| Understand your food.                        |
| Nourish your future.                         |
| [ Create free account ]  <- only primary     |
| +-----------------------------------------+ |
| | Try typing:  Chapathi 2, Dal 1 cup      | |
| |  Chapathi x 2   208 kcal                | |
| |  Dal 1 cup      198 kcal                | |
| +-----------------------------------------+ |
| v Made for Indian foods                      |
| v Daily targets set up for you               |
| v Share with friends you choose              |
| Not medical advice.                          |
+---------------------------------------------+
```
**Components:** Button, Card, Input (display only), Badge. **Content:** H1 is the tagline; CTA "Create free account"; secondary "Log in" (ghost in header). **States:** Default; Loading (static page, none); Error (none); signed-in visitor is redirected to Home. **Responsive:** 360 single column; 768 hero plus demo side by side; 1280 hero, three feature cards, footer. **Accessibility:** one H1; sample box is decorative text with `aria-hidden` on the fake input; CTA first in tab order after the logo; contrast on glass 4.5:1 checked against the blob backgrounds.

### SCR-02 Register / SCR-03 Check email
**Form fields**

| Field | Type | Required | Validation rule | Error message |
|-------|------|----------|-----------------|---------------|
| User ID | text | Yes | 3 to 20 letters, numbers, underscore; unique ignoring case (AUTH-10); not reserved (section 2.4) | "That User ID is taken. Try another." / ""admin" is reserved. Please choose a different User ID." / "Use 3 to 20 letters, numbers or underscores." |
| Email | email | Yes | Valid format | "Enter an email like name@example.com." |
| Date of birth | date | Yes | 18 or older (PROF-04) | "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details." |
| Password | password with show toggle | Yes | 8+ characters, a letter and a number, not in common list (AUTH-02) | "Use at least 8 characters with a letter and a number." / "That password is too common. Try a longer one that mixes words and numbers." |
| Health disclaimer | checkbox with the disclaimer paragraph above it (4.9.2) | Yes | Must be ticked (PROF-03, BR-013) | "Please tick the box to say you understand the health disclaimer." |
| Privacy consent | checkbox with a link to the privacy notice (4.9.2) | Yes | Must be ticked (NFR-14, D-010) | "Please tick the box to agree to how we use your data." |

**Interactions:** validate on blur, strength meter updates live with text ("Strength: Good"); submit shows a spinner in the button. Registering with an existing ID or email never reveals which (uses the same generic text for email: "If this email can be used, we have sent a link"). **States:** Default; Loading (button); Error (per field and a top summary on submit); Success (go to Check email); Under 18 (block message, no data stored). **Check email screen (4.8.2):** shows the email address in a neutral sentence, "Send the link again" (cooldown 60 s with countdown) and "Wrong email? Change it" (4.8.3); "Open my email app" was removed in 0.9.7. Link valid 24 h; the expired-link page offers "Send me a new link". Copy, states and focus: 4.8.2. **Responsive:** form column max 400 px centred at 768+. **Sprint 1 rulings (4.4):** title, Log in link, field order, date hint, under-18 precedence and placement, 429 and 500 copy, focus after errors. **Sprint 2 rulings (4.7, 4.8):** on the preview only, a non-test email address gets one field message under Email; a throttled sign-up gets one form-level Alert with no duration. **Accessibility:** labels above inputs; password toggle is a button with `aria-pressed`; error summary has `role="alert"`; strength meter has text, not only colour; date input supports typing or picker.

### SCR-04 Log in
Fields: "User ID or email" (required, "Enter your User ID or email."), "Password" (required, "Enter your password."), "Keep me signed in for 30 days" checkbox (AUTH-07). Wrong credentials: "That ID or password is not right. Check both and try again." (does not say which). After 5 failures per 15 min: locked state, password input and button disabled, text "Too many tries. For your safety, log in is paused for 15 minutes." and a "Reset my password" button. **States:** Default, Loading (button), Error, Locked. **Accessibility:** autocomplete attributes (`username`, `current-password`); lock message in `role="alert"`; countdown not announced every second. **Sprint 1 rulings (4.4):** title "Log in | Nutrelia", "Create an account" link, signed-in visitor redirect, over-length input, 429 and 500 copy, focus after a failed log in. The "Keep me signed in" checkbox and the Locked state are not built in S1 (AUTH-07 is v1.1, AUTH-06 is S2). **Sprint 2 ruling (4.7):** until the Forgot password page (SCR-05, STORY-02.04) is on `master`, the Locked state shows no "Reset my password" button. **Silent-cap ruling (4.7.4, C93):** when the per-account cap of the C72 redesign trips, the reply is the ordinary wrong-credentials text above, with no extra hint and no locked state.

### SCR-05 Forgot / Reset password
Steps: (1) email field, button "Send reset link"; (2) neutral confirmation identical for every email (AUTH-04); (3) new password and repeat with strength meter ("The two passwords are different. Type the same password in both boxes."); (4) expired or used link page "This link has expired" with "Send me a new link". Success on step 3 is an inline confirmation page, no toast and no redirect (4.9.4, C29). **Accessibility:** focus moves to the page heading on each step; the confirmation is read through that focused heading and its paragraphs, not a separate live region (4.9.4).

### SCR-06 Onboarding steps 1 to 3
Progress: segmented bar plus text "Step 2 of 4 - Your body". Back keeps entered values.

| Step | Fields |
|------|--------|
| 1 About you | First name, Last name (required, stored Title Case), Sex (Male/Female, helper "used only for your calorie calculation"), Country (required, picks guideline: India = ICMR-NIN, else General) |
| 2 Your body | Height (cm or ft+in), Current weight (kg or lb), Goal weight (required) with live BMI note (PROF-01) |
| 3 Your goal | Goal (Lose / Stay the same / Gain), Weekly rate (0.25, 0.5, 0.75, 1 kg), Activity level with plain examples, Diet preference (optional), Allergies (optional tags), Health conditions (optional chips; if Pregnancy or Breastfeeding is chosen, or BMI is below the safety threshold, the advice banner shows and Lose is disabled: see 6.T), Units and time zone (auto-detected, editable in Settings) |

| Field | Validation | Error message |
|-------|-----------|---------------|
| First / last name | 1 to 50 characters | "Please enter your first name." |
| Height | 100 to 250 cm | "Enter a height between 100 and 250 cm." (A-04: ranges to be confirmed) |
| Weight, goal weight | 30 to 300 kg | "Enter a weight between 30 and 300 kg." |
| Goal weight vs goal | Lose: goal below current | "For weight loss, your goal weight should be lower than your current weight." |
| Weekly rate | Required when goal is not "Stay the same" | "Choose how fast you would like to go." |

Primary button: "Continue" (steps 1 and 2), "See my targets" (step 3). **States:** Default; Error (inline); Loading (computing targets, 1 s skeleton on step 4); Resume (returning users start at the first incomplete step). **Accessibility:** one H1 per step, focus moved to it on step change; the segmented bar has `role="progressbar"` with `aria-valuenow`; segmented controls are radio groups with arrow-key support; the unit toggles announce their state.

### SCR-07 Onboarding step 4: Your daily targets
Shows Calories, Carbs, Fat, Protein, Fiber (grams or percent, a "Grams / Percent" switch; carbs, fat, protein stay at 100% in percent mode), Water (default 35 ml per kg), a one-line explanation of where the numbers come from ("Worked out from your profile using Indian (ICMR-NIN) guidelines. You can change any number."; when the safety rule applies, the advice banner, the maintenance explanation and the calories floor of 6.T are added) and an expandable "How we worked this out" (A-03). Buttons: "Reset to recommended" (ghost), "Looks good, start logging" (primary). Calorie floor warning: "This is lower than the safe minimum of 1,200 kcal. We have set it to 1,200." **Validation:** percentages must total 100 ("Carbs, fat and protein must add up to 100%. Now: 104%."); calories 800 to 6,000 (A-04). **States:** default, Loading, Error computing ("We could not work out your targets. You can enter them yourself."), Edited (shows "Edited" badge and enables Reset). **Accessibility:** each macro row is labelled "Carbs in grams"; the total line is a live region.

### 6.T Safety rule states (TGT-07, D-007, BR-014; added in 0.7; applies to SCR-06 step 3, SCR-07, SCR-20, SCR-21)
**What triggers it.** The rule applies when the user has chosen **Pregnancy** or **Breastfeeding** under Health conditions, or when BMI (height and current weight, the same function as PROF-01) is below `TARGET_SAFETY.lowBmiThreshold` (18.5 today; the dietitian may change it, D-008). The server decides (`evaluateTargetSafety`); the screens only mirror it. The number 18.5 is never typed into copy: the string takes `{threshold}` from the config (NFR-18). Reasons can combine (for example Breastfeeding and BMI below the threshold).

**What the user sees.** (1) An advice banner. (2) "Lose" disabled with its reason. (3) Targets that equal maintenance, with a calories floor. (4) A refusal message if a calories figure below maintenance is saved. (5) A notice if targets saved earlier are now below maintenance.

**Components (existing shadcn/ui only).** Banner and notice: `Alert` (`AlertTitle`, `AlertDescription`) with the warning styling already used on SCR-31 (`--warning` accent on the border and icon, body text in the normal text colour, so no new token), a lucide `Info` icon, never dismissible. Goal: `RadioGroup` with `RadioGroupItem` (the existing segmented control). Reason hint and field errors: `Form` (`FormDescription`, `FormMessage`). Badge: `Badge` "Maintenance". Confirmation: Sonner toast. No new component and no new token.

**Alert role.** The banner is advice, not an error. It uses `role="status"` (polite), not the `role="alert"` that shadcn `Alert` sets by default, so a screen reader is not interrupted while the user types.

#### Copy (strings go to `en.json`; `{bmi}` one decimal, `{threshold}` from config, `{maintenance}` and `{saved}` whole kcal with a thousands separator)
| Item | Text |
|------|------|
| Banner title | "We have set your targets to maintenance" |
| Reason lines (one per reason, as a list when there are two or more; a single reason is one sentence) | Pregnancy: "You told us you are pregnant." Breastfeeding: "You told us you are breastfeeding." Low BMI: "Your BMI is {bmi}, which is below {threshold}." |
| Banner body | "Losing weight is not available right now, so your calories are set to what your body needs to stay the same. Please talk to a doctor or dietitian before you change how you eat. Nutrelia gives general guidance, not medical advice." |
| Lose hint, one reason | Pregnancy: "Not available while you are pregnant." Breastfeeding: "Not available while you are breastfeeding." Low BMI: "Not available because your BMI is below {threshold}." |
| Lose hint, two or more reasons | "Not available because of your health profile. See the note above." |
| Lose option, hidden label added for screen readers | "Lose (not available)" |
| Weekly rate hint (replaces the field) | "Your targets stay at maintenance, so you do not need to choose a weekly rate." |
| Goal refused (UI check and server `GOAL_LOSE_BLOCKED`) | "Losing weight is not available with your current profile. Choose Stay the same or Gain." |
| Step 4 and Targets explanation (after the existing sentence) | "Your calories are set to maintenance. You can raise them, but not go below {maintenance} kcal." |
| Calories hint under the field | "Lowest allowed: {maintenance} kcal (your maintenance)." |
| Calories refusal (EAC-5) | "{entered} kcal is below your maintenance of {maintenance} kcal, so we cannot save it. Enter {maintenance} kcal or more, or choose Reset to recommended." |
| Reset toast | "Targets reset to maintenance: {maintenance} kcal." |
| Banner removed (hidden status text) | "The safety note has been removed. All goals are available." |
| EAC-6 notice title (SCR-21) | "Your saved calories are below maintenance" |
| EAC-6 notice body | "Your profile changed and the safety advice now applies to you. Your saved target of {saved} kcal is lower than your maintenance of {maintenance} kcal. We have not changed it. Please talk to a doctor or dietitian. To use {maintenance} kcal, choose Reset to recommended. Any new save must be {maintenance} kcal or more." |
| Saved-value tag next to Calories (EAC-6) | "Saved: {saved} kcal (below maintenance)" |

#### SCR-06 step 3 (Your goal)
```
H1  Step 3 of 4 - Your goal
+-- Alert (status) ------------------------------------------------+
| (i) We have set your targets to maintenance                      |
|     - You told us you are pregnant.                              |
|     Losing weight is not available right now, so ...             |
+------------------------------------------------------------------+
Health conditions   [Pregnancy x] [Breastfeeding] [ ... ]
Goal                ( ) Lose (not available)  (o) Stay the same  ( ) Gain
                    Not available while you are pregnant.
Weekly rate         (field hidden)  Your targets stay at maintenance, ...
```
The Alert sits directly under the H1, above Goal, so it is read before the choice. Health conditions stay above Goal; ticking a chip shows the banner at once (the status region is always in the page, so the insertion is announced). If the rule applies already on arrival (BMI from step 2), the banner is simply there and is the first thing after the H1. Back from step 4 keeps all values.
- **Lose disabled:** the item keeps its place, shows at 50% opacity per the global Disabled rule, and its reason is written under the group and linked to the group with `aria-describedby`, so the reason is visible without hover or focus. A native `disabled` radio is skipped by the Tab and arrow keys, so the hidden label "Lose (not available)" and the group description are what screen reader users in browse mode and on entering the group hear. No tooltip carries the reason.
- **Lose was selected before the rule applied** (the user chose Lose, then ticked Pregnancy or went Back and changed weight): the selection is cleared, not switched for them, the Goal error "Losing weight is not available with your current profile. Choose Stay the same or Gain." appears under the group at once (polite announcement), and "See my targets" stays enabled. On submit the first invalid field is focused (global rule). Stay the same and Gain remain selectable.
- **Condition unticked or BMI back above the threshold:** banner, hint and floor disappear, Lose is enabled, nothing is selected for the user. The hidden status line "The safety note has been removed. All goals are available." is announced.
- **Goal weight check** ("For weight loss, your goal weight should be lower...") applies only to Lose, so it never fires while the rule applies.
- **Server refusal** (UI bypassed or out of date): the same Goal message appears beside the banner, nothing stored is changed, and focus goes to the Goal group.

#### SCR-07 (Your daily targets)
```
H1  Your daily targets
Worked out from your profile using Indian (ICMR-NIN) guidelines. You can change any number.
Your calories are set to maintenance. You can raise them, but not go below 1,650 kcal.
+-- Alert (status) ------------------------------------------------+
| (i) We have set your targets to maintenance   ...               |
+------------------------------------------------------------------+
Calories [ 1650 ] kcal  [Maintenance]   Lowest allowed: 1,650 kcal (your maintenance).
Carbs ...  Fat ...  Protein ...  Fiber ...  Water ...
[Reset to recommended]                      [Looks good, start logging]
```
The numbers are illustrative. The banner follows the explanation line and precedes the calories row. The "Maintenance" badge sits next to the Calories field while the value equals maintenance and disappears when the user raises it ("Edited" badge rules are unchanged). Order of messages: the BR-002 floor message ("This is lower than the safe minimum of 1,200 kcal. We have set it to 1,200.") is shown only when maintenance itself would be below the floor; the below-maintenance refusal is the stricter rule and wins whenever both apply, so the user sees one message.
- **Refusal (EAC-5):** the user types or derives a calories figure below maintenance (grams or percent mode). On blur (first time) and on submit the Calories field shows the refusal as `FormMessage` linked with `aria-describedby`, `aria-invalid="true"`, with an icon and the words (never colour alone). **The value the user typed is kept** and nothing is saved; "Looks good, start logging" stays enabled so that pressing it gives the error and moves focus to the field. In grams mode the check uses the calories that the grams add up to. Values at or above maintenance save with no message. Other ranges (800 to 6,000, A-04) keep their messages; if two messages apply only the refusal shows.
- **Reset to recommended:** sets maintenance, clears errors, removes the "Edited" badge, shows the Reset toast, focus stays on the button.
- **Server refusal** shows the same message (A-31) even if the UI check passed; the field keeps the value.
- **Loading / error computing:** unchanged. If the safety check cannot run, the existing error ("We could not work out your targets. You can enter them yourself.") must not let a below-maintenance number through: the server still refuses it.

#### SCR-20 Profile
The same Alert appears at the top of the Profile tab, above the fields, whenever the rule applies to the current form values (not only the saved ones), so editing weight, height or conditions shows or removes it live. The Goal field uses the same disabled Lose, hint and hidden label as SCR-06. The BMI card keeps its category and note; it never repeats the banner text.
- **Profile change makes the rule apply while the saved goal is Lose:** the Goal selection in the form is cleared with the Goal message ("Losing weight is not available with your current profile. Choose Stay the same or Gain."). "Save changes" stays enabled (something changed); pressing it without a new goal focuses the Goal group. The stored goal is not changed until the user saves a valid one, and the unsaved-changes guard still applies. If the server refuses, the same message and focus apply and all other edits stay in the form.
- **Weight change prompt (TGT-03, v1.1):** not shown in v1.0. When it ships, "Use the new suggestions" must return maintenance while the rule applies.
- **Phone:** the Alert is full width above the first field; the Goal group stacks its three options vertically with the hint under Lose.

#### SCR-21 Targets (EAC-5, EAC-6)
```
Targets
+-- Alert (status) ------------------------------------------------+
| (i) Your saved calories are below maintenance                    |
|     Your profile changed and the safety advice now applies ...   |
+------------------------------------------------------------------+
Calories [ 1500 ] kcal  Saved: 1,500 kcal (below maintenance)
         Lowest allowed: 1,650 kcal (your maintenance).
[Reset to recommended]   [Save targets]
```
- **Rule applies, saved targets at or above maintenance:** the standard advice banner (A-30), the floor hint, the same refusal as SCR-07.
- **Rule applies, saved targets below maintenance (EAC-6):** one Alert only, the EAC-6 notice, which also carries the advice (doctor or dietitian), so the user never sees two stacked alerts. It stays until saved calories are at or above maintenance, then the standard banner takes its place. Nothing is overwritten on load or save of other fields; the Calories field shows the saved value and the "Saved: ... (below maintenance)" tag. Any save that leaves calories below maintenance is refused with the EAC-5 message, even if the user only changed Water or another field, because the whole targets form is saved together. "Reset to recommended" is the one-step way out.
- **Rule stops applying:** banner, notice, hint and tag disappear; the saved numbers stay as they are.
- **Save and Cancel states:** "Save targets" is disabled until something changes (unchanged), enabled otherwise; success toast "Targets saved." (unchanged).

#### Accessibility (this section)
- Banner and notice: `role="status"`, an icon plus the title text, so the meaning does not depend on colour (NFR-05). The warning colour is the existing `--warning` (light #8a5a00, dark #fbbf24) used only for the border and icon; body text uses the normal text colour (contrast per section 8).
- Disabled Lose: visible reason text, linked with `aria-describedby`; reason never in a tooltip alone; hidden label "Lose (not available)"; focus ring and 40 px target (44 px on phone) unchanged for the other options.
- Dynamic changes: the banner region and the hidden "removed" line are polite live regions that exist before their content changes. Errors use `aria-invalid` and `aria-describedby`; after a failed submit focus goes to the first invalid field.
- Keyboard: order is H1, Alert (not a tab stop), Health conditions, Goal group (arrow keys between enabled options), Weekly rate, buttons. The Alert has no buttons or links, so no extra tab stops.
- Reduced motion: the banner appears without a slide or fade. Zoom 200% and 320 px: the Alert wraps its text; no horizontal scroll.
- Language: plain words, no "blocked", "refused" or "error" in user copy; no blame ("we cannot save it", not "you entered an invalid value").

**Responsive.** 360 px: single column, Alert full width, the Calories row keeps the field, unit and Badge on one line and the hint wraps below; 768 px and 1280 px: the Alert uses the card width and does not span the right rail.

**States covered.** Default (rule does not apply: nothing from 6.T appears), rule applies, Lose pre-selected then blocked, rule stops applying, below-maintenance entry refused, server refusal, saved below maintenance (EAC-6), loading (the Alert is not shown until the profile values are known; skeleton as on each screen), error (existing screen errors), success (existing toasts, plus the Reset toast), disabled (Lose), permission denied (not applicable, own data only).


### SCR-08 Dashboard
Regions: header (greeting, date, notification bell, primary "Add food"); calorie ring card (left: kcal left, eaten, burned, goal); nutrients card (four macro bars, colours fixed: carbs blue, fat orange, protein deep violet, fiber magenta; shown as dots and bars, never as text colour); weight trend card; right column: water, friends activity, notifications. **Primary action:** Add food. **States:** Loading skeleton cards; Empty (new user: ring at 0, "Log your first meal to see your day" with an example); Error per card (card shows "Could not load. Try again" without blocking others); Partial (friends card empty: "Add a friend to see their activity"). **Responsive:** 360 single column, ring first, then Add food, nutrients, water; 768 two columns; 1280 main plus right rail. **Accessibility:** ring is `role="img"` with label "742 kilocalories left of 1,933"; each bar is a `progressbar` with name, value and max; number count-up animation off under reduced motion; charts have text summaries.

### SCR-09 Diary
```
Desktop (1240 frame; table needs about 1100 px of content width):
+-------+--------------------------------------------------------------------+
| Side  | [<] [Wed 18 Nov 2026 v] [>] [Today]   742 kcal left |||||  [Add food]|
| nav   | [Breakfast ........................................ 321 kcal]  <- meal band
|       | Food           | Calories | Carbs (g) | Fat (g) | Protein (g) | Fiber (g) | Sugar (g) | Sodium (mg) | x |
|       |  Idli – 3 pieces [Nutrelia]    174       36         1        6          2          1         280      [bin]
|       |  + Add food | Quick tools v
|       |  Breakfast total               321       50         9        11         6          5         710
|       | Lunch ... Snacks ... Dinner (empty: type box + Check)
|       | ---- Day summary (BOTTOM) -------------------------------------------
|       | Totals / Your Daily Goal / Exercise / Remaining   (same columns as above)
|       | [Today so far: ring + bars] [Calories donut] [Water + Day notes]
+-------+--------------------------------------------------------------------+
Phone 390:
[ 742 kcal left  mini macro bars   Day summary ]   <- slim pinned bar only
[<]  Today, 18 Nov  [>]
[Breakfast .................. 321 kcal]  <- meal band (card title bar)
  Idli – 3 pieces                      174     (one line, ellipsis)
  [Nutrelia] C 36 · F 1 · P 6                  (one line)
  [ + Add food to Breakfast ]
...
Day summary (table: Nutrient | Totals | Goal | Remaining)   <- BOTTOM
[ Home | Diary | Activity | Foods | More ]
```
**Pattern:** a familiar food-diary table, as a structure only (the look is Nutrelia's: its palette, type scale, badges and spacing; no other brand's name, logo, colours or artwork). Each meal is a card containing one table. Above the column header sits the **meal band** (meal name left, meal calories right; see "Table style" in the global rules). The column header row is: **Food | Calories | Carbs (g) | Fat (g) | Protein (g) | Fiber (g) | Sugar (g) | Sodium (mg)** plus an unlabelled actions column (Q17, Q18). Macro colours appear as a dot and a 3 px line on the column header (carbs blue, fat orange, protein deep violet, fiber magenta), with the name written in the header. Each food row is one line: bold link-style name, then "– serving" in muted text, truncated with an ellipsis, then a small source badge (LOG-SRC); numbers right-aligned; one small "Remove" icon button; the name opens inline edit (LOG-UI-04). Under the rows: an "Add food" link and a "Quick tools" menu (LOG-UI-03), then the meal subtotal row. The phone Diary lists every food of each meal so each list adds up to its band (Lunch: 4 foods, 710 kcal; Snacks: 2 foods, 160 kcal in the sample). An empty meal collapses to one line with the type box, "Check" and "Copy yesterday's Dinner" (LOG-UI-06).
**Day summary at the bottom (replaces the right-hand "Today so far" column):** a table under the same columns with rows **Totals**, **Your Daily Goal**, **Exercise** (calories column only) and **Remaining** (LOG-UI-07). Remaining: green with "left" when under, amber with "over" up to 10% over, crimson with "over" beyond 10% (LOG-UI-08); protein and fiber show "Goal met" when over (A-14). Below it: progress ring and bars (LOG-UI-09), macro donut (LOG-UI-10), water and day notes (LOG-UI-12, LOG-06). The header keeps only one slim line: calories left (or "74 kcal over") with a thin bar, as a live status region. On phone the pinned bar is the same slim line (LOG-UI-14, reduced to one line) and the bottom summary is transposed (rows are nutrients; columns Totals, Goal, Remaining) so it fits without sideways scrolling.
**Components:** Card, Table inside a scroll wrapper, Badge (source), Progress, Tabs, Toast, DropdownMenu (Quick tools), Dialog (confirmations only). **Behaviour:** one primary button, "Add food" (header on desktop; on phone only in the empty meal, other meals use secondary buttons). "Add food" under a meal and the type box's "Check" open the Add food page (SCR-10) for that meal and date. The header "Add food" has no meal, so it opens the meal chooser (SCR-28), like the menu button. Delete shows toast "Removed Curd from Lunch. Undo" for 5 s. Source badge text is always visible; hover or tap shows the full path, record ID and "Edited by ... on ..." (LOG-SRC-01, 03); on narrow screens the badge shortens (LOG-SRC-05).

| State | Behaviour / content |
|-------|---------------------|
| Default | As above |
| Loading | Skeleton meal cards, summary skeleton at the bottom keeps its height |
| Empty day | "A fresh page. Nothing logged yet." Primary "Add your first food", secondary "Copy from another day", hint "Tip: type Idli 3, Sambar 1 katori". Meals collapse to single lines; the bottom summary shows zeros and Remaining equal to the goal |
| Empty meal | One line "Nothing logged for Dinner yet" with a type box, "Check" and "Copy yesterday's Dinner" |
| Partial | Nutrient missing on some foods: column shows an "incomplete" marker with tooltip (LOG-UI-11) |
| Over target | Slim header line turns amber or crimson with words ("74 kcal over"); alert above the summary table; Remaining cells coloured with "over" |
| Error | "We could not load your day. Your food is safe. Please check your internet connection and try again." [Try again] |
| Success | Toast "Added 4 foods to Dinner" |
| Email unverified | Banner "Confirm your email to save food" with "Send the link again", Add food links and button disabled with hint "Confirm your email first" (4.9.1) |
| Future date | Lighter header style, label "(tomorrow)"; logging allowed for planning (CAL-03) |
| Permission denied | n/a (own diary) |

**Responsive:** under 768 px stacked one-line rows, slim pinned bar, bottom summary table (LOG-UI-13, 14); from 768 px the meal tables with all columns inside the scroll wrapper; the summary is below the meals at every width. Sticky table header on long days (LOG-UI-06). **Accessibility:** each table has a `<caption>` (visually hidden) per meal and column headers with units in the label; truncated names expose the full name through `title` and an `aria-label` on the link; icon buttons have names ("Remove Idli"); the summary table has row headers (Totals, Your Daily Goal, Exercise, Remaining) and Remaining uses words as well as colour; the slim header line is `role="status"`; delete toast is `role="status"` and Undo is reachable with Tab for the full 5 s (timer pauses while focused or hovered, A-07); keyboard shortcut `A` opens Add food (A-08, optional); focus returns to the row's neighbour after delete; animations off with `prefers-reduced-motion`.

### SCR-10 Add food page (full page; no pop-up, no sheet, no detail panel)
Route `/diary/YYYY-MM-DD/add-food?meal=dinner&q=...`. Only food selection moved to a page; other dialogs (delete, copy day, destructive confirmations) stay dialogs. **Round 4:** the right-hand detail panel (servings, serving size, meal, nutrition card) is removed. The results list is full width and every food is a self-contained row that shows everything at a glance.
**Round 5 additions.** (1) Tabs are now **All / Recent / Frequent / My Foods / Meals / Recipes** (counts as before). **Meals** stays "saved groups of foods" (Save as a meal); **Recipes** lists the recipes made in SCR-29. A recipe row is a normal three-line row with a "Recipe" badge and one serving as its serving size. The "Meals" tab is not renamed, because a meal group and a recipe are different things (a group is logged as separate foods; a recipe is one food). (2) The page is reached either straight from a meal ("Add food" link under Breakfast, Lunch, Snacks or Dinner, the meal is fixed) or through the **meal chooser** (SCR-28), which the menu button and the page-level "Add food" use.
```
Desktop, one search (full width):
< Back to diary   Diary / Wed 18 Nov / Add food to Dinner
H1 Add food to Dinner - Wed, 18 Nov 2026
[ search  chapathi                                   x ]
Showing 1-8 of 48 foods matching "chapathi"
[All 48 | Recent | Frequent | My Foods | Meals]
[Source v]                                        [Select several]
+--------------------------------------------------------------------------+
| Chapathi (whole wheat)  (v Verified)                                  (+) |  line 1
| Nutrelia · 1 medium (40 g) · 104 kcal                                    |  line 2
| 104 kcal · o Carbs 18 g · o Fat 2 g · o Protein 3 g · o Fiber 2 g        |  line 3
|                          Servings [1]  Serving size [1 medium (40 g) v]  |  (same line, right)
+--------------------------------------------------------------------------+
| ... 7 more rows, each the same three lines ...                           |
| [Show more results]                                                      |
+--------------------------------------------------------------------------+
Toast: Added Chapathi (whole wheat) x1 to Dinner      Undo

Desktop, several items typed (two columns, no third column):
+ Your items (4) --+ Choosing a food for: Paneer butter masala, 1 katori +
| Chapathi x2  ok  | [refine search x]  Showing 1-2 of 2 ...  [tabs]     |
| Dal 1 cup    ok  | row (three lines; + chooses this food for the item) |
| Paneer  choose   | row (three lines; inline grams question if needed)   |
| Kaddu   not found|                                                     |
| So far 406 kcal  |                                                     |
| [Add 4 foods][Add only matched]                                        |
Phone: full screen. Top bar, typed-text box, item chips, refine box, count line, tabs, Source chip, rows (line 3 wraps; Servings and Serving size on a 4th line).
```
**Live search (like an Excel filter):** unchanged from round 3. The search box is pre-filled with what the user typed and is editable; no Search button; the list filters after about 300 ms (A-16) and the previous results stay visible (dimmed, `aria-busy`) so it never flashes empty. A status line reads "Showing 1-8 of 48 foods matching "chapathi"" (adds "with Source: Nutrelia, INDB" when filters apply). Matched text is highlighted with `mark`. A clear (x) button returns focus to the box. Search text, tab and filters are kept in the URL.
**Filters:** tabs **All | Recent | Frequent | My Foods | Meals** with counts; an Excel-style **Source** dropdown ("Select all", a checkbox per source with its count, ticking applies instantly, "Clear filter"); removable chips and "Clear filters". The dropdown is a non-modal popover: Esc closes it and returns focus to its button. Beside the Source button, a ghost button **Select several** (see below).
**The food row (new pattern: three lines, always visible, about 72 to 84 px high on the website):**

| Line | Content |
|------|---------|
| 1 | Food name in bold with matched text highlighted; a small **Verified** badge (tick icon and the word) for admin-verified foods; at the far right a **round + quick-add icon button** (secondary button, icon only, 44 px, `aria-label="Add Chapathi (whole wheat) to Dinner"`, tooltip with the same text). |
| 2 | Small muted text: "source · serving · calories", for example "Nutrelia · 1 medium (40 g) · 104 kcal" (the base serving of the food). |
| 3 | Nutrition **for the chosen amount** in one line: "104 kcal · [dot] Carbs 18 g · [dot] Fat 2 g · [dot] Protein 3 g · [dot] Fiber 2 g", each macro with its colour dot and its name in words. Right-aligned on the same line: a compact **Servings** number box (label visible, default 1, 28 px high) and a **Serving size** select (label visible, the food's units, default the food's base serving). On phone, line 3 wraps and the two controls sit on a 4th line at 44 px height. |

- **Changing the amount** updates that row's line 3 immediately (servings x base values; a different serving size rescales by grams). Line 2 stays the base serving. Nothing is saved until + is pressed. Row 2 in the mock-up shows 2 servings (numbers doubled).
- **Quick add:** pressing + adds the food at the amount shown on that row to the page's meal, with no confirmation step (Q21). Feedback: toast "Added Chapathi (whole wheat) ×1 to Dinner · Undo" (5 s, polite live region, Undo reachable by Tab; timer pauses on hover or focus, A-07) and the row switches to the **Added** state (green left edge; + replaced by a check icon and the word "Added"; `aria-label` "Chapathi (whole wheat) added to Dinner, 1 serving. Press to add another."). The row stays in the list so the user can add another portion or keep searching. The Diary behind is updated when the user goes back.
- **Select several (optional, Q22):** the ghost button swaps each + for a tick box (the first control in the row). A bar at the bottom of the list shows "3 foods selected · 678 kcal", a ghost "Clear selection" and the page's one primary button **"Add 3 foods to Dinner"**. Servings and Serving size stay editable on each row. The toolbar button changes to "Done selecting" to leave the mode. Ticked rows are tinted with a brand left edge and the count is announced politely.
- **Unknown unit weight:** the question appears **inline on the row that needs it**, below line 3, in a warning-tinted strip: "We don't know how heavy 1 katori is for this food. About how many grams? We will remember it." with a "Grams in one katori" box (1 to 5,000), the checkbox "Remember my choice for "paneer butter masala"" and a secondary button "Use this food". The row cannot be added until it is answered.
- **Several items typed (LOG-07 to 13):** items split by comma or new line (max 30, A-04). The left list (240 px) shows each item with an icon, words ("Matched", "You chose this before", "2 matches - please choose", "Not found") and calories; selecting an item loads its own live search into the rest of the page (box pre-filled with the item name, editable; the typed text is not changed). There is **no third column**. In this mode the row's + means "use this food for the selected item" (`aria-label="Use Paneer Butter Masala for “Paneer butter masala 1 katori”"`): the item turns "Matched" in the left list and the next unresolved item is selected (A-20). Rules kept: "Add N foods to Dinner" is the primary button and stays disabled until every item is resolved (Q7); ghost "Add only the 2 matched foods"; "Not found" offers Create (SCR-15 pre-filled, then back here) and Try another spelling; remembered choices (LOG-12); 3 s external-source limit with partial results (Q9, NFR-01, NFR-02). The **final check** page is unchanged: one table (You typed, We found with source badge, Calories, Carbs, Fat, Protein), the Dinner total, the over-goal warning if relevant, "Edit text" (ghost) and "Add 4 foods to Dinner" (primary).
Accepted input examples (shown as the hint): `Chapathi 2`, `Chapathi-2`, `2 Chapathi`, `Flax seeds 10tbsp`, `Rice 1.5 cup`, `Milk 200ml`, `Idli`, `Dosa ½`.

| Field | Type | Required | Validation (when) | Error message |
|-------|------|----------|-------------------|---------------|
| Search / food text | search input | No for browsing; at least one item to add | Live, after about 300 ms; max 30 items (A-04) | "Type at least one food, for example Chapathi 2." / "That is a lot at once. Please add up to 30 foods at a time." |
| Quantity in text | parsed | No | Number, fraction or unicode fraction; positive | "We could not read the amount in "Rice abc". Try "Rice 1 cup"." |
| Servings (on each row) | number | Yes | On blur and on + ; above 0, up to 99 (A-04); an invalid value keeps the last good numbers on the row and disables + | "Enter a number above 0, for example 1 or 1.5." (inline under the row, linked with `aria-describedby`) |
| Serving size (on each row) | select | Yes | A unit must be chosen | "Choose a serving size." |
| Grams for unknown unit | number | Yes if unit unknown | 1 to 5,000 | "Enter the weight in grams, like 150." |
| Source filter | checkbox list | No | At least one source ticked; unticking all resets to All | n/a |
| Row tick box (Select several) | checkbox | No | The Add button needs at least one ticked row | "Tick at least one food." (button stays disabled with this hint) |

| State | Behaviour |
|-------|-----------|
| Default | Focus in the search box; results from Recent shown if the box is empty; every row shows lines 1 to 3 |
| Loading | Skeleton rows the height of a food row (three lines); status "Checking your foods..." with `aria-busy`; the external tier shows its own skeleton and times out at 3 s (NFR-01) |
| Row hover / focus | Light tint; the row never changes height |
| Row amount changed | Line 3 recalculates; no toast |
| Row added | "Added" state and toast with Undo; Undo removes the entry and restores the + |
| Row needs grams | Inline question strip on that row; + disabled until answered |
| Row error | Invalid Servings: red border, message under the row, + disabled |
| Select several | Tick boxes instead of +, bottom bar with count and the primary button |
| Filter applied | Chips, "Showing 1-5 of 11 foods matching "dal" with Source: Nutrelia, INDB", Clear filters link |
| Empty filter | "No foods match "kaddu ki sabzi" with Source: Nutrelia." / "Clear filters or create a new food." Buttons: Clear filters (secondary), Create "Kaddu Ki Sabzi" (primary) |
| Partial | External source failed: info alert "Open Food Facts is not answering right now. Showing everything else." |
| Not found (typed item) | "We could not find "Kaddu Ki Sabzi"" with Create and Try another spelling; item marked "Not found" |
| Error | "Something went wrong while checking your foods. Your text is still here. Try again." |
| Success | Toast per quick-add; on leaving, the Diary shows the updated meal table |
| Over target | Quick-add still works; the Diary shows the over-target state. The final check shows the warning; save allowed |
| Disabled / unverified | Page not reachable while email is unverified (links disabled on the Diary); a direct URL shows the unverified banner and the + buttons are disabled |
| Permission denied | n/a (own diary); a friend's diary has no Add food (SCR-19) |
| Offline | Banner; search of already loaded foods only; + is queued or disabled per A-06 |

**Responsive:** from about 1100 px of content width line 3 fits on one line; narrower (and in the several-items layout, where the left list takes 240 px) the two amount controls wrap onto a second line of line 3 and the row grows to about 100 px. Below 768 px the items list becomes a row of chips, the page is a single full screen and the Servings and Serving size controls sit on a 4th line at 44 px. No bottom sheet at any width. **Accessibility:** the page title and H1 are "Add food to Dinner"; on opening, focus moves to the search box. The results are a plain list (`ul` of `li`), **not** a listbox, because every row holds several controls. **Keyboard: from the search box, Tab goes into the first row and then through each row in this order: (tick box in Select several mode,) Servings, Serving size, + (Add)**; Enter on + adds; Space toggles a tick box; the name is text, not a stop. A skip link "Skip to results" follows the filters. Every + has a descriptive `aria-label` ("Add Chapathi (whole wheat) to Dinner"; in the several-items layout "Use ... for ..."); Servings and Serving size have visible `label`s tied with `for`. A polite `role="status"` line announces "Showing 8 of 48 foods matching chapathi" (and "No foods match ...") after each update, debounced so it is not announced per keystroke; a changed row announces its new line 3 politely (only the row being edited); the toast and the "Added" state are announced once; focus stays on the + (now "Added") after adding so keyboard users can press again or continue; Undo is reachable by Tab for the full 5 s. Item statuses and macro dots always come with words; highlighted matches keep 4.5:1 and are a convenience only. Targets: + is 44 px; the compact Servings and Serving size controls are 28 px high on the website (above the 24 px minimum of 2.5.8, at least 8 px apart) and 44 px on phone. The Source dropdown is a labelled group of checkboxes; chips have named remove buttons; "Back to diary" is first in the tab order after the skip link.

### SCR-11 Calendar picker
Header label button zooms out: Day view ("November 2026") -> Month view ("2026") -> Year view. Grid: logged days have a dot, today is outlined, selected is filled with the brand gradient, future days lighter. "Today" button at every level. Prev/next arrows move month (Day view), year (Month view). Year list runs from the user's earliest logged date or signup year to the current year (CAL-03). Bottom sheet on phone, popover on desktop. **States:** default; loading dots (skeleton dots, 300 ms); no logged days (no dots, nothing else changes). **Accessibility:** `role="grid"` with roving tabindex; arrows move, Enter selects, Esc closes (CAL-06); each cell has a full label ("Tuesday 17 November, food logged"); selected and today are indicated by outline and fill, not colour only; month and year changes announced politely.

### SCR-12 Copy from another date / Quick tools
Quick tools menu (per meal): Copy yesterday's {meal}, Copy from another date, Save as a meal, Clear this meal ("Clear" uses a dialog "Clear Dinner? 4 foods will be removed. You can undo for 5 seconds" or the Undo toast, A-09). Copy dialog: source date (uses SCR-11), "Whole day / Choose meals", per-meal mapping selects (Lunch into Dinner), optional "Also copy water" (WAT-06), a plain summary ("4 foods (710 kcal) will be added to today's Dinner. Nothing is replaced."), primary "Copy to Dinner". Errors: source day empty: "Nothing was logged on that day. Pick another day." Success: toast "Copied 4 foods to Dinner. Undo". **Accessibility:** menu is a `menu` with arrow keys; mapping selects have labels naming the source meal.

### SCR-13 Find a food
The same page and behaviour as SCR-10 (live search, tabs, Source filter, Select several, full-width three-line food rows with quick-add, no detail panel), opened from the Foods menu with no meal preselected. Because there is no fixed meal, the header carries an **"Add to" select** (default: the meal that fits the time of day, A-19) and + adds to that meal on the diary date. Results keep the app's search order as thin group rows: **Your foods**, **Nutrelia food list**, **Other databases** (INDB, IFCT 2017, Open Food Facts, USDA). Adding an external result copies it into My Foods and then logs it (hint under the list). Diet preference ranks results (A-05). **States:** as SCR-10 (Default, Loading, Filter applied, Empty filter "No foods match "dal xyz". Clear filters or create a new food.", Partial with one source down, Error "We could not reach the other databases. Your own foods and the Nutrelia list are still available.", Offline). **Responsive and accessibility:** as SCR-10; the "Add to" select has a visible label and comes before the search box in the tab order.

### SCR-14 My Foods
List with a search that filters the table as you type (with a "Showing 4 of 4 foods" line), tabs All / Favourites / Recent / Recipes (a recipe is a row with a "Recipe" badge and opens SCR-30), a single-line row in the food-table pattern: favourite star, name in bold link style with "– serving" and the source badge in the same cell, Calories, Carbs (g), Fat (g), Protein (g), Edit / Delete / Suggest to Nutrelia actions; "Suggest to Nutrelia" link (FDB-10); primary "Create food", secondary "Create recipe" (opens SCR-29) and secondary "Import". Empty: "No personal foods yet. Foods you create or pick from other databases will appear here." with Create and Import. Delete uses the dialog "Delete Almonds? Past diary days keep their numbers." (LOG-SRC-04, snapshot).

### SCR-15 Create / edit food (shared by users and admins)
Fields:

| Field | Type | Required | Validation | Error message |
|-------|------|----------|-----------|---------------|
| Name | text, search-first | Yes | 1 to 100 chars; saved in Title Case | "Please give the food a name." |
| Brand | text | No | 0 to 60 | n/a |
| Type | segmented (Veg, Egg, Non-veg, Vegan) | Yes | One chosen | "Choose a type." |
| Serving (quantity, unit, grams) | number, select, number | Yes | Quantity > 0, grams > 0 | "Enter how much one serving weighs, in grams." |
| Other units | repeatable (unit, grams) | No | Grams > 0 | "Enter the weight in grams." |
| Other names | tags | No | 0 to 10 | n/a |
| Calories, carbs, fat, protein, fiber, sugar, sodium (more under "More nutrients": sat fat, cholesterol, potassium, calcium, iron, vitamin C) | number >= 0 | Calories, carbs, fat, protein required | Calorie check: 4 x carbs + 4 x protein + 9 x fat within 15% of calories (section 4.1) | "These numbers add up to about 40 kcal, but you typed 55. Please check the calories, carbs, fat and protein." (warning, user may still save) |

Buttons: primary "Save food", secondary "Start from a food I already have", ghost "Cancel". Duplicate similar-name banner while typing (info). **Admin only:** at save, near matches 85%+ open the "This food may already exist" dialog: primary "Merge into the existing food", ghost "Go back and edit" (FDB-05, 06). Source badge with "Edited" marker shown for copied foods (LOG-SRC-03). **States:** default; saving; error ("We could not save this food. Try again."); success toast; permission denied (non-admin editing public food: "Only admins can change the Nutrelia list. You can make your own copy."). **Accessibility:** nutrition fields in a fieldset "Nutrition for 1 serving"; calorie warning linked with `aria-describedby`; unit and grams on one logical group.

### SCR-16 MyFitnessPal import
Steps (progress bar, "Step 1 of 3 - Upload / Check / Done"). **Upload:** dropzone plus "Choose a file" (PDF or saved HTML; max 20 MB, A-04), expandable "How do I get this file?" (3 steps), statement "Foods are saved to My Foods. Your diary days are not copied." (IMP-03). **Preview (desktop table, phone stacked cards):** summary tiles (found, ready, will merge, need fix), validation alert for day totals that did not match (IMP-03), table of food, serving used, calories, carbs, fat, protein and a plain-language note per row ("Ready", "Already in My Foods" with a choice (see Merge choices below), "Same food, two unit names - choose one", "Please type the serving", "Amounts differ across days - please check"); "--" is shown for not recorded (never 0); primary "Import N foods" (off until every merge row has a choice), secondary "Choose a different file". **Result:** counts (added, merged, skipped), "See the import log", primary "Go to My Foods". Admin version: banner "Saved to the public food list" and target is fixed by role (IMP-05).
**Merge choices (Q11, decided 2026-11-19: no automatic merging).** Every row whose food already exists in My Foods shows a radio pair in its last column: **"Merge with my <food>"** (your food stays; empty nutrients are filled from the file; the file's row is not added) and **"Keep both"** (the file's row is added as a second food named "<food> (MyFitnessPal)"). Nothing is selected at first. Above the table an info strip says "N foods are already in My Foods. Nothing is merged unless you say so." with a bulk button **"Merge all N"** (secondary) and a live count "1 of N chosen". **Import N foods** is disabled until every merge row has a choice, with the reason in text under the header ("Import is off until you choose Merge or Keep both for all 9 foods that are already in My Foods (1 of 9 chosen)"); N counts ready rows plus merge rows. Rows that need a fix or are skipped are not merge rows and do not block Import. Each radio pair is a fieldset with a hidden legend ("What to do with Tomato"); the choice count is a polite status region; "Merge all N" announces "All 9 set to Merge". Phone: each merge row is a card with the two radios stacked, bulk button full width, Import fixed at the bottom. The result screen counts added (including "kept both"), merged and skipped separately. Admin imports to the public list use the same per-row choice (an admin merge follows the admin merge rules, SCR-25).

| State | Behaviour |
|-------|-----------|
| Loading | "Reading your file..." with a progress bar of pages read; cancelable |
| Error: no foods | "We could not find any foods in "diary-jan.pdf". This looks like a photo or a different kind of report. Please use the Printable Diary from MyFitnessPal, saved as PDF or HTML." |
| Error: too large | "Files larger than 20 MB are too big. Pick fewer dates and try again." |
| Partial | Merge choices missing: Import disabled and the reason shown. Some rows need fixing: Import button reads "Import 56 foods" and skips flagged rows unless fixed; skipped rows listed in the log |
| Success | Result screen and toast |
| Permission denied | Admin import link hidden for users |

**Accessibility:** dropzone is a real button and file input (not drag-only); the table has row headers; flags are words; progress announced via `role="progressbar"`; results summary is focused after import.

### SCR-17 Activity
Day header with the shared date picker (CAL-07), list of activities as a single-line table (icon and name, Minutes, How hard, Calories, delete with Undo) ending in a "Total burned today" row, saved workouts chips (ACT-04), then at the bottom the "Burned today" card and weekly progress vs 150 minutes (ACT-05) (summary-at-the-bottom rule), primary "Add activity". On phone the order is the same: list, saved workouts, Burned today, This week. Add sheet: category chips (Cardio, Strength, Yoga and stretching, Sports, Daily, Other), Activity (searchable), Minutes, Distance (optional), Intensity (Light, Moderate, Hard), estimate line ("About 133 kcal burned. Worked out from your weight (62 kg) and the activity."), "I will type my own calories" switch (ACT-02). Strength shows set rows (Reps, Weight kg) and "Add a set". Custom shows Name, Minutes, Calories (required).

| Field | Validation | Error message |
|-------|-----------|---------------|
| Minutes | 1 to 1,440 | "Enter minutes between 1 and 1,440." |
| Distance | >= 0 | "Enter a distance of 0 or more." |
| Reps | 1 to 200 | "Enter reps between 1 and 200." |
| Weight | 0 to 500 kg | "Enter a weight between 0 and 500 kg." |
| Own calories | 0 to 10,000 | "Enter calories between 0 and 10,000." |

**States:** empty ("No activity yet today. A short walk counts. Tap Add activity."), loading skeleton, error, success toast. Formula (ACT-01) shown only as the plain line above; details under "How is this worked out?". **Accessibility:** tab order follows visual; switches have visible On/Off text.

### SCR-18 Friends
Tabs Friends | Requests (badge count) | Add. **Friends:** per friend card: avatar, name, @id, "View diary", "Share my food log" switch with On/Off text, expandable "Also share" checkboxes (activities, nutrition totals, weight default off, SHR-05), menu Unfriend / Block (confirm dialog "Unfriend Rohan K.? You will both stop seeing each other's diaries."). **Requests:** Accept (primary), "Not now" (secondary), Block link. On accepting, a one-line notice: "Sharing is on for this friend. You can switch it off any time." (Q12). **Add:** your own User ID with Copy (SHR-01a), exact-ID field with Find, result card with "Send request"; no match: "No user found. Check the spelling, or ask your friend to copy their User ID from their profile." Rate limit: "Too many searches. Please try again in about an hour." No partial IDs, no suggestions, no autocomplete.
**States:** Empty friends ("No friends yet. Share your User ID or add a friend by their User ID."), Empty requests ("No requests right now."), loading skeleton, error, success toast ("Request sent to Anita M."), pending state label "Request sent". **Accessibility:** switches are `role="switch"` with accessible name "Share my food log with Rohan K."; tab badge count included in the tab's accessible name ("Requests, 2 new").

### SCR-19 Friend's diary (read-only)
Info banner "You are viewing Rohan K.'s diary. You can look, react and comment, but not change anything." (A-10 wording), same meal tables as the Diary (single-line rows, no Add, Remove or Quick tools), per-meal Like and Comment, a "Shared by Rohan" chip line under the header, a bottom summary table (Totals, Daily Goal, Remaining) only when Rohan shares nutrition totals, "Copy to my diary" (LOG-16, opens SCR-12 style mapping), private meals show a lock and "Rohan chose to keep this meal private." (SHR-08),  Date navigation uses SCR-11. **States:** loading skeleton; empty ("Nothing logged on this day."); permission denied (SCR-24); error. Comments: textarea max 300 characters, "Enter a comment." / "Comments can be up to 300 characters." **Accessibility:** the read-only status is stated in text and by the page heading, not only the banner; like toggle is a button with `aria-pressed`; new comments announced politely.

### SCR-20 Settings: Profile, Security, My data
Profile: fields as in onboarding; User ID and email read-only with "This cannot be changed." (A-02); nutrition guideline select (India ICMR-NIN / General); units and time zone; photo upload (JPG/PNG up to 2 MB: "Choose a JPG or PNG smaller than 2 MB."); BMI card with category and note. Security: change password (current, new, repeat; "You will be signed out on your other devices."). My data: Download JSON, Download CSV, Delete my account (dialog, Q13 decided: **30-day grace period**). The dialog explains in plain words: "Your account is hidden right away and deleted for good after 30 days (on 18 Dec 2026). Until then nobody can see it, not even your friends. Log in again within 30 days to cancel the deletion and keep everything. After 30 days your diary, foods and friends cannot be brought back. Tip: download your data first." Then "Type your User ID to confirm", destructive "Delete my account" (disabled until it matches) and secondary "Keep my account" (initial focus). On confirm the user is signed out everywhere and a confirmation email says the date. The Security card text reads "Your account is hidden at once and deleted for good after 30 days. Log in again within 30 days to cancel the deletion." While pending, the same card shows "Deletion scheduled for 18 Dec 2026" with a "Cancel deletion" button. Primary on Profile: "Save changes" (disabled until something changes). **Safety rule (TGT-07):** the advice banner and the disabled Lose option follow 6.T. Weight change opens the recalculation prompt (TGT-03): "Your weight changed. Update your targets?" with "Use the new suggestions" (primary) and "Keep my own targets" (secondary). **States:** loading, error ("We could not save your changes. Try again."), success toast, unsaved-changes guard ("You have changes that are not saved." Save / Leave). **Accessibility:** tabs are a `tablist`; destructive dialog focuses the cancel button first; export completion announced.

### SCR-21 Settings: Targets, Diary columns, Water, Sharing  (Diary tab drawn, others written)
```
Targets:  [Calories 1800 kcal]  (Grams | Percent)
          Carbs 262 g 58%   Fat 50 g 25%   Protein 75 g 17%   Fiber 30 g
          More limits: Sugar 22 g, Saturated fat, Sodium 2000 mg, Cholesterol  (TGT-04)
          Water 2.2 L   [Reset to recommended]  [Save targets]
Diary:    Columns to show: [x]Calories (fixed, always shown) [x]Carbs [x]Fat [x]Protein [x]Fiber [ ]Sugar [x]Sodium [ ]Sat fat [ ]Cholesterol [ ]Potassium ...   6 of 7 chosen   (default 7: Calories, Carbs, Fat, Protein, Fiber, Sugar, Sodium)
Water:    Glass 250 ml  Bottle 500 ml  Custom  | Units: ml / L / fl oz
Sharing:  Default for new friends: Share my food log [On]    Extras default: activities [ ] totals [ ] weight [ ]
```
Safety rule (TGT-07): the advice banner, the calories floor and the "saved below maintenance" notice follow 6.T. Validation: percent total 100; more than the allowed number of columns: "You can show up to N columns. Turn one off first." (N is 7, Q17) Container size 50 to 2,000 ml. States: loading, error, success toast, disabled Save until changed.
**Diary tab (drawn, Q17, Q18):** "Columns in your diary", intro "Choose which nutrients show next to each food. Calories is always shown. You can show up to 7 columns." A two-column list of checkboxes (Calories checked, disabled, badge "Always shown"; Carbs, Fat, Protein, Fiber, Sugar, Sodium; then Saturated fat, Cholesterol, Potassium, Calcium, Iron, Vitamin C unchecked). A live status "6 of 7 columns chosen" (polite), ghost "Reset to the default 7", and a **preview** table of the Diary header with the chosen columns. At the limit (7 of 7) the unchecked boxes are disabled (muted) and an info message says "You can show up to 7 columns. Turn one off first."; turning one off enables the rest again. The default is exactly 7 (Calories, Carbs, Fat, Protein, Fiber, Sugar, Sodium), so the limit is reached from the start. Primary "Save changes" (disabled until something changes). The choice applies to every diary day of this user; a friend viewing the diary sees the columns the friend chose for their own Diary. **Phone (assumption A-23):** the stacked rows keep calories and Carbs, Fat, Protein; every chosen column appears in the day summary table. **Accessibility:** the list is a fieldset with a hidden legend "Diary columns"; disabled boxes keep their label and the reason is in the message, linked with `aria-describedby`; the count is `role="status"`.

### SCR-22 Progress
Period tabs (Week, Month, 3 months); weight chart with "Log weight" (secondary; weight 30 to 300 kg, date not in future: "Pick today or an earlier date."); calories per day vs goal (bars with text labels for over days, never colour only); water streak and weekly water chart (WAT-05); weekly activity vs 150 minutes. Empty: "Log your weight to see your trend." with an Add weight button. Every chart has a text summary and a "View as table" link. **Accessibility:** chart `role="img"` plus table alternative; colours from fixed macro and semantic tokens only.

### SCR-23 Admin console (Public Foods, Review Queue, Import logs, Users)
Admin group in the sidebar (only for role Admin). **Public Foods:** search, source filter, table (food, source badge, serving, kcal, status, actions Edit/Merge/Review), "Possible duplicate (92%)" flag, primary "Add food", secondary "Bulk upload", link to audit log (ADM-02). **Review Queue:** list on the right, detail on the left: suggested nutrients vs the closest existing food, similarity warning, "Approve and add" (primary), "Merge into ..." (secondary), "Reject" (destructive, requires a note: "Please write a short note so the user knows why."). **Import logs:** table of imports (when, file, by, saved to, added, merged, skipped, result), primary "New MyFitnessPal import". **Users:** usage tiles (active users, foods logged today, top searches with no match, ADM-04), search, table with Make admin / Deactivate / Reactivate; the own row has no actions. Make admin and Deactivate use a confirm dialog naming the person. States: loading skeleton rows, empty ("No foods suggested right now. Nice and tidy."), error, success toast, permission denied (non-admin). **Accessibility:** data tables with sortable headers announced via `aria-sort`; row action buttons have names including the row ("Edit Chapathi"); status badges are text.

### SCR-24 Permission denied / Not found / Offline
Template: icon, H1 ("Rohan K. is not sharing right now" / "We could not find that page" / "You are offline"), one sentence, one primary button back to a safe place. Friend-diary denial and not-found use the same wording for unknown and forbidden targets. The root-layout error page (`global-error`) shows the same four strings as the error page and never a request ID (4.8.1).

### SCR-25 Admin tools: Bulk Upload, Duplicates, Merge, Audit log (drawn, Q14)
Same site, "Admin" menu group (Public Foods, Bulk Upload, MFP Import, Review Queue, Duplicates, Users, Import logs, Audit log), admin user card, no menu Add food button. All tables use the new table style (slate header band with teal underline, zebra, single line).
**Bulk Upload** `/admin/bulk-upload`: four steps (progress bar): 1 Download template (secondary "Download CSV template", 13 columns, one example row), 2 Upload (file chosen, size and row count), 3 Check, 4 Import. Check shows tiles (rows read, ready, possible duplicates held back, errors skipped), a warning strip for duplicates ("9 rows look like foods already in the list (85% or more similar). They are not imported. Review them in Duplicates after the import."), and a preview table: Row | Name | Brand | Calories | Status (Ready, Possible duplicate 91%, Error) | What to do. Row error text is plain and says where: "Row 14: calories is missing. Add a number.", "Row 31: serving grams must be more than 0." Links: "Show only rows that need attention", "Download the 8 error rows (CSV)". Primary "Import 183 rows" (nothing is saved before it). Errors: wrong file type ("Please upload a .csv file made from the template."), over the limits (placeholders, A-04: 5 MB or 2,000 rows), missing header ("The first row must be the template header."). Success: toast and a line in the Audit log ("Bulk import, public-foods-nov.csv, 183 foods added").
**Duplicates** `/admin/duplicates`: similarity filter (85% and above by default), status "Showing 5 of 12 pairs, most similar first", table Food | Similar to | Similarity | Diary entries | actions "Review and merge" (opens Merge) and "Keep both" (asks for a short note, hides the pair). Each food cell shows name, serving and source badge. Empty: "No duplicates found."
**Merge** `/admin/duplicates/merge?a=..&b=..`: heading "Merge foods", line "Chapathi and Chapati are 96% similar. Choose the value to keep for each field." A compare table: Field | food A column | food B column | Result after the merge. Each field row has a radio in both food columns (the kept value is bold and tinted, so colour is not the only cue); fields: Name, Type, Serving, Calories, Carbs, Fat, Protein, Fiber, Sodium (more under "More fields") and a checkbox "Keep the other names of both foods". Under it: "What will happen" (entries and recipes that use the merged-away food will use the survivor; past diary days keep their numbers; the merged-away food is hidden from search and stays in the audit log) and a required **Audit note** ("Why are you merging these?", "Saved in the audit log with your name and the time."). Buttons: ghost "Cancel", primary "Merge foods" (disabled until the note is typed). Pressing it opens the confirmation dialog "Merge Chapati into Chapathi?" naming both foods and the effect, focus on "Go back", primary "Merge foods". A merge cannot be undone from the app. This follows the 85% rule of FDB-05/06 and Q10.
**Audit log** `/admin/audit`: search (person or food), Action select (All actions, Added, Edited, Merged, Approved, Rejected, Bulk import, Deleted), When select (Last 7 days, 30 days, custom), "Clear filters", "Download CSV"; status "Showing 6 of 214 changes, newest first"; table When | Who | Action | Item | Change | "View before and after". The selected row is tinted and bold and opens a Before and after table (Field | Before | After) below. Empty: "No changes match these filters." Entries are read-only.
States: empty ("No duplicates found."), loading skeleton rows, error ("We could not load this list. Try again."), success toast, permission denied (non-admin: "You don't have access to this page" with a Home button). Same table, dialog and toast patterns as SCR-23. **Accessibility:** radios in the compare table have hidden labels naming field and food ("Calories from Chapathi"); the chosen state is also bold; status badges are text; sortable headers use `aria-sort`; the confirmation is an `alertdialog`; the before-and-after link names the item ("View before and after for Dal Tadka").

### SCR-26 Notifications panel  (written wireframe)
Bell with unread count (accessible name "Notifications, 2 new"). Popover list: "Rohan K. liked your Lunch", "Anita M. commented: ..." with time; "Mark all as read". Empty: "You are all caught up." Phone: full page under More. Keyboard: Esc closes, focus returns to the bell.

### SCR-27 More (phone)
List: Friends (count), Progress, Settings, Log out. Admin users also see "Admin". **Sprint 1 (4.4):** only Log out exists; the page renders the same at every width (no redirect at 768 px and wider); title "More | Nutrelia".

### SCR-28 Meal chooser (menu "Add food" and page-level "Add food")
```
+--------------------------------------------+
| Which meal are you adding?              [x]|
| Wed, 18 Nov 2026 - it is 7:40 pm           |
| [ Breakfast   3 foods logged       321 kcal]|
| [ Lunch       4 foods logged       710 kcal]|
| [ Snacks      2 foods logged       160 kcal]|
| [ Dinner [Fits this time of day]     0 kcal]|  <- highlighted, not chosen
| The highlighted meal is only a suggestion.  |
+--------------------------------------------+
```
Q23c decided: the menu "Add food" asks which meal first. A compact dialog (440 px, bottom sheet on phone) with four rows in the order Breakfast, Lunch, Snacks, Dinner, each showing what is logged (count and kcal for the day shown). The meal that fits the time of day (A-19: before 11:00 Breakfast, 11:00 to 15:00 Lunch, 15:00 to 18:00 Snacks, from 18:00 Dinner) is **pre-highlighted** with a 2 px brand border, a tint and a "Fits this time of day" badge, but **nothing is chosen**: the user must press a meal. Pressing a meal opens Add food for that meal and day (SCR-10). There is no primary button in the dialog; the rows are the choices. Close with the X, Esc or by clicking outside; nothing happens. **Day:** the day being viewed in the Diary, otherwise today (A-21). **Used by:** the menu button, the header "Add food" on Dashboard and Diary, "Add to diary" on a recipe, "Add your first food". **Not used by:** "Add food" links inside a meal (they go straight to that meal) and Find a food (it has its own "Add to" select).
| State | Behaviour / content |
|-------|---------------------|
| Default | As above, suggested meal highlighted |
| Loading | Meal totals show a skeleton for 300 ms or longer; rows are usable at once (totals are informative only) |
| Empty meal | "Nothing logged yet", 0 kcal |
| Error | Totals cannot load: rows still work, totals show "--" |
| Disabled | Email unverified: the menu button is disabled with the hint "Confirm your email first" (as on the Diary) |
| Permission denied | n/a |
**Accessibility:** `role="dialog"` with `aria-modal` and a title; initial focus on the highlighted meal (a visible focus ring, not selected; Enter or Space chooses it), Tab moves through the rows and the close button; focus is trapped; Esc closes and focus returns to the button that opened it; the badge is linked to its row with `aria-describedby`; rows are native buttons at least 56 px high (40 px minimum target on the website, 44 px on phone). **Responsive:** centred dialog from 768 px; bottom sheet under 768 px. **Components:** Dialog (Sheet on phone), Button.

### SCR-29 Recipe builder (FDB-12, Q15 decided: in v1)
Route `/foods/recipes/new` (edit: `/foods/recipes/<id>/edit`). Header: back link "Back to My Foods", breadcrumb, H1 "Create recipe", ghost "Cancel", **primary "Save recipe"**.
```
Desktop (1240 frame):
< Back to My Foods     My Foods / Recipes / New recipe
Create recipe                                   [Cancel] [Save recipe]
[About the recipe: name | makes N servings | one serving is called ]   [Per serving: 233 kcal, Carbs, Fat, Protein, Fiber]
Add an ingredient  [search ............ x]   Showing 2 of 6 foods matching "tomato"
  three-line result rows, Amount + Unit on the row, round +
Ingredients (5)   three-line rows, Amount + Unit editable, bin button
Nutrition: all 7 diary columns:  Per serving | Whole recipe (N servings)
```
| Field | Type | Required | Validation (when) | Error message |
|-------|------|----------|-------------------|---------------|
| Recipe name | text | Yes | 1 to 100 characters; Title Case on save; same name as another of your recipes is allowed with a warning (on blur) | "Please give the recipe a name." |
| This recipe makes (servings) | number | Yes | 0.5 to 50, steps of 0.5 (A-26) (on blur) | "Enter how many servings the recipe makes, for example 4." |
| One serving is called | text | No | 0 to 40 characters; default "1 serving" | n/a |
| Ingredient amount | number + unit select | Yes, per ingredient | More than 0 (on blur) | "Enter an amount greater than 0." |
**Behaviour:** the search is the Add food live search (300 ms, count line, three-line rows with Verified badge, nutrition for the amount and Amount and Unit controls); the round + adds the food to the ingredient list at the amount on the row (toast "Added Tomato to Veg Pulao. Undo"); an ingredient that is already in the list is added as a second line so the user sees both (A-26). Ingredient rows use the same row design; the right-hand button is a ghost bin ("Remove Salt from the recipe", Undo toast). Totals: the "Per serving" card (calories as the big number, four macros with colour dots, names written) and the "Nutrition: all 7 diary columns" table (Per serving, Whole recipe) recompute on every change, in a polite live region that announces once after typing pauses ("Veg Pulao: 233 kcal per serving"). **Save:** "Save recipe" stores the recipe in My Foods as a recipe (badge "Recipe"), toast "Saved Veg Pulao to My Foods", then opens SCR-30. Recipes appear in Add food under the **Recipes** tab and in My Foods under Recipes.
| State | Behaviour / content |
|-------|---------------------|
| Default | Filled as drawn |
| Empty | No ingredients: illustration, "No ingredients yet. Search for a food above and press + to add it.", totals show "--", Save disabled with the reason "Save is off: add at least one ingredient." (also needs a name) |
| Loading | Skeleton rows for search results; the ingredient list keeps its rows |
| Partial | An ingredient lacks a nutrient: its cell shows "--" and the total gets an "incomplete" marker with a tooltip (LOG-UI-11) |
| Error | "We could not save this recipe. Your ingredients are still here. Try again." |
| Success | Toast and redirect to the detail |
| Unsaved changes | Guard on Cancel or Back: "You have changes that are not saved." Save / Leave |
| Permission denied | n/a (own recipes) |
**Phone:** one column; details card, per-serving summary card, search, ingredient rows (amount on the row), primary "Save recipe" fixed at the bottom; the 7-column table becomes the same list as the saved recipe (SCR-30). **Accessibility:** labels above every field; hints linked; each + and bin has a name that includes food and recipe; the totals region is `aria-live="polite"` with the announcement debounced; the ingredient list is a list with a count in its heading. **Components:** Card, Form (react-hook-form + Zod), Input, Select, the Add food row, Table, Alert, Sonner toast.

### SCR-30 Recipe detail
Route `/foods/recipes/<id>`. Title with a "Recipe" badge, line "Makes 4 servings - 1 serving = 1 katori (about 250 g) - saved to My Foods on 18 Nov 2026", buttons: **primary "Add to diary"** (opens the meal chooser, SCR-28, then Add food with the recipe selected), secondary "Edit recipe", ghost "Delete". A table of ingredients (Ingredient | Amount | Calories | Carbs | Fat | Protein | Fiber | Sugar | Sodium) with total rows "Whole recipe (4 servings)" and "Per serving". Hint: editing a recipe never changes past diary days. Delete uses the dialog "Delete Veg Pulao? Past diary days keep their numbers." **States:** loading skeleton; error; success toast; permission denied (not the owner: "We could not find that recipe." same as not found). **Phone:** per-serving card, ingredient list with kcal, Add to diary first. **Accessibility:** table caption "Ingredients and nutrition of Veg Pulao", row header column, total rows labelled.

### SCR-31 Deletion scheduled banner (Q13)
After the user logs in again within the 30 days, the first screen (Home) shows a warning banner (`role="alert"`) at the top: "Your account is scheduled for deletion on 18 Dec 2026." with text "You asked us to delete it on 18 Nov 2026. Until 18 Dec your account is hidden from your friends and all your data is still here. Choose Cancel deletion to keep your account. Choose Continue to go on and let the deletion happen." Buttons: **primary "Cancel deletion"**, secondary **"Continue"**. On this first screen the banner owns the one primary button (the page's own "Add food" button is not shown). Cancel deletion: account is visible again, toast "Deletion cancelled. Welcome back, Priya." Continue: the banner closes for this visit, the deletion date stays, and the banner returns at the next login and as a card in Settings, Security and my data until the date. After the date the account and its data are deleted (a reminder email goes out 3 days before; A-27). Open question Q25 asks whether logging in should cancel automatically instead. **Accessibility:** focus moves to the banner heading on load; both buttons are reachable first in the tab order; the date is written in words. **Phone:** the banner is a card at the top of Home with two full-width buttons.


## 7. Design Tokens / System Usage

One system, defined once in the HTML as CSS variables and shown in its section 0. The product build maps these to shadcn/ui theme variables (A-11). Anything not in this list is not allowed in the UI.

**Typography (one family, four sizes, three weights)**

| Token | Value | Use |
|-------|-------|-----|
| Font | Inter (Google Fonts), system fallback | Everything; numbers use tabular figures |
| `--fs-h1` | 24 px, bold 700, line height 1.25 | Page title, big numbers (calories left) |
| `--fs-h2` | 18 px, semibold 600, line height 1.25 | Card titles, subheadings, sheet titles |
| `--fs-body` | 14 px, regular 400 (semibold 600 for emphasis), line height 1.5 | Body, buttons, table cells, food names |
| `--fs-input` | **16 px below 768 px, 14 px from 768 px**, regular 400, line height 1.5 (24 px / 21 px), set once in the shared field components. Q29 decision, section 4.6; also 16 px on touch devices with a viewport at most 500 px high (landscape phones), 4.6.1. | Text typed or chosen inside form fields and its placeholder (Input, Textarea, Select trigger, native select and date, search and combobox inputs). Not labels, helper or error text. |
| `--field-py` | **8 px (`--s2`) by default, 4 px (`--s1`) under `(pointer: coarse) and (max-height: 500px)`** (landscape phones, 4.6.1). Vertical padding of a form field so the box keeps its height: 24 px line + 2 x 8 px + 2 px border = 42 px (44 px when invalid) fits the 44 px phone box; the 40 px box needs 4 px (34 px). An alias of the spacing scale, not a new value. | Applied by the shared `field-text` utility together with `--fs-input`; never set per screen. |
| `--fs-small` | 12 px, regular or semibold | Captions, hints, badges, table headers, helper and error text, food-row detail line |

**Spacing scale:** 4, 8, 12, 16, 24, 32, 48, 64 (`--s1` to `--s8`). Card padding 16. Gap between cards and between form fields 16. Gap inside a card 12. Page padding 16 on phone and 24 on desktop. Section spacing 48. Tap target height `--tap`: 44 below 768 px (phone layout, section 4.1), 40 from 768 px (tablet width and up). This is the only place the 44/40 switch happens; 768 px is the same breakpoint as the bottom bar to side menu switch.

**Shape and depth:** one radius 12 px (cards, buttons, inputs, sheets); full radius only for pills, switches, rings. One shadow token `--shadow`: light `0 4px 24px rgba(15,23,42,.08)`, dark `0 4px 24px rgba(0,0,0,.4)` (the dark value is the one drawn in the approved wireframe; a slate-tinted 8% shadow is invisible on dark surfaces). One glass style: surface at 80% opacity with a 12 px blur and a 1 px border, readability first (Q1 notes the move from the heavier glass in section 12 of the requirements).

**Colour tokens** (light and dark values defined; dark follows `prefers-color-scheme`)

| Group | Token | Light | Dark |
|-------|-------|-------|------|
| Brand | `--brand` / hover / on-brand | #0f766e / #115e59 / #ffffff | #2dd4bf / #5eead4 / #042f2e |
| Brand ink (links, outline and ghost button text, focus ring) | `--brand-ink` | #0f766e | #2dd4bf |
| Logo and ring gradient (decorative only) | `--logo-a` `--logo-b` `--logo-ink` | #0d9488, #0f766e, #ffffff | #2dd4bf, #14b8a6, #042f2e |
| Neutrals | `--bg` `--surface` `--surface-solid` `--surface-2` `--border` | #f6f8fb, white at 80%, #ffffff, #eef2f6, #d7dee7 | #0b1220, #131c2e at 78%, #131c2e, #1b2740, #2d3b55 |
| Input and outline-button border | `--field-border` | #64748b (4.8:1) | #7d8ca5 (5.0:1) |
| Text | `--text` / `--text-2` | #0f172a / #475569 | #f1f5f9 / #b6c2d4 |
| Status (words always shown) | `--success` `--warning` `--error` | #14703a, #8a5a00, #a8102a | #4ade80, #fbbf24, #f87171 |
| Text on an error fill (destructive Button, error badge fill) | `--on-error` | #ffffff (7.6:1 on `--error`) | #450a0a (5.8:1 on `--error`; white would be only 2.8:1 and fail) |
| Calories series (ring, bars, dots; same rule as macros: never text colour) | `--calories` | `var(--brand)` = #0f766e | `var(--brand)` = #2dd4bf |
| Macros (dots, bars and header underlines only; never text colour) | `--carbs` `--fat` `--protein` `--fiber` | #2563eb, #c2410c, #3b1a85, #c026d3 | #8ec5fc, #fb923c, #8160f6, #f472d0 |
| Side menu | `--nav-bg` / `--nav-text` / `--nav-muted` | #f1f5f9 / #1e293b / #526277 | #0f172a / #e2e8f0 / #9aa8bd |
| | `--nav-active-bg` / `--nav-active-text` / `--nav-bar` | #d3efec / #0b4a45 / #0f766e | #134e4a / #ccfbf1 / #2dd4bf |
| | `--nav-cta-bg` / `--nav-cta-text` / `--nav-border` | #0f766e / #ffffff / #d7dee7 | #2dd4bf / #042f2e / #2d3b55 |
| Tables | `--th-bg` / `--th-text` / `--th-line` | #1e293b / #f8fafc / #2dd4bf | #26354f / #f8fafc / #2dd4bf |
| | `--band-bg` (meal band, group rows) | #e4f2f1 | #123a3a |
| | `--zebra`, `--row-hover`, `--foot-bg` | rgba(15,23,42,.035), rgba(15,118,110,.07), #edf1f6 | rgba(255,255,255,.04), rgba(45,212,191,.10), #1b2740 |

Palette B "Calm Teal" (chosen 2026-11-19 from `wireframes/palette-options.html`, which holds the full token table and every calculated contrast result) replaces the round 4 green palette. The old `--accent-green`, `--accent-blue`, `--nav-top`, `--nav-bot`, `--nav-fill`, `--nav-fill-2`, `--nav-outline`, `--nav-divider` and `--nav-hover` tokens are removed. New tokens: `--brand-ink`, `--field-border`, `--logo-a/-b/-ink`, `--nav-bar`, `--nav-cta-*`, `--nav-border`, `--th-line`. The macro colours protein (#7c3aed to #3b1a85) and fiber (#0f766e to #c026d3) changed because teal is now the brand. The success, warning and error values are darker than before so they pass 4.5:1 on tinted badges and the Remaining row.

Logo mark: the approved wireframe gives the logo mark a soft glow (`box-shadow: 0 0 16px` of `--logo-a` at 40%). The glow is part of the logo mark only, is decorative, and is the one exception to the single-shadow rule. The page background uses three soft radial blobs (`--logo-a` at 18% top left, `--text-2` at 12% right, `--logo-a` at 12% bottom left, each fading to transparent) under the 80%-opaque glass surfaces; both belong to the app shell and landing page, not to the token set.

Toast duration: Sonner toasts stay 5 s (global rules, section 6); set `duration={5000}` because Sonner defaults to 4 s. The Undo toast pauses while hovered or focused (A-07).

**Toast look (as drawn in the approved wireframe `.toast`; the toast is inverted on purpose so it stands out from every page surface).** Tokens only, no new token, no new Button variant:

| Part | Rule |
|------|------|
| Surface | `--text` (light #0f172a, dark #f1f5f9). Border: none (the border colour equals the surface). |
| Text | `--bg` (light #f6f8fb, dark #0b1220), `--fs-body` 14 px regular, Inter (`--font`). Contrast 16.8:1 light, 17.1:1 dark. |
| Shape and depth | Radius `--radius` 12 px, shadow `--shadow`, padding `--s3` `--s4` (12 / 16), gap `--s3`. |
| Undo action (and any toast action) | Looks like the `ghost` variant (transparent, no border, radius 12, height `--tap`, text 14 px semibold 600) with the text colour `--bg` and an underline, because the ghost text colour `--brand-ink` fails on this surface in dark (1.70:1). Hover: `--bg` at 16% over the surface (`color-mix(in srgb, var(--bg) 16%, transparent)`), underline kept. Never a filled button. |
| Close button (if shown) | Same as the action: icon in `--bg`, transparent, same focus ring. |
| Implementation note | The product CSS must win over Sonner's own theme rules (Sonner sets white or black, an 8 px radius and a system font at a higher specificity), so the toast variables are set at a specificity above Sonner's; the rendered colours, radius and font are what this section means, not the variable names (QLT-02). |

**Toast focus ring (QLT-01, QLT-11).** The ring is 3 px solid with 2 px offset, as everywhere (section 8), but its colour depends on what lies behind it:

| Element | Ring colour | Sits on | Contrast light / dark |
|---------|-------------|---------|-----------------------|
| The toast itself (tabbable so the 5 s pause on focus works, A-07) | `--brand-ink` | the page behind the toast (`--bg` or `--surface-solid`) | 5.1 or 5.5 / 10.1 or 9.2:1 |
| Undo action and close button inside the toast | `--bg` | the toast surface `--text` | 16.8 / 17.1:1 |

`--brand-ink` is not used inside the toast: on the toast surface it is 3.26:1 in light (passes but only just) and 1.70:1 in dark (fails 3:1). Sonner's own focus styling (a 2 px black or grey box shadow and `outline: none`) is removed on these elements.

Brand note: the requirements (12.1) ask for a green-to-blue gradient on primary buttons. White text on a light gradient end fails AA, so primary buttons are solid deep teal and the gradient (`--logo-a` to `--logo-b`) is kept for the logo mark and the progress ring; the selected calendar day uses a brand to brand-hover gradient with on-brand text (Q1).

**Components (shadcn/ui mapping, A-11):** Button (four variants only: `default`=primary, `outline`=secondary, `ghost`, `destructive`; one size, 40 px website / 44 px phone, plus `size="icon"` only for the round quick-add + (a square of the same height, introduced by the story that builds the food row; stories before it need `default` only); destructive text colour is `--on-error`; the side-menu "Add food" is a default-variant Button with the nav CTA tokens (not a fifth variant); the round + quick-add is `outline` with `size="icon"` and a full radius), Input, Textarea, Select, Checkbox, RadioGroup, Switch, Tabs, Card, Badge, Alert, Dialog, Sheet (bottom on phone, for the calendar and confirmations only; never for choosing a food), Popover and DropdownMenu, Calendar (custom three-level wrapper), Table / Data Table, Progress, Skeleton, Sonner toast, Tooltip, Command is not used for food search any more (the live search is a page: Input with `type="search"` plus a plain list of food rows), Form (react-hook-form + Zod for the validation messages in section 6). Reuse blocks: login, sidebar (section 4.2), dashboard. Custom: food row (three lines, quick-add) and food table pattern (below), items list, calorie ring, macro donut, water card, source badge, parse review list, Calendar drill-down, friend diary banner.

**Table and food-row pattern (structure only, Nutrelia branding).** Round 4: tables get the meal band, slate header band, zebra rows and bold total rows (global rule "Table style"); search results use the three-line food row (SCR-10). Where the older text below says "result rows 48 px" or "3 px line on the column header", the round 4 rules win (food rows about 72 to 84 px; macro dot plus 3 px line). The diary table (Food then nutrient columns, header row per meal, Add food link, subtotal row, and a Totals / Your Daily Goal / Exercise / Remaining block under the same columns) and the search result row (bold name, muted "source · serving · calories", calories on the right, hover and selected states) follow the structure people know from established food-diary apps. This is a layout convention only: no other product's name, logo, colours or artwork are used, and everything is drawn with the Nutrelia tokens above. Row heights: table rows 40 px, result rows 48 px minimum. Macro colours appear as a dot and a 3 px line on the column header with the name written out. **Table rule:** see the "Table rule (single line)" row in the global rules (section 6): no wrapping, truncate with tooltip, right-aligned numbers, scroll wrapper per table.

**Source badges** (LOG-SRC): one neutral style with text always shown (Nutrelia and its seeded foods use the brand tint, all others neutral). The requirement for a different colour per origin (LOG-SRC-05) is not applied because it would add six one-off colours (Q3).

**Icons:** one set (Lucide, as shipped with shadcn/ui), 20 px, 2 px stroke, always with a text label nearby or an accessible name.

**Motion:** 200 to 300 ms ease-out; ring fill and count-up; cards do not lift on hover (kept calm). All off under `prefers-reduced-motion`.

## 8. Accessibility Requirements (WCAG 2.2 AA), project-wide

REQUIREMENTS NFR-05 says WCAG 2.1 AA; this spec targets 2.2 AA, which includes 2.1 (A-12).

| Area | Rule |
|------|------|
| Contrast | Calculated for palette B (full table in `wireframes/palette-options.html`), light / dark: body text 16.8 / 17.1:1 on `--bg` (17.9 / 15.5:1 on `--surface-solid`); secondary text 7.1 / 10.4:1 on `--bg` (7.6 / 9.5:1 on `--surface-solid`); link and secondary button text 5.1 / 10.1:1 on `--bg` (5.5 / 9.2:1 on `--surface-solid`); text on an error fill (`--on-error` on `--error`) 7.6 / 5.8:1; primary button text 5.5 / 7.8:1; menu text 13.4 / 14.5:1, menu group labels 5.7 / 7.4:1, active item 8.3 / 8.4:1, menu Add food text 5.5 / 7.8:1; table header text 14.0 / 11.8:1; meal band text 15.5 / 11.3:1; Remaining row on `--foot-bg`: under 5.4 / 8.5:1, slightly over 5.2 / 8.9:1, well over 6.7 / 5.4:1; input border 4.8 / 5.0:1 (3:1 needed); focus ring 5.5 / 9.2:1; macro dots, bars and underlines 4.4 or more (3:1 needed); logo glyph 3.7 / 7.8:1 (non-text). Macro colours are never used for text. Text on glass over the background blobs: test the worst case (surface is 80% opaque). Token values are expected to pass and must be verified with an automated scan (axe) and a manual check in both themes. Warning text on tinted backgrounds is the tightest case. |
| Colour is never the only cue | Over/under target, status, macro identity (name next to the colour), source (text), calendar markers (dot plus outline plus fill), chart days (text label). |
| Keyboard | Everything operable by keyboard; logical tab order; skip link "Skip to main content"; visible focus ring 3 px `--brand-ink` with 2 px offset on every focusable element, except inside the inverted toast where the ring on the Undo and close buttons is `--bg` (section 7, Toast focus ring) (2.4.7, 2.4.11 focus not obscured: sticky headers and the pinned summary use scroll padding so focus is never hidden); calendar arrow keys, Enter, Esc (CAL-06). The app defines no keyboard shortcut of its own in v1.0 (4.3); a shortcut needs an entry here first. |
| Target size | 44 px below 768 px and 40 px from 768 px for buttons, inputs, tabs and switches (both above the 24 px minimum of 2.5.8). Table icon buttons are 40 px on the website. |
| Dragging | The upload dropzone also has a button (2.5.7); no feature needs drag. |
| Focus management | Dialogs and sheets trap focus, set initial focus (first field, or the cancel button for destructive dialogs), `Esc` closes, focus returns to the trigger. On route change focus moves to the page H1 and the title updates. After delete, focus moves to the next row. |
| Forms | Visible label above every input; hints linked with `aria-describedby`; errors linked and announced (`role="alert"` on summary, inline error per field); no placeholder-only labels; `autocomplete` attributes; do not ask for the same data twice in one flow (3.3.7: use Back with values kept); no cognitive tests (3.3.8: password managers and paste allowed). |
| Live search | Search results are a plain list of rows; each row's controls are reached with Tab in this order: Servings, Serving size, + (a tick box first in Select several mode); every + has a descriptive `aria-label` ("Add Chapathi (whole wheat) to Dinner"); a debounced polite `role="status"` line announces "Showing N of M foods matching ..." or "No foods match ..."; filter changes are announced the same way; focus is never moved by an update. |
| Screen readers | Landmarks (header, nav, main); tables with captions and header cells; icon buttons named; progress rings and bars expose name, value, max; toasts and parse status in polite live regions; loading regions `aria-busy`. |
| Motion | `prefers-reduced-motion` turns off ring fill, count-up, skeleton shimmer, sheet slide, menu push, meter fill and the button spinner (static icon beside the changed label). Animation and transition are `none` (computed 0s); the `0.01ms` idiom is not used (4.4). No auto-playing content. |
| Zoom and reflow | Usable at 200% zoom and 320 px width without horizontal scrolling; body text is 14 px (12 px small text is never the only carrier of key information); text spacing overrides do not clip; single-line table cells scroll inside their wrapper at zoom instead of wrapping. |
| Language and time | `lang="en"`, dates written with the month name ("18 Nov 2026"), no time limits except the 5 s Undo (pauses on hover or focus, A-07) and link expiries which are stated in text. |
| Auth | Login and reset pages allow password managers; lock-out message explains the wait. |

## 9. FR to Screen Coverage

| FR / NFR | Screens | Journeys |
|----------|---------|----------|
| AUTH-01, 02, 03, 10 | SCR-02, 03 | UJ-01 |
| AUTH-12 (reserved User IDs) | SCR-02 (error: "admin" is reserved) | UJ-01 |
| AUTH-04, 05, 06, 07, 11 | SCR-04, 05, 20 | UJ-09, 10 |
| AUTH-08 (COULD) | Not designed (Sign in with Google slot reserved under Log in) | n/a |
| AUTH-09 | SCR-20, 31 (30-day deletion grace) | UJ-09 |
| PROF-01, 03, 04 | SCR-02 (4.9.2), 06, 20 | UJ-01, 09 |
| NFR-14 (consent notice and privacy policy draft) | SCR-02 (4.9.2), SCR-32 (4.9.3) | UJ-01 |
| PROF-05 (profile fields, 4-step onboarding, editable in Settings) | SCR-06 steps 1 to 3, SCR-07, SCR-20 (profile photo: initials avatar in v1.0, see 9.1) | UJ-01, 09 |
| PROF-02 | SCR-08, 22 | UJ-12 |
| TGT-01, 02, 03, 05 | SCR-07, 20, 21 | UJ-01, 09 |
| TGT-06 (guideline setting) | SCR-06 step 1 (Country picks the guideline), SCR-20 (guideline select) | UJ-01, 09 |
| TGT-07 (safety rule) | SCR-06 step 3, SCR-07, SCR-20, SCR-21; states in 6.T | UJ-01, 09 (recovery paths) |
| TGT-04 | SCR-21, 09 ("View all nutrients") | UJ-03 |
| UI-CAP-01 to 03 | All food and name displays; SCR-06, 15 | all |
| FDB-01 to 06, 09, 11, 13 | SCR-15, 14, 23, 25 (FDB-09 and FDB-11 on SCR-14 and SCR-15; FDB-13 is the shared editor SCR-15) | UJ-05, 11 |
| FDB-07, 08 (data setup, not user-facing) | n/a (surfaces as source badges and search tiers: SCR-13) | UJ-05 |
| FDB-10 | SCR-14, 23 | UJ-05, 11 |
| FDB-12 (Recipes, in v1 by decision Q15) | SCR-29, 30, 14, 10 (Recipes tab) | UJ-13 |
| IMP-01 to 06 | SCR-16 (merge choices), 23 | UJ-06, 11 |
| LOG-01 to 06 | SCR-09 (summary at the bottom), SCR-17 | UJ-03 |
| LOG-07 to 13, 17, 18, 20 | SCR-10 (full page; SCR-13 uses the same page): LOG-17 live search, LOG-18 quick-add (+); SCR-28 (meal chooser): LOG-20 | UJ-02, 05 |
| LOG-14, 15 | SCR-12 | UJ-04 |
| LOG-16 | SCR-19 | UJ-08 |
| CAL-01 to 07 | SCR-11 (and SCR-12, 17, 19) | UJ-04 |
| LOG-SRC-01 to 05 | SCR-09, 10, 13, 14, 15, 19 | UJ-02, 05 |
| LOG-UI-01 to 14 | SCR-09, 21 (Diary columns tab, up to 7; LOG-UI-01 shows 7 nutrient columns by default, Q17; LOG-UI-14 reduced to a slim bar) | UJ-03 |
| WAT-01 to 06 | SCR-09, 08, 21, 22 | UJ-03, 12 |
| WAT-07 (COULD) | Not designed | n/a |
| ACT-01 to 05 | SCR-17, 08, 22 | UJ-07 |
| SHR-01 to 09 | SCR-18, 19, 26 | UJ-08 |
| ADM-01 to 04 | SCR-23, 25 (Bulk Upload, Duplicates, Merge, Audit log drawn) | UJ-11 |
| NFR-01, 02 | SCR-10, 13 (skeleton, partial failure) | UJ-02, 05 |
| DS-01 (design system and app shell) | Sections 4.1, 4.2, 7 and 8; every screen | all |
| NFR-05, 06 | Sections 7 and 8; every screen | all |
| NFR-10 | All copy is in this spec so it can move to one string file | all |
| Section 12.3 PWA / install | Install prompt and offline banner: see global rules; no dedicated screen (Q16) | all |

Not user-facing, no screen: AUTH-03 link email content (an email template, copy to be written by the product-owner), NFR-03, 04, 07, 08, 09, section 10 data model.

### 9.1 Architecture alignment (architecture section 12 rows 10, 11, 13, 14, 15; consistency finding F-03)
The approved screens stay as drawn. For v1.0 the architecture limits what is shown; UX acknowledges each row and records what changes on screen. Hidden items are not disabled; they are not rendered until their FR ships.

| Arch row | v1.0 decision | What changes in this spec for v1.0 | Returns when |
|----------|---------------|------------------------------------|--------------|
| 10 | Home (SCR-08 Dashboard) is v1.1 (DASH-01); the signed-in landing is the Diary for today | After sign-in and after "Looks good, start logging" the user lands on the Diary (SCR-09, today). SCR-31 (deletion banner), the first-time hint and the empty "Log your first meal" text show on the Diary. SCR-08 and the Home item are not rendered. Spec text that says "first screen (Home)" reads "the Diary" in v1.0 | DASH-01 (v1.1) |
| 11 | Navigation items appear as their features ship (A-ARCH-04) | Bottom bar below 768 px: **Diary, Foods, More** (three items; More holds Settings and Log out). Side menu: Track > Diary; Foods > My Foods; Settings and Log out as drawn. Home, Activity, Friends, Progress are not rendered; bar spacing and 44 px targets unchanged | Each item with its FR (DASH-01, ACT, SHR, PRG) |
| 13 | Add food shows **All** and **My Foods** tabs (Recent, Frequent, Meals, Recipes are v1.1; LOG-19 Select several v1.1) | SCR-10 and SCR-13 render two tabs; the Source filter lists **Personal, INDB, IFCT 2017**. The Recipes tab, Select several and the recipe screens SCR-29 and SCR-30 are not rendered in v1.0 (FDB-12 is v1.1) | LOG-05, LOG-19, FDB-12 (v1.1) |
| 14 | Profile photo is v1.1 (A-ARCH-05); initials avatar | SCR-20 has no photo upload; its copy ("Choose a JPG or PNG smaller than 2 MB.") is not rendered. Avatar: shadcn `Avatar` with `AvatarFallback`, up to two initials by the rule in 4.3 (first letters of the first two words, in capitals), shown in the header or side menu footer; decorative (`aria-hidden`) with the name written beside it. No new token (muted background, normal text colour) | Photo with SHR (v1.1) |
| 15 | Settings > Diary column chooser (LOG-UI-02) is v1.1; fixed default 7 columns | SCR-21 Diary tab is not rendered. The Diary shows the fixed 7: Calories, Carbs, Fat, Protein, Fiber, Sugar, Sodium (`config/diary-columns.ts`). The drawn tab, limit messages and A-23 stay as the v1.1 design | LOG-UI-02 (v1.1) |

Tabs of SCR-20 and SCR-21 in v1.0: Profile, Targets, Security and My data are in scope. Whether Water and Sharing tabs are rendered in v1.0 is not stated in architecture section 12 (Sharing depends on SHR, v1.1); see "Issues for other roles".


## 10. Usability Risks & Validation Plan

| Risk | Why | Mitigation in the design |
|------|-----|--------------------------|
| Users do not trust parsed results | Free text can match the wrong food | Review step shows what was understood and the source badge; remembered choices; easy Undo |
| Source badge text overwhelms rows (longest: "MyFitnessPal to Nutrelia - Edited") | LOG-SRC wording | Shortened form on phone with tooltip; Q3, Q9 |
| Four-tab plus More navigation hides Friends and Progress | Q2 | Badge on More for friend requests; test discoverability |
| Free-text examples teach slowly | Users type full sentences | Placeholder and hint show comma and quantity; test with 5 first-time users |
| Targets look "wrong" to Indian users | Guideline wording | Transparent "How we worked this out"; editable; Q5 |
| Import preview too technical | Flags like "per-unit values differ" | Plain wording per flag; fix-in-place; test with the owner's real exports |
| Live search feels jumpy or noisy for screen reader users | Results update on typing | 300 ms pause, previous results stay until new ones arrive, one debounced announcement; test with a screen reader (Task: find Chapathi) |
| Eight diary columns are too wide for small laptops | Single-line rule | Scroll wrapper, first column kept, user can hide columns (Q17, Q18); test at 1024 px |
| Quick-add + is too easy: users add the wrong serving without noticing | + adds at the amount shown on the row, with no confirmation | The row shows the amount and calories right next to +; toast with Undo and the "Added" state; Q21; test: 5 users add "Chapathi 2" and say what was added |
| Compact Servings and Serving size controls (28 px) are hard to hit or read | Three lines in 72 to 84 px | Visible labels, 8 px spacing, 44 px on phone; test with 5 users on a laptop |
| Users still look for a detail view | Old habit from the panel layout | The page hint says every row shows its calories and nutrients; test: "How much protein is in Dal Tadka?" without clicking |
| Safety advice is read as a rejection, or as medical advice | Users who are pregnant, breastfeeding or underweight meet a disabled Lose option and a floor on calories | Banner says what we did and why in plain words, gives one next step (doctor or dietitian), keeps every other edit possible; copy to be validated with the dietitian (D-008, H5); test with 3 participants who are told the persona is pregnant or has BMI 17.5 |
| Privacy surprise: sharing defaults to ON | Requirement says ON | One-line notice on accept; Q12 |
| iOS Safari zooms the page when a small field gets focus | Fields were 14 px; Q29 ruled 16 px below 768 px (4.6) | 16 px field text on phone; no `maximum-scale`. Residual risks: long placeholders cut at 320 px and Textareas 9 px taller; test on a real iPhone (Q29-AC-8) |

**Usability test plan** (5 to 8 participants, phone first, include 2 first-time non-technical users). Tasks and success measures:

| Task | Success measure |
|------|-----------------|
| Create an account and finish onboarding | Done in under 2 minutes, no help, 0 errors that block |
| Log "Chapathi 2, Dal 1 cup" for Lunch | Done in under 30 s; 90% understand the items list and final check without help |
| Add "Chapathi" to Dinner with the + on the row, then undo it | 90% under 20 s; 100% notice the toast and Undo |
| Say the protein in Dal Tadka and Dal Makhani without opening anything | 90% read it from the rows within 10 s |
| Narrow a food search by editing the text and the Source filter | 90% see the list change without looking for a Search button |
| Resolve an ambiguous food and a not-found food | 80% complete unaided |
| Find how many calories are left today | 100% in under 5 s |
| Copy yesterday's Breakfast to today | 90% under 20 s |
| Log 30 minutes of brisk walking | 90% under 40 s |
| Invite a friend by User ID, then switch sharing off | 80% unaided; 100% can say who can see their diary |
| Import a MyFitnessPal PDF and fix one flagged row | 80% complete; no one imports blindly |
| Read-aloud check: "what does this label mean?" for source badges | 70% describe it correctly |
| Screen reader and keyboard-only run of Log in, Add food, Diary | 0 blockers |
| On an iPhone, tap into every field of Register and Log in | 0 page zooms after focus; 0 users report text that looks too large or cut off (Q29-AC-8) |
| As a persona with BMI 17.5, try to choose Lose, then try to save 1,200 kcal when maintenance is 1,650 | 100% say why Lose is unavailable without help; 100% understand what to enter instead; 0 think the app is broken |

## 11. Open Questions and Assumptions

**Open questions** (owner Santhosh, needed before G2; the same list with options is in `review-notes.md`)

| ID | Question | Needed by |
|----|----------|-----------|
| Q1 to Q23 | **Answered 2026-11-19**, see "Decisions (Santhosh, 2026-11-19)" in `review-notes.md`. Round 5 designs the changed answers: Q11 (merge confirmation), Q13 (30-day grace), Q14 (admin tools), Q15 (recipes), Q17 and Q18 (7 columns, user choice), Q19 (no header search), Q23a to Q23c (palette B, Settings in the user card, meal chooser). | Done |
| Q24 | On the Diary and Dashboard the page-level "Add food" primary and the menu "Add food" button both open the same meal chooser. Keep both, or drop the page-level button on those two screens? | G2 |
| Q25 | The decision says logging in within 30 days cancels the deletion; the brief also asks for a banner with "Cancel deletion" and "Continue". Drawn: logging in does not cancel by itself; the user chooses on the banner. Confirm, or make login cancel automatically (banner becomes "Welcome back, deletion cancelled" with Undo). | G2 |
| Q26 | Import wording and effect: "Merge with my <food>" keeps your food and fills empty nutrients from the file; "Keep both" adds "<food> (MyFitnessPal)". Confirm the effect and the names. | G2 |
| Q27 | When a food used in a recipe is edited or merged by an admin, does the recipe use the new values (drawn: yes, past diary days never change)? Alternative: recipes keep a snapshot. | G3 |
| Q30 | **Closed 2026-12-15 (architecture 1.0.18 rule 4, option (c)).** "Wrong email?" opens an in-place step with New email and Password and the User ID read-only; it runs the existing login path, then changes the email of the person's own unverified account. Option (a) (a new register replacing the account) was rejected for squatting and takeover; option (b) (purging unverified accounts) is a product-owner backlog option. Written in 4.8.3. Whether the step stays in NUT-117 or becomes its own story is the product-owner's call. | Closed |
| Q29 | **Decided 2026-12-15 (Santhosh): Option A.** Input, textarea, select and date text is 16 px below 768 px and 14 px from 768 px; labels, helper text and everything else are unchanged; field height stays 44 / 40. Written in 4.1, 4.6 and the `--fs-input` token (section 7). Do not use `maximum-scale=1`. Original proposal raised in GitHub issue 21. | Closed. Story: Sprint 2 (acceptance criteria in 4.6) |
| Q28 | On phone, do the chosen diary columns appear only in the day summary (drawn, A-23), or should the user pick which two extra values show on each food row? | G3 |
| Q16 | PWA: decided read-only offline for the current day (A-06). | Done |

**Assumptions**

| ID | Assumption |
|----|-----------|
| A-01 | Persona ages and habits are illustrative, to be validated. |
| A-02 | User ID and email cannot be changed after signup (requirements do not say). |
| A-03 | The "How we worked this out" explanation uses the formulas in REQUIREMENTS 3.3 once the dietitian config exists. |
| A-04 | Numeric limits (height, weight, calories, file size 20 MB, 30 items per entry, text lengths) are placeholders to confirm with the architect and product manager. |
| A-05 | Diet preference ranks results and never hides them. |
| A-06 | Offline mode in v1 is read-only for the current diary day (PWA is required; offline writes are not specified). |
| A-07 | Undo toast timer pauses on hover or keyboard focus. |
| A-08 | Keyboard shortcuts are optional extras, never the only way. |
| A-09 | "Clear meal" uses the Undo toast rather than a dialog for consistency. |
| A-10 | Friend viewer wording and the "Shared by" card are new copy. |
| A-11 | shadcn/ui, Tailwind and Framer Motion are used per `UI_LIBRARY` and REQUIREMENTS 2.3. This spec only names components; architecture is not decided here. |
| A-12 | Accessibility target is WCAG 2.2 AA (stricter than NFR-05's 2.1 AA). |
| A-14 | Protein and fiber are minimum targets: going over is shown as "Goal met", not as a warning (the over-target colours in LOG-UI-08 apply to calories, carbs, fat and sugar). To confirm. |
| A-15 | In the sample data, target numbers (1,800 kcal etc.) are illustrative and not computed from the sample profile; they must be replaced by real formula output in build. |
| A-16 | Live search waits about 300 ms after the last keystroke; first page 20 rows with "Show more results". |
| A-17 | Wide tables keep the first column visible while scrolling sideways (sticky) in the build. |
| A-18 | Sodium goal 2,300 mg and Rohan K.'s goals in the samples are illustrative only. |
| A-19 | The meal chooser (SCR-28) pre-highlights, and the "Add to" select on Find a food defaults to, the meal that fits the time of day (before 11:00 Breakfast, 11:00 to 15:00 Lunch, 15:00 to 18:00 Snacks, after 18:00 Dinner) unless a meal is chosen; the user can change the "Add to" select. |
| A-20 | In the several-items layout, + on a row means "use this food for this item"; the actual logging happens with "Add N foods". |
| A-21 | The meal chooser applies to the day being viewed in the Diary, otherwise to today; it shows that day's per-meal calories. |
| A-22 | The meal chooser highlight does not use history (for example "you usually log lunch late"); it is the time rule only. |
| A-23 | On phone the user's chosen diary columns appear in the day summary table; the stacked food rows keep calories and Carbs, Fat, Protein (Q28). |
| A-24 | "Merge all N" in the import sets every merge row to "Merge with my <food>"; the user can still change single rows afterwards. |
| A-25 | Admin Bulk Upload limits (5 MB, 2,000 rows) and the 85% similarity cut-off for held-back rows are placeholders (A-04, Q10). |
| A-26 | Recipe servings are 0.5 to 50 in steps of 0.5; the same food added twice shows as two lines; recipe totals are recomputed from the ingredients when the recipe is opened (Q27). |
| A-27 | A reminder email is sent 3 days before a scheduled account deletion. Wording to be written by the product-owner. |
| A-28 | TGT-07 copy: the banner names the reason (pregnancy, breastfeeding, BMI below the threshold), says Lose is not available, and points to a doctor or dietitian. Final wording needs the dietitian's review (D-008, H5); strings live in `en.json` and the threshold is read from `config/nutrition-guidelines.ts`, never typed into copy (NFR-18). |
| A-29 | While the rule applies, Weekly rate is hidden for every goal and not required, because recommended targets use maintenance energy with a weekly rate of 0 (architecture section 4). Gain stays selectable; its targets are maintenance. Architect to confirm that Gain is not given a surplus while the rule applies. |
| A-30 | The advice banner also shows on SCR-21 Targets (EPIC-03 EAC-3 lists SCR-06 step 3, SCR-07 and SCR-20). It is the same component, because that is where the calorie refusal and the EAC-6 notice appear. PO to accept or remove. |
| A-31 | The refusal for calories below maintenance is shown as a field error and the entered value is kept (EPIC-03 EAC-5). The server's error code for it is not named in architecture section 4; the UI maps whatever code it returns to the message in 6.T. |
| A-13 | The sugar limit shown in the sample diary (22 g) is the ICMR "added sugar under 5% of calories" value applied to total sugar because food data only stores total sugar (Q6). |

**Issues for other roles**
- product-manager: NFR-05 says WCAG 2.1 AA; recommend 2.2 AA. Section 12.2 gradient buttons fail contrast (Q1). LOG-SRC-05 per-origin colours conflict with the single-palette direction (Q3).
- solution-architect: feasibility check for Calendar drill-down on a bottom sheet, offline diary, and the 3-second external search timeout with partial results. Round 3 adds: a live search endpoint that returns counts per source and tab for the current text (for "Showing N of M" and the Source filter counts), request cancellation for the 300 ms debounced typing, and search state in the URL.
- product-manager: round 3 changes the requirements text in places: LOG-UI-01/02 (6 default columns, up to 6) vs 7 nutrient columns shown now (Q17, Q18); LOG-UI-14 (pinned summary) reduced to a slim bar with the full summary at the bottom; LOG-07 to 13 describe the "free-text box" and review as steps, now a full page instead of a dialog or sheet; type scale 24/18/14/12 px replaces the larger scale. Please update REQUIREMENTS.md and log the change.
- solution-architect (round 4): rows need per-food nutrition for the default serving and a way to recompute a row from Servings and Serving size without a round trip (client-side from per-100 g values and unit weights), a quick-add endpoint that returns an undo token, and search results that include the macros for every row (the detail-panel fetch is gone). Please confirm feasibility within NFR-01.
- product-manager (round 4): LOG-09 and LOG-10 describe choosing a food and then setting servings; the new flow sets servings on the row and adds with one press. Please confirm the wording of those requirements and log the change.
- product-manager (round 5): REQUIREMENTS.md must reflect the 2026-11-19 decisions: LOG-UI-01/02 (7 default, maximum 7), FDB-12 now in v1 scope, AUTH-09 / PROF delete with a 30-day grace period (and what the friends see in that time), IMP-0x per-row merge confirmation, LOG-07 menu Add food asks for the meal first, palette B tokens. Please log them in the decision log.
- solution-architect (round 5): feasibility of soft-delete with a 30-day purge job and the "hidden from friends" rule, recipe nutrition recomputed from ingredients (Q27), admin merge that repoints diary entries and recipes while past diary days keep snapshots, bulk upload validation preview without writing, and the audit log before and after storage.

- solution-architect (0.7, TGT-07): (a) confirm A-29, that Gain gets maintenance targets and no weekly rate while the rule applies; (b) name the server error for "calories below maintenance" (architecture section 4 names only `GOAL_LOSE_BLOCKED`), see A-31; (c) the Lose option needs an accessible reason: native `disabled` radios leave the tab order, so the spec uses visible hint text plus a hidden label; if a focusable `aria-disabled` item is cheap, prefer it.
- product-owner (0.7): accept or drop A-30 (advice banner also on SCR-21; EPIC-03 EAC-3 lists SCR-06 step 3, SCR-07, SCR-20). The EPIC-03 Dependencies note "UX has no designed state" can be closed by pointing at section 6.T. Also state whether the Water and Sharing tabs of SCR-21 are rendered in v1.0 (architecture section 12 is silent; Sharing needs SHR, v1.1).
- product-manager / dietitian (0.7): the TGT-07 copy in 6.T is plain-language and needs the dietitian's review with the constants (D-008, H5).
- business-analyst: confirm whether user ID and email are editable and what happens to friends if a User ID changes.
- product-manager (0.9.3, Q29): one line for the PRD/NFR-05 (accessibility and mobile usability): "Text inside form fields is 16 px below 768 px and 14 px from 768 px (decision of 2026-12-15); the viewport must stay user-scalable (WCAG 1.4.4)." No FR changes. The PRD also holds the "type sizes never change with width" wording in the design-system line if it was copied there; please add the exception.
- scrum-master (0.9.3, Q29): raise one Sprint 2 story, size small, "Form field text is 16 px below 768 px (Q29)", linked to Q29, D-entry for Q29 and section 4.6; acceptance criteria Q29-AC-1 to Q29-AC-10 in section 4.6 are the story ACs (AC-8 is a manual iPhone check, assign to the delivery lead or the QA human-check list). Order it before the first Sprint 2 form, and plan it together with NUT-107/108 (same auth components, section 4.6 last row).
- solution-architect / developer (0.9.3, Q29): confirm the repo's shadcn/ui `Input`, `Textarea`, `Select`, `Command` input use `text-base md:text-sm` (or add it) and that the root layout viewport has no `maximum-scale`.
- product-owner and scrum-master (0.9.12, NUT-115 QLT-05): **a follow-up story is needed.** Proposed title "Long values and placeholders in form fields end with an ellipsis (Q29)", size XS, linked to NUT-115, Q29 and section 4.6.2; the draft acceptance criteria are Q29-AC-13 to Q29-AC-15 in 4.6.2; not a G8 blocker; place it in Sprint 3 or the first free Sprint 2 slot. Product-owner words the ACs and scrum-master creates the Jira story (search label `aiid-STORY-<epic.nn>` first).
- developer (0.9.12, NUT-115 STD-04): the token oracle (`tests/design/token-oracle.ts`) and the NUT-14 mirror (`tests/acceptance/nut-14/ux-tokens.ts`) should list `--field-py` as section 7 now does; a code and test change, not a UX edit.



## 12. Change Log

| Version | Date | Change | Source |
|---------|------|--------|--------|
| 0.6 | 2026-11-19 | Round 5: decisions Q1 to Q23 applied, palette B, designed side menu, admin tools, recipes, 30-day deletion grace. Approved by the delivery lead. | review-notes.md |
| 0.7.2 | 2026-12-05 | Corrective only. Section 7: toast look (surface `--text`, text `--bg`, 12 px radius, Inter, `--shadow`; Undo styled as ghost with `--bg` text) and toast focus ring table. Section 8: Keyboard row names the toast exception. No look-and-feel change: all values come from the approved wireframe and existing tokens. | NUT-14 review QLT-01, QLT-02, QLT-11 |
| 0.8 | 2026-12-11 | Additive only. New 4.3 (app shell details): expanded menu pushes content at 768 to 1023 px (OQ-5c), Ctrl/Cmd+B and drag rail removed (OQ-7), header landmark content per width, logo link, bottom-bar surface and pill tokens, one-tab layout, page titles, test-version banner with no live role and size limits, initials rule (OQ-4, 6, 8, 9). Notes in 4.1, section 8 keyboard row and 9.1 row 14 aligned. No token added. | NUT-15 open questions (PO comment 14694) |
| 0.9 | 2026-12-11 | Additive, plus one copy fix. New 4.4 (Sprint 1 rulings): Log out only when the menu is expanded (rail and collapsed), page titles for Register, Log in and More, signed-in visitor redirect, Log in and Register links, `/more` renders at every width, one message per field, 429 and 500 copy, focus after errors, button loading label, under-18 block precedence and placement, date of birth field details, strict reduced motion and static spinner, Q29 left open, OQ-5c and OQ-7 confirmed. 4.3: tooltip only while the label is hidden (QLT-05). Copy fix: User ID message now names the underscore. SCR-02, SCR-04, SCR-27, 4.2 user card, section 8 Motion aligned. No token added. | NUT-17, NUT-18, NUT-19, NUT-16 open UX questions (QA OQ-3, OQ-4, OQ-5; scrum-master 14720 to 14723); NUT-15 review QLT-05 |
| 0.9.1 | 2026-12-13 | Merge only, no content change. Union of 0.7.2 (PR #31, branch `docs/NUT-1-status-sprint-01-c`: section 7 toast look and toast focus ring, section 8 Keyboard row toast exception) and 0.8 and 0.9 (`master`, NUT-15 commit c979b6c and earlier: sections 4.3 and 4.4, section 8 Keyboard row shortcut sentence and Motion row). Both Keyboard-row additions kept in one row. Done by solution-architect as a mechanical merge; ux-expert to confirm. | Merge of `origin/master` into PR #31 (gate-log NUT-17 story gate, ruling 9) |
| 0.9.3 | 2026-12-15 | Additive only. Q29 decided by the delivery lead, Option A: new 4.6 (16 px field text below 768 px, 14 px from 768 px; component list, what stays 14 px, height and line-height, width impact, interaction with NUT-107/108, acceptance criteria Q29-AC-1 to 10). 4.1 typography row and principle 5 carry the one exception; 4.4 row updated; section 7 new token `--fs-input` and `--fs-body` use list; section 10 risk row and test task; section 11 Q29 closed; Issues for other roles. | Q29, project-state row Q29; delivery lead decision 2026-12-15 |
| 0.9.4 | 2026-12-15 | Additive only. New 4.7: (1) final copy for the preview sign-up message to a non-test email address (NUT-98 AC-4): "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address.", field error under Email on submit only, no account enumeration; (2) interim ruling for NUT-97: the locked state has no "Reset my password" until STORY-02.04 adds it (target `/forgot-password`) together with the "Forgot your password?" link. (3) 4.7.3: sign-up throttle refusal text "Too many sign-up attempts for now. We have not created an account. Please wait a while and try again." (no duration, same for every key); the 4.4 "library limiter 429" row is retired. SCR-02 and SCR-04 point to 4.7. | Sprint 2 planning, consistency G-3 and G-4, IMP-S2-03, NUT-97 open item |
| 0.9.5 | 2026-12-15 | Additive only. 4.7.2: field-by-field table for the locked log-in state (User ID editable, password disabled, Log in button `aria-disabled` and focusable, focus rule, no timer) and the unlocked Register refusal; answers QA-OQ-5 of NUT-97. | NUT-97 QA test design, QA-OQ-5 |
| 0.9.6 | 2026-12-15 | Additive only. 4.7.2: focus rule keyed on where focus is when the lock engages (a mouse click on Log in leaves focus in the password input, so it moves to User ID; button focus stays), Show password toggle disabled and password re-hidden while locked, tab order and Testable row aligned. 4.7.3: shown password re-hidden after any register refusal. No new AC. | NUT-97 quality review QLT-08, QLT-05, QLT-06 |
| 0.9.2 | 2026-12-14 | Additive only. New 4.5: required-field convention (`aria-required`, one visible line when all fields are required, "(optional)" otherwise) and acceptance of `keepFocusOnPress`; closes C58. | NUT-19 gate D-033 |
| 0.7.1 | 2026-12-04 | Corrective only. Section 7: added `--on-error` and `--calories` (values from the approved wireframe), dark `--shadow`, `--tap` breakpoint 768 px, `size="icon"` clarification, logo glow and background blobs, Sonner 5 s. Section 8: corrected contrast figures (body, secondary, link, Remaining, logo glyph), target-size breakpoint. Section 11: Q29 recorded as a proposal (16 px inputs on phone). No approved look-and-feel changed. | GitHub issue 21 (NUT-14 QA design) |
| 0.7 | 2026-12-03 | Additive only. New 6.T: TGT-07 states (Lose disabled with reason, advice banner on SCR-06 step 3, SCR-07, SCR-20, and SCR-21, refusal for calories below maintenance, EAC-6 notice) with copy and accessibility. Section 9: added AUTH-12, PROF-05, TGT-06, TGT-07, FDB-09, 11, 13, LOG-17, 18, 20, DS-01. New 9.1: acknowledgement of architecture section 12 rows 10, 11, 13, 14, 15. SCR inventory, UJ-01, UJ-09, risks, test task and assumptions A-28 to A-31 updated. | consistency-report F-01 (Major), F-02 and F-03 (Minor); EPIC-03 EAC-3, 4, 5, 6; D-007; architecture section 4 and A-ARCH-09 |
| 0.9.7 | 2026-12-15 | Additive only. New 4.8: (1) NUT-116: `global-error` reuses the four strings of `error-page.en.json` unchanged, with structure, title, dark-mode and focus rules; the request ID of an `INTERNAL` result is never shown (header, logs and Sentry only; revisit when users beyond the delivery group exist). (2) NUT-117 / SCR-03: exact copy for Check your email (neutral), Send a new link, Email confirmed (no toast) and This link has expired; "Open my email app" removed; 60 s cooldown starts on arrival with an `aria-disabled` focusable button, a visible countdown that is not announced, and one polite status region; rate-limit text aligned with 4.7.3 ("a while", no number); test-mailbox note while the outbox transport is active; "Wrong email? Go back" keeps User ID, Email and Date of birth and clears Password and the disclaimer. One line depends on OQ-1 (the verified-page button for a signed-in visitor). SCR-02/03 and SCR-24 point to 4.8. New open question Q30. | NUT-116 and NUT-117 UX questions, Sprint 2 |
| 0.9.8 | 2026-12-15 | Additive only. New 4.6.1: intended behaviour for iPhones in landscape (no focus zoom on any phone in either orientation; `--fs-input` is also 16 px under `(pointer: coarse) and (max-height: 500px)`; Q29-AC-11 and AC-12 proposed; notice to the delivery lead with a fallback). 4.5 R-1 gains the axe row: `aria-required` stays on every required input; axe-core 4.14.1 passes `aria-allowed-attr` on `type=date` and `type=password`; scoped-exclusion rule if a later axe disagrees. Section 7 token row cross-referenced. | NUT-115 OQ-2 and NUT-107 R-2 from the QA test designs |
| 0.9.9 | 2026-12-15 | Additive only, follows architecture 1.0.18 (NUT-117 OQ-1, OQ-2, Q30). 4.8.2: the verified page offers "Go to my diary" for a visitor with a session (the OQ-1 dependency is gone); the mail link is `/verify-email#token=...` so a "Checking your link..." state (after 300 ms, focus to the result H1) is added; "Only the newest link works" and the "newer link" sentence are removed because several links can be live; "Wrong email? Go back" becomes "Wrong email? Change it". New 4.8.3: the Change your email step (User ID read-only, New email, Password; copy, focus, wrong-credentials text, throttle text, success, already-confirmed case). Q30 closed. | Architecture 1.0.18 rulings, Jira comment 15289 |
| 0.9.10 | 2026-12-15 | Additive only. New 4.9: (1) SCR-09 unverified banner (title, body, resend with the 4.8.2 cooldown and `RATE_LIMITED` text, not `role=alert`, blocked controls keep a visible hint); (2) SCR-02 gets two separate required checkboxes, Health disclaimer with its paragraph and Privacy consent with a link, labels, errors, validation on submit, precedence and focus (legal wording PLACEHOLDER); (3) new SCR-32 `/privacy` page structure and the draft notice; (4) SCR-05 success is an inline page, no toast, no redirect, and the expired reset link says 30 minutes. SCR-02 field table, SCR-05, SCR-09 state row, inventory and coverage updated. | NUT-117, NUT-118, NUT-119, NUT-120 UX items, Sprint 2 |
| 0.9.11 | 2026-12-15 | Additive only. 4.9.4: exact copy and states for SCR-05 step 1 (Forgot your password?, "Send reset link", rate-limit and 500 texts), step 2 (neutral confirmation, 30 minutes and once, "Use a different email", no resend button) and step 3 (Checking your link, Choose a new password, one Show password toggle for both fields, helper line, field errors including the mismatch text, expired-while-open, success adds the signed-out sentence). SCR-05 accessibility line aligned. | NUT-118 string request |
| 0.9.12 | 2026-12-16 | Corrective plus one decision, no change to any size or box height. 4.6 (Height and line height, Where it is implemented) and 4.6.1 (How, Unchanged) now describe the built approach: `field-text` utility, `--fs-input` 16 px below 768 px, 14 px from 768 px, 16 px under `(pointer: coarse) and (max-height: 500px)` placed after the width block, and `--field-py` 8 px or 4 px in landscape; the `text-base md:text-sm` pair and "the 24 px line fits a 40 px box" are removed. Section 7 adds `--field-py`. New 4.6.2: the ellipsis rule (QLT-05) stays a UX rule, narrowed, delivered by a follow-up story (draft Q29-AC-13 to AC-15), not by NUT-115. Issues for other roles: product-owner and scrum-master (story), developer (oracle). | NUT-115 review STD-04, QLT-05 |
| 0.9.13 | 2026-12-21 | Wording and additive, no look-and-feel change. (1) 4.7.1 "Precedence with other errors" reworded to the server order of NUT-98 AC-4 as ruled by the product owner (OQ-98-1): if Zod fails only the Zod errors show; if the preview check refuses the address its message is the only error shown; under-18 block and throttle copy still win; the "together with the other field errors" sentence is removed; "Testable" gains the precedence cases. (2) New 4.7.4 (C93, SEC-12, D-057): the silent per-account cap answers with the existing wrong-credentials text and no other state; no extra hint is allowed in the reply (static links only); what the owner sees when typing the other spelling with the right password during an attack; visible per-spelling lock unchanged, with its out-of-date reason in 4.7.2 flagged; out-of-band email recommended to the product owner; accessibility and test lines; new open question OQ-C93-1 for the architect. SCR-04 points to 4.7.4. | OQ-98-1 (NUT-98 comment 15534); C93 and D-057 (NUT-97, `security-r3-enumeration.md`) |
| 0.9.14 | 2026-12-22 | Wording only. 4.7.2, field table, row "User ID or email field": the reason "the lock is per account and per IP" is replaced by "the visible lock is per spelling typed and per IP"; the behaviour (editable field, lock not cleared by editing, disabled fields until reload) is unchanged. 4.7.4 row "Visible per-spelling lock" no longer calls the reason out of date. No new string, token or AC. | NUT-219 AC-9, NUT-244; architecture 1.0.25 section 8 rule 8; consistency report 8.19.1 |
| 0.9.15 | 2026-12-27 | Rulings on NUT-117 QA questions. 4.8.2: (1) QA-OQ-1: reloading `/register` after a successful submit shows the empty Register form, not "Send a new link"; that state is reached from the Expired page or `/verify-email` with no fragment. (2) QA-OQ-3: new row "Link not checked" for a server or network fault on the link page (the built `en.json` strings), added to the states summary; testable (9) and (10). No new string, token, AC or scope. | NUT-117 test cases section 15; AC-3 to AC-5 |
| 0.9.16 | 2026-12-27 | Documents built copy (PR #171 head `e07cdd4`). 4.8.2: new row "Send a new link, signed in and not confirmed" ("We will send a new link to {email}.", `Auth.verification.sendNew.toOwn`, no Email field); the "same screen for both" sentence, the tab order and testable (11) updated. Wording accepted as built. No behaviour, token or AC change. | NUT-117 QLT-05; AC-6 |
