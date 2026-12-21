/**
 * The names of the auth log events: one constant set, equal to the architecture section 9.3 "Auth
 * log events" catalogue (NUT-116 AC-3, C53). Auth code logs through these members, never through a
 * literal, so an alert rule can rely on the names. A new auth event is added to the catalogue first
 * and then here; `tests/config/auth-events.test.ts` fails when the two differ or when a name is
 * written as a literal anywhere else in `src/`.
 *
 * Each event's fields are the closed set of `LogFields` (never an identifier, a message or an error).
 * The two unexpected faults are `*.error` here (renamed from `login.failed` and `logout.failed`);
 * `register.failed` keeps its catalogue name.
 */
export const AUTH_EVENTS = {
  /** info, no fields: a login succeeded. */
  LOGIN_SUCCEEDED: "auth.login.succeeded",
  /** warn, `reason`: a login was refused (wrong credentials). */
  LOGIN_FAILED: "auth.login.failed",
  /** warn, `key_type`: a login was refused by the throttle. */
  LOGIN_THROTTLED: "auth.login.throttled",
  /** error, `code` or `reason`: a login failed unexpectedly. */
  LOGIN_ERROR: "auth.login.error",
  /** info, no fields: a log-out succeeded. */
  LOGOUT: "auth.logout",
  /** warn, `reason`: the session row left by sign-out was deleted by our repository. */
  LOGOUT_REPAIRED: "auth.logout.repaired",
  /** error, `reason`: the session row could not be deleted. */
  LOGOUT_ERROR: "auth.logout.error",
  /** error, `code` or `reason`: a sign-up failed unexpectedly. */
  REGISTER_FAILED: "register.failed",
  /** warn, `key_type`: a sign-up was refused by the throttle. */
  SIGNUP_THROTTLED: "auth.signup.throttled",
  /** error, `key_type` when known: a throttle step failed because of the store; fail closed. */
  THROTTLE_FAILED: "auth.throttle.failed",
  /** error, `key_type` when known: a throttle step failed on a JavaScript fault in our code; fail closed. */
  THROTTLE_FAULT: "auth.throttle.fault",
  /** error, no fields: purge, `success` update or reservation release failed after the decision. */
  THROTTLE_BOOKKEEPING_FAILED: "auth.throttle.bookkeeping_failed",
  /** warn, no fields: a request has no `IP` key (the emission is built by NUT-118). */
  THROTTLE_IP_FALLBACK: "auth.throttle.ip_fallback",
} as const;

/** One of the auth event names. */
export type AuthEvent = (typeof AUTH_EVENTS)[keyof typeof AUTH_EVENTS];
