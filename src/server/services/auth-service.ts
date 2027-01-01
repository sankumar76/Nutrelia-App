import "server-only";
import { isAPIError } from "better-auth/api";
import { CONSENT_VERSION } from "@/config/consent";
import { isAdult } from "@/lib/age";
import type { RegisterInput } from "@/lib/contracts/auth";
import { getAuth } from "@/server/auth/auth";
import { isCommonPassword } from "@/server/auth/common-passwords";
import { runAsAdultRegistration } from "@/server/auth/registration";
import { getEnv } from "@/server/config/env";
import { isSyntheticRecipient } from "@/server/email/email-policy";
import { AUTH_EVENTS } from "@/server/log/auth-events";
import { logError, logWarn } from "@/server/log/log-event";
import {
  NO_CLIENT_ADDRESS,
  ThrottleUnavailableError,
  throttleSignup,
  type ClientAddress,
} from "@/server/services/throttle";
import { emailExists, usernameExists } from "@/server/repositories/user-repository";

/**
 * Why a sign-up was refused, as far as the person may be told (architecture section 8, AC-5, AC-6):
 * - `underage`: the date of birth makes the person under 18 (the block message, nothing stored);
 * - `email_not_allowed`: on the preview only, the email is not a test address (D-030, C45): a field
 *   error that depends on the domain alone, so it says nothing about any account;
 * - `password_common`: the password is on the list (a field error);
 * - `username_taken`: the User ID is in use (a field error, by design);
 * - `rate_limited`: the sign-up throttle refused the attempt (NUT-97), before any lookup or hash;
 * - `account_conflict`: the library refused for a reason that belongs to no field. An email that
 *   already has an account is NOT a refusal: it is answered as a success (AS-SM-02, NUT-117 AC-1);
 * - `internal`: a real failure (database down, the list file missing, a bug). Reveals nothing.
 *
 * Spelling (STD-04): `underage` is the literal in these union types; identifiers spell it `underAge`
 * (the message key, the label and the helpers).
 */
export type RegisterFailure =
  | "underage"
  | "email_not_allowed"
  | "password_common"
  | "username_taken"
  | "account_conflict"
  | "rate_limited"
  | "internal";

export type RegisterOutcome =
  { readonly ok: true } | { readonly ok: false; readonly failure: RegisterFailure };

const ACCEPTED: RegisterOutcome = { ok: true };

const REFUSED: Readonly<Record<RegisterFailure, RegisterOutcome>> = {
  underage: { ok: false, failure: "underage" },
  email_not_allowed: { ok: false, failure: "email_not_allowed" },
  password_common: { ok: false, failure: "password_common" },
  username_taken: { ok: false, failure: "username_taken" },
  account_conflict: { ok: false, failure: "account_conflict" },
  rate_limited: { ok: false, failure: "rate_limited" },
  internal: { ok: false, failure: "internal" },
};

/**
 * Better Auth error codes that mean "this email already has an account". With `autoSignIn: false`
 * the library answers that case with a synthetic success; these codes are answered the same way, so
 * a change in the library can never turn into an answer that says an email exists.
 */
const EMAIL_EXISTS_CODES = new Set([
  "USER_ALREADY_EXISTS",
  "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
]);
const USERNAME_TAKEN_CODE = "USERNAME_IS_ALREADY_TAKEN";
/** Codes for a failure inside the library's own writes: a race or a real fault, told apart below. */
const WRITE_FAILED_CODES = new Set(["FAILED_TO_CREATE_USER", "FAILED_TO_CREATE_SESSION"]);

function errorCode(error: unknown): string | undefined {
  if (!isAPIError(error)) return undefined;
  const code: unknown = Reflect.get(Object(error.body), "code");
  return typeof code === "string" ? code : undefined;
}

/**
 * A write failure is ambiguous: a concurrent sign-up that took the User ID or the email a moment
 * earlier violates a unique index, which Better Auth reports the same way as a database fault. The
 * tables are asked what happened; a failure of that question is a real failure.
 */
async function resolveWriteFailure(input: RegisterInput): Promise<RegisterOutcome> {
  try {
    if (await usernameExists(input.username)) return REFUSED.username_taken;
    // Lost a race for the same new email: the same answer as any existing email.
    if (await emailExists(input.email)) return ACCEPTED;
  } catch {
    return REFUSED.internal;
  }
  return REFUSED.internal;
}

/** Decides what a failed `signUpEmail` call means. */
async function classifyFailure(error: unknown, input: RegisterInput): Promise<RegisterOutcome> {
  const code = errorCode(error);
  if (code === USERNAME_TAKEN_CODE) return REFUSED.username_taken;
  if (code !== undefined && EMAIL_EXISTS_CODES.has(code)) return ACCEPTED;
  if (code !== undefined && WRITE_FAILED_CODES.has(code)) return resolveWriteFailure(input);
  // A rejection with an HTTP status below 500 that belongs to no field (INVALID_EMAIL after our own
  // check passed, an unknown code): the generic conflict answer. Anything else is a real failure.
  if (isAPIError(error) && error.statusCode < 500) return REFUSED.account_conflict;
  return REFUSED.internal;
}

