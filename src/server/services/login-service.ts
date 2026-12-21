import "server-only";
import { isAPIError } from "better-auth/api";
import { headers } from "next/headers";
import { IDENTIFIER_MAX_LENGTH, LOGIN_PASSWORD_MAX_LENGTH } from "@/lib/contracts/login";
import { routeIdentifier, type RoutedIdentifier } from "@/lib/login-identifier";
import { getAuth } from "@/server/auth/auth";
import { hashPassword } from "@/server/auth/argon2";
import { AUTH_EVENTS } from "@/server/log/auth-events";
import { logError, logInfo, logWarn } from "@/server/log/log-event";
import {
  NO_CLIENT_ADDRESS,
  ThrottleUnavailableError,
  throttleLogin,
  type ClientAddress,
  type Settle,
} from "@/server/services/throttle";
import { deleteSessionById } from "@/server/repositories/session-repository";
import { findAccountId } from "@/server/repositories/user-repository";

/**
 * Why a log-in was refused, as far as the person may be told (architecture section 8, AC-3):
 * - `invalid_credentials`: one answer for an unknown ID or email, a wrong password, a value that
 *   cannot be an ID or email, and a value over the length caps. Never says which part was wrong;
 * - `rate_limited`: the throttle refused the attempt (AUTH-06), before any password check;
 * - `internal`: a real failure (database down, a bug, the throttle unavailable). Reveals nothing and
 *   is not a wrong password.
 */
export type LoginFailure = "invalid_credentials" | "rate_limited" | "internal";

export type LoginOutcome =
  { readonly ok: true } | { readonly ok: false; readonly failure: LoginFailure };

const INVALID: LoginOutcome = { ok: false, failure: "invalid_credentials" };
const INTERNAL: LoginOutcome = { ok: false, failure: "internal" };
const RATE_LIMITED: LoginOutcome = { ok: false, failure: "rate_limited" };

/** The one library refusal below 500 that is a fault, not a failed credential check (email path). */
const SESSION_FAILED_CODE = "FAILED_TO_CREATE_SESSION";

function errorCode(error: unknown): string | undefined {
  if (!isAPIError(error)) return undefined;
  const code: unknown = Reflect.get(Object(error.body), "code");
  return typeof code === "string" ? code : undefined;
}

/** A value no real account can have, or one only an attack or a mistake sends: no lookup, no hash. */
function isOverLimit(input: { readonly identifier: string; readonly password: string }): boolean {
  return (
    input.identifier.length > IDENTIFIER_MAX_LENGTH ||
    input.password.length > LOGIN_PASSWORD_MAX_LENGTH ||
    input.password.length === 0
  );
}

/** One refusal, with a fixed-word line in the log and nothing the person typed (SEC-03, QLT-05). */
function refused(reason: "malformed" | "invalid_credentials"): LoginOutcome {
  logWarn(AUTH_EVENTS.LOGIN_FAILED, { reason });
  return INVALID;
}

/**
 * Runs the throttle for a routed identifier (AUTH-06, architecture section 8 "Login throttle order"):
 * the `IP` attempt, one indexed read for the account (no hash), the `ACCOUNT` attempt, all before
 * any password check. Returns the answer to give when the attempt is refused or the throttle cannot
 * work (fail closed), or the way to settle the rows once the outcome is known.
 */
async function runThrottle(
  routed: RoutedIdentifier,
  folded: string,
  client: ClientAddress,
): Promise<{ readonly refusal: LoginOutcome } | { readonly settle: Settle }> {
  let decision: Awaited<ReturnType<typeof throttleLogin>>;
  try {
    decision = await throttleLogin({
      clientIp: client.clientIp,
      identifier: routed.value,
      // A malformed value (a look-alike such as the Kelvin sign, a control character) can never
      // belong to an account, and the database would refuse some of them (NUL), so it is not read.
      // Format is public, so this tells nobody whether an account exists. A well-formed one is
      // one indexed read, the same statement for a known and an unknown identifier (AC-3).
      findAccountId: () =>
        routed.wellFormed ? findAccountId(routed.path, folded) : Promise.resolve(undefined),
    });
  } catch (error) {
    // The throttle logged `auth.throttle.failed` already; anything else is logged here.
    if (!(error instanceof ThrottleUnavailableError))
      logError(AUTH_EVENTS.LOGIN_ERROR, { reason: "unexpected" });
    return { refusal: INTERNAL };
  }
  if (!decision.allowed) {
    logWarn(AUTH_EVENTS.LOGIN_THROTTLED, { key_type: decision.keyType });
    return { refusal: RATE_LIMITED };
  }
  return { settle: decision.settle };
}

