"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DEFAULT_TIME_ZONE } from "@/config/app";
import { checkDateOfBirth } from "@/lib/age";
import { isRegisterErrorKey, registerSchema } from "@/lib/contracts/auth";
import { zodFieldErrors } from "@/lib/contracts/field-errors";
import { isLoginErrorKey, loginSchema } from "@/lib/contracts/login";
import type { FieldErrors } from "@/lib/errors";
import { todayInZone } from "@/lib/dates";
import { fail, type Result } from "@/lib/result";
import { LOGIN_PATH, postLoginPath } from "@/lib/safe-next";
import { RETRY_AFTER_SECONDS } from "@/config/rate-limits";
import { readClientIp } from "@/server/rate-limit/request-ip";
import { attachRequestId } from "@/server/log/request-context";
import { withRequestContext } from "@/server/log/with-request-context";
import { registerUser, type RegisterFailure } from "@/server/services/auth-service";
import { loginUser, logoutUser, type LoginFailure } from "@/server/services/login-service";

// Thin by design (architecture section 10): Zod, then the service, then a `Result`. On success the
// session cookie is already set by Better Auth (`nextCookies()`), and the action redirects to the
// Diary. There is no guard here: registering and logging in are open to a guest by definition.

type Translate = (key: string) => string;

/**
 * The request boundary of an action that returns a `Result` (NUT-116 AC-1): every log line written
 * while it runs carries the request ID, and a result with code `INTERNAL` carries the ID back so a
 * tester can quote it. It is set here, never by a service, and it is never part of the display text.
 */
function atBoundary(run: () => Promise<Result<never>>): Promise<Result<never>> {
  return withRequestContext(async () => attachRequestId(await run()));
}

/** The texts of the message keys in `FieldErrors`; an unknown key (a schema bug) falls back. */
function toTexts(
  errors: FieldErrors,
  t: Translate,
  isKnownKey: (key: string) => boolean,
): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).map(([field, keys]) => [
      field,
      keys.map((key) => (isKnownKey(key) ? t(key) : t("validation"))),
    ]),
  );
}