/**
 * Creates an account and mails the verification link (AUTH-01, AUTH-03). It never signs anyone in,
 * and an email that already has an account is answered exactly like a new one (NUT-117 AC-1): the
 * library hashes the password and writes and sends nothing. It must run inside a Server Action,
 * because the mail is sent with `after()`. The input already passed
 * `registerSchema`; this adds the checks that need the server: the throttle, the common-password
 * list and the User ID lookup. The body is built field by field, so no privileged field can ride
 * along (AC-7).
 *
 * Order (architecture section 8, NUT-97 AC-14, NUT-98 AC-4): the age check (NUT-19 AC-6, with the
 * `today` the action read once for this request), the throttle, the preview address check, then the
 * common-password check, the User ID lookup and Better Auth (Argon2id). The throttle runs before
 * every lookup and before the hash; a refused attempt makes none of them. If the throttle itself
 * cannot work, the attempt is refused as `internal` (fail closed). The throttle row is settled once
 * the outcome is known, so the hosted daily cap counts only a created user, not an existing email.
 */
export async function registerUser(
  input: RegisterInput,
  today: string,
  client: ClientAddress = NO_CLIENT_ADDRESS,
): Promise<RegisterOutcome> {
  if (!isAdult(input.dateOfBirth, today)) return REFUSED.underage;
  let decision: Awaited<ReturnType<typeof throttleSignup>>;
  try {
    decision = await throttleSignup({
      clientIp: client.clientIp,
      email: input.email,
      username: input.username,
    });
  } catch (error) {
    // The throttle logged `auth.throttle.failed` already; anything else is logged here.
    if (!(error instanceof ThrottleUnavailableError))
      logError(AUTH_EVENTS.REGISTER_FAILED, { reason: "unexpected" });
    return REFUSED.internal;
  }
  if (!decision.allowed) {
    logWarn(AUTH_EVENTS.SIGNUP_THROTTLED, { key_type: decision.keyType });
    return REFUSED.rate_limited;
  }
  let created = false;
  try {
    return await createAccount(input, today, () => {
      created = true;
    });
  } finally {
    await decision.settle(created);
  }
}

/**
 * On the preview only test addresses may register (D-030, A-ARCH-12, C45): the same predicate as the
 * sender, applied to the email before any list read, lookup, hash or write. It runs inside the
 * throttle's `try/finally` of `registerUser`, so a refusal releases the `GLOBAL` reservation like
 * any other (a refused address counts for the IP, email and User ID keys but never for the daily
 * cap of real sign-ups). The answer depends on the domain alone, so it cannot reveal an account.
 */
function isRefusedOnPreview(email: string): boolean {
  return getEnv().APP_ENV === "preview" && !isSyntheticRecipient(email);
}

/** The checks that need the server, before Better Auth looks at the input; `null` lets it through. */
async function refusalBeforeSignUp(input: RegisterInput): Promise<RegisterOutcome | null> {
  if (isRefusedOnPreview(input.email)) return REFUSED.email_not_allowed;

  try {
    // Fails closed: when the list cannot be read, nobody registers (architecture section 8, rule 5).
    if (await isCommonPassword(input.password)) return REFUSED.password_common;
  } catch {
    logError(AUTH_EVENTS.REGISTER_FAILED, { reason: "common_password_list_unavailable" });
    return REFUSED.internal;
  }

  try {
    // Asked before Better Auth looks at the email, so a taken User ID is always answered as taken and
    // cannot be used to learn whether an email has an account.
    if (await usernameExists(input.username)) return REFUSED.username_taken;
  } catch {
    logError(AUTH_EVENTS.REGISTER_FAILED, { reason: "username_lookup_failed" });
    return REFUSED.internal;
  }
  return null;
}

/** Calls Better Auth; true when this call wrote a new profile, which an existing email never does. */
async function signUpAccount(input: RegisterInput, today: string): Promise<boolean> {
  // Set by the profile hook, inside the sign-up transaction; it counts only if the call succeeds.
  const profile = { written: false };
  // The parse let only a ticked box through; what was agreed and when go with the account.
  const consent = { consentVersion: CONSENT_VERSION, consentAt: new Date() };
  await runAsAdultRegistration(
    input.dateOfBirth,
    today,
    consent,
    () =>
      getAuth().api.signUpEmail({
        body: {
          // Better Auth requires a `name`; ours is the User ID as typed (kept in `display_username` too).
          name: input.username,
          username: input.username,
          email: input.email,
          password: input.password,
        },
      }),
    () => {
      profile.written = true;
    },
  );
  return profile.written;
}

async function createAccount(
  input: RegisterInput,
  today: string,
  onCreated: () => void,
): Promise<RegisterOutcome> {
  const refusal = await refusalBeforeSignUp(input);
  if (refusal !== null) return refusal;

  try {
    if (await signUpAccount(input, today)) onCreated();
    return ACCEPTED;
  } catch (error) {
    const outcome = await classifyFailure(error, input);
    if (!outcome.ok && outcome.failure === "internal") {
      const code = errorCode(error);
      logError(
        AUTH_EVENTS.REGISTER_FAILED,
        code === undefined ? { reason: "unexpected" } : { code },
      );
    }
    return outcome;
  }
}
