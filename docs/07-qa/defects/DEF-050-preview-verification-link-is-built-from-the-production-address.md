# DEF-050: on a Preview the confirm-email link is built from the Production address, where nothing is deployed

| Field | Value |
|-------|-------|
| Story / AC | NUT-117 (AUTH-03) / AC-2, AC-3. NUT-118 (password reset) will inherit the cause |
| Severity | Sev-2 Major |
| Priority | P1 |
| Type | Product |
| Status | New |
| Found by / date | qa-engineer, 2027-01-01 |
| Build / commit | `master` `66d211c` |
| Environment | Hosted Preview (`APP_ENV=preview`). **Predicted from the code and Vercel's documentation; not yet seen on a Preview** |
| Jira | [NUT-264](https://sankumar76.atlassian.net/browse/NUT-264), relates to NUT-117 |
| GitHub issue | [#183](https://github.com/sankumar76/Nutrelia-App/issues/183) |

## Steps to Reproduce
Hosted, predicted. Agents do not use the Preview.

1. On a Preview that includes `66d211c`, sign up with a new test address.
2. Open `/dev/outbox` with the developer key and open the link in the new mail.
3. Look at the link's host and at the page that opens.

## Expected Result
The link opens that same Preview, and the address is confirmed there.

## Actual Result
Predicted: the link's host is the project's Production address. Nothing is deployed to Production (HS-4), so
the link should not open and "Your email is confirmed" does not appear.

## Evidence
- `src/server/auth/origins.ts` line 43 lists the hosts with the Production alias first
  (`VERCEL_PROJECT_PRODUCTION_URL`, then branch, then deployment); line 50 takes the first as `baseURL`.
- `src/server/auth/auth.ts` line 39 passes the Production alias in; line 114 builds the mail link from
  `origins.baseURL`.
- `src/server/auth/origins.test.ts` asserts today that on a preview with all three hosts set, `baseURL` is the
  Production alias. A fix has to change that assertion on purpose.
- Vercel documentation, System Environment Variables: `VERCEL_PROJECT_PRODUCTION_URL` "is always set, even in
  preview deployments". System variables are enabled for this project (C23 SEC-12 Pass,
  `c23-hosted-checks.md`).
- Locally and in CI none of the three variables is set, so the base URL is localhost. The NUT-117 QA run
  (ACCEPT) was local and did not check which host a hosted Preview would use.

## Suspected Area (optional)
`src/server/auth/origins.ts` (order of hosts for `baseURL`). The choice of fix is not made here: it may need an
architect ruling against ADR-002, which covers trusted origins.

## Local Test Condition
This proves the fix without a Preview. Set `APP_ENV=preview` and give the three Vercel variables three different
placeholder hosts.

| # | Level | Pass |
|---|-------|------|
| 1 | Unit (`buildAuthOrigins`) | The host of `baseURL` is the deployment host or the branch host, never the Production host |
| 2 | Integration (sign-up, then the outbox row) | The link starts with `https://<deployment or branch host>/verify-email#token=`, never the Production host; the same holds for a resend; the token still verifies (open the path and fragment on the local server) |
| 3 | Unit, no deployment host and no branch host | The link still never names the Production host |

Today's code fails all three. NUT-118 should apply the same condition to the reset link.

## Workaround
Predicted: replace only the part of the link before `/verify-email` with the Preview's own address.

## Exposure
None today: the hosted Preview is not yet synced to a commit with NUT-117. Decision relayed by the coordinator
on 2027-01-01: fix first; Santhosh syncs once, after the fix merges; the P-13 checklist is held until then.

## Fix & Verification  _(developer / qa-engineer)_
| Step | By | Date | Ref (commit / test) |
|------|----|------|---------------------|
| Fixed | developer | | |
| Regression test added | developer | | |
| Verified | qa-engineer | | |
