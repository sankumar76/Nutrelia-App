# DEF-017: NUT-14 QA spec AC3-12 reads aria-describedby once and raced the re-render in Firefox under load

| Field | Value |
|-------|-------|
| Story / AC | NUT-14 (STORY-01.04) / AC-3 (gallery form); found during NUT-13 round-2 regression |
| Severity | Sev-4 Minor (test defect; the product is correct) |
| Priority | P3 |
| Type | Test (QA-owned spec) |
| Jira / GitHub | [NUT-90](https://sankumar76.atlassian.net/browse/NUT-90) / [#60](https://github.com/sankumar76/Nutrelia-App/issues/60) |
| Status | Fixed, verified (see below) |
| Found by / date | qa-engineer, 2026-12-12 |
| Build / commit | PR #48 at `f082aef` |
| Environment | Windows 11, Node 24, `E2E_ALL_BROWSERS=true npm run test:e2e -- --workers=2 --retries=0` against `next start`, machine shared with other agents' runs |

## Steps to Reproduce
Run the full three-browser suite. `e2e/nut-14-qa-components.spec.ts` "AC3-12 an invalid field shows a linked, announced message; ..." failed once in Firefox (line 236). Chromium and WebKit passed in the same run. It did not reproduce in isolation (3 repeats x 3 browsers, 18 of 18 pass).

## Expected / Actual
Expected one id in `aria-describedby` after the name field was corrected. Actual: the one-shot read saw two ids.

## Cause
After `name.fill(...)` the case waited for `aria-invalid="false"` (retrying) and then read `aria-describedby` once with `getAttribute` (not retrying), so under load it could read the attribute before the re-render removed the error id. Same family as DEF-008 (a spec that does not wait for the page).

## Fix & Verification
| Step | By | Date | Ref |
|------|----|------|-----|
| Fixed | qa-engineer | 2026-12-12 | The one-shot read is a retrying `await expect(name).toHaveAttribute("aria-describedby", /^\S+$/)` (exactly one id, no space); same meaning, slightly stricter (the id must not be empty) |
| Verified | qa-engineer | 2026-12-12 | See the round-2 addendum in `docs/07-qa/NUT-13-test-report.md` (repeat run under the build lock). As with DEF-008 the race did not reproduce on demand, so the proof is the code reading plus the repeat run |