/**
 * Signs a person in by User ID or email (AC-1) and sets the session cookie through `nextCookies()`,
 * so this must run inside a Server Action.
 *
 * Throttle (AUTH-06, `runThrottle`): after the schema and length checks, and before any password
 * verification. A refused attempt makes ZERO Argon2id operations and returns `rate_limited`. If the
 * throttle itself cannot work, the attempt is refused as `internal`, never let through (fail closed).
 *
 * Timing (architecture section 8 rule 4, AC-3): every other outcome that reaches the credential
 * check does exactly one Argon2id operation with the production parameters.
 * - a well-formed email or User ID goes to Better Auth, which runs `verify` for a known account
 *   (right or wrong password) and `hash` for an unknown one (its own equalising step; both are the
 *   hooks configured in `auth.ts`, so they run `src/server/auth/argon2.ts`). One known gap, not
 *   reachable today (QLT-08): a username account with no credential row would get no operation on
 *   this path (the email path hashes); registration and the seed always create the credential row;
 * - a value that cannot be an ID or email is turned away by Better Auth BEFORE it hashes anything,
 *   so this service runs one `hash` itself, and the answer takes as long as any other;
 * - an over-length value, which can only be an attack or a mistake, gets the same answer with no
 *   hashing at all, so it cannot be used to make the server do work (validation path).
 *
 * Every outcome writes one structured line with fixed words only: `auth.login.succeeded` or
 * `auth.login.failed` with a reason (never the identifier or the password).
 */
export async function loginUser(
  input: { readonly identifier: string; readonly password: string },
  client: ClientAddress = NO_CLIENT_ADDRESS,
): Promise<LoginOutcome> {
  // Over-length input is refused before the throttle: no row, no read, no hash (#74). The cap is
  // applied to the case-folded form too, because that is what the key derivation receives and
  // folding can make a value longer (U+0130 becomes two UTF-16 units, QLT-01, DEF-030).
  if (isOverLimit(input)) return refused("malformed");
  const routed = routeIdentifier(input.identifier);
  const folded = routed.value.toLowerCase();
  if (routed.value === "" || folded.length > IDENTIFIER_MAX_LENGTH) return refused("malformed");
  const { password } = input;

  const throttled = await runThrottle(routed, folded, client);
  if ("refusal" in throttled) return throttled.refusal;

  try {
    if (!routed.wellFormed) {
      await hashPassword(password);
      return refused("malformed");
    }
    await signIn(routed, password);
    await throttled.settle(true);
    logInfo(AUTH_EVENTS.LOGIN_SUCCEEDED);
    return { ok: true };
  } catch (error) {
    return failureOutcome(error);
  }
}

/** Hands a well-formed identifier and the password to Better Auth, by e-mail or by User ID. */
async function signIn(routed: RoutedIdentifier, password: string): Promise<void> {
  const { api } = getAuth();
  if (routed.path === "email") {
    await api.signInEmail({ body: { email: routed.value, password } });
  } else {
    await api.signInUsername({ body: { username: routed.value, password } });
  }
}

/** What a failed sign-in answers: the one generic refusal, or the generic internal error (logged). */
function failureOutcome(error: unknown): LoginOutcome {
  const code = errorCode(error);
  // A refusal below 500 is a failed credential check or a rule of the library: the same answer.
  if (isAPIError(error) && error.statusCode < 500 && code !== SESSION_FAILED_CODE) {
    return refused("invalid_credentials");
  }
  logError(AUTH_EVENTS.LOGIN_ERROR, code === undefined ? { reason: "unexpected" } : { code });
  return INTERNAL;
}

/**
 * Makes sure the session row is gone. Better Auth's sign-out swallows a failed delete and still
 * clears the cookie, which would leave a copied token valid for up to 24 hours with no trace
 * (QLT-04, SEC-05): so the row is deleted here too, and a fault is logged and rethrown, because the
 * person must not be told they are signed out when they are not.
 */
async function ensureSessionEnded(sessionId: string): Promise<void> {
  try {
    if ((await deleteSessionById(sessionId)) > 0) {
      logWarn(AUTH_EVENTS.LOGOUT_REPAIRED, { reason: "session_left_by_sign_out" });
    }
  } catch (error) {
    logError(AUTH_EVENTS.LOGOUT_ERROR, { reason: "session_not_deleted" });
    throw error;
  }
}

/**
 * Ends the current session: Better Auth deletes the session row and expires the cookie (set through
 * `nextCookies()`, so this runs inside a Server Action), and the row is confirmed gone afterwards. A
 * cookie that matches no session is not an error: the person simply ends up signed out.
 */
export async function logoutUser(): Promise<void> {
  const requestHeaders = await headers();
  const { api } = getAuth();
  const current = await api.getSession({ headers: requestHeaders });
  await api.signOut({ headers: requestHeaders });
  if (current !== null) await ensureSessionEnded(current.session.id);
  logInfo(AUTH_EVENTS.LOGOUT);
}