/** Maps a refusal to the one `Result` the browser sees (AC-3, AC-5, AC-6; PO ruling 14729). */
function refusal(failure: RegisterFailure, t: Translate): Result<never> {
  switch (failure) {
    case "underage":
      return underAge(t);
    case "email_not_allowed":
      // The preview accepts test addresses only (NUT-98 AC-4). One field error on Email, nothing
      // else: no other check ran, so no other message can come with it (PO ruling 15534).
      return fail("VALIDATION", t("validation"), {
        fieldErrors: { email: [t("previewEmail")] },
      });
    case "password_common":
      return fail("VALIDATION", t("validation"), {
        fieldErrors: { password: [t("passwordCommon")] },
      });
    case "username_taken":
      return fail("VALIDATION", t("validation"), {
        fieldErrors: { username: [t("usernameTaken")] },
      });
    case "account_conflict":
      // One code, one status, one text, no field: the same for an email that already has an account
      // and for any rejection that belongs to no field.
      return fail("CONFLICT", t("conflict"));
    case "rate_limited":
      // One text, one fixed `retryAfter`, whichever key tripped (AC-9, AC-15).
      return fail("RATE_LIMITED", t("rateLimited"), { retryAfter: RETRY_AFTER_SECONDS.SIGNUP });
    case "internal":
      return fail("INTERNAL", t("internal"));
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
}

/**
 * The 18+ block (AC-2): the form-level message alone, told apart by its `reason`, with no field
 * errors (architecture section 6, "Refusal reason"). Nothing is stored or logged.
 */
function underAge(t: Translate): Result<never> {
  return fail("VALIDATION", t("underAge"), { reason: "UNDERAGE" });
}

/** The submitted date of birth as the schema will read it, without trusting the input's shape. */
function submittedDateOfBirth(input: unknown): unknown {
  return typeof input === "object" && input !== null && Object.hasOwn(input, "dateOfBirth")
    ? Reflect.get(input, "dateOfBirth")
    : undefined;
}

/**
 * Creates an account (AUTH-01, AUTH-02). The input is untrusted: it is validated again here with
 * the same schema the form uses, so a request that skips the browser gets the same answers (AC-7).
 * Never logs or returns the password or email.
 */
export async function registerAction(input: unknown): Promise<Result<never>> {
  return atBoundary(() => register(input));
}

async function register(input: unknown): Promise<Result<never>> {
  const t = await getTranslations("Auth.register.errors");
  // The server decides what today is, once per request (AS-SM-03), never the browser.
  const today = todayInZone(DEFAULT_TIME_ZONE);

  // The age check comes before every other check and every lookup or write (AC-6): a valid date that
  // makes the person under 18 is answered with the block message alone, even when other fields are
  // also invalid, and it never reveals whether an email or User ID is taken (PO 14730, UX 0.9).
  const check = checkDateOfBirth(submittedDateOfBirth(input), today);
  if (check === "minor") return underAge(t);

  const parsed = registerSchema.safeParse(input);
  // The schema has no clock, so a future date passes it: the server adds that field error itself.
  if (!parsed.success || check === "invalid") {
    const errors = parsed.success
      ? {}
      : toTexts(zodFieldErrors(parsed.error), t, isRegisterErrorKey);
    const withDate =
      errors["dateOfBirth"] === undefined && check === "invalid"
        ? { ...errors, dateOfBirth: [t("dateOfBirthInvalid")] }
        : errors;
    return fail("VALIDATION", t("validation"), { fieldErrors: withDate });
  }

  const outcome = await registerUser(parsed.data, today, { clientIp: await readClientIp() });
  if (!outcome.ok) return refusal(outcome.failure, t);

  // Outside any try/catch: `redirect` works by throwing.
  return redirect("/diary");
}

/** Maps a refusal to the one `Result` the browser sees. Both credential failures look the same (AC-3). */
function loginRefusal(failure: LoginFailure, t: Translate): Result<never> {
  switch (failure) {
    case "invalid_credentials":
      // One code, one text, no field: an unknown ID, a wrong password and a malformed value are
      // indistinguishable, and neither input is marked on its own.
      return fail("UNAUTHENTICATED", t("invalidCredentials"));
    case "rate_limited":
      // The locked state of AUTH-06 (AC-1): the same answer for the account, IP and unknown keys.
      return fail("RATE_LIMITED", t("rateLimited"), { retryAfter: RETRY_AFTER_SECONDS.LOGIN });
    case "internal":
      return fail("INTERNAL", t("internal"));
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
}

/**
 * Logs in by User ID or email (AUTH-10, AUTH-11). The input is untrusted: it is validated again here
 * with the schema the form uses (AC-4). `next` is re-checked with `postLoginPath`, so only a
 * same-site path is ever followed (AC-5). Never logs or returns the password or the identifier.
 */
export async function loginAction(input: unknown): Promise<Result<never>> {
  return atBoundary(() => login(input));
}

async function login(input: unknown): Promise<Result<never>> {
  const t = await getTranslations("Auth.login.errors");
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", t("validation"), {
      fieldErrors: toTexts(zodFieldErrors(parsed.error), t, isLoginErrorKey),
    });
  }

  const outcome = await loginUser(parsed.data, { clientIp: await readClientIp() });
  if (!outcome.ok) return loginRefusal(outcome.failure, t);

  // Outside any try/catch: `redirect` works by throwing.
  return redirect(postLoginPath(parsed.data.next));
}

/**
 * Logs out (AUTH-11, AC-6): the session row is deleted, the cookie cleared, and the person lands on
 * the login page. It is the `action` of a plain form, so it works without JavaScript and cannot be
 * triggered by a link or a prefetch. A guest or a stale cookie ends up on the login page as well.
 */
export async function logoutAction(): Promise<never> {
  return withRequestContext(async () => {
    await logoutUser();
    return redirect(LOGIN_PATH);
  });
}
