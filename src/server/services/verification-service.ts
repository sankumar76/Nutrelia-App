import "server-only";
import { isAPIError } from "better-auth/api";
import { getAuth } from "@/server/auth/auth";
import {
  NO_CLIENT_ADDRESS,
  ThrottleUnavailableError,
  throttleVerifyResend,
  type ClientAddress,
} from "@/server/services/throttle";

// Email verification (AUTH-03, architecture section 8 "Email verification" rules 2 and 3). Both
// calls go to Better Auth WITHOUT request headers, so the outcome never depends on who is signed in.
//
// Neither function logs a token, an address or a library code. A refused link writes no line at all.

export type VerifyOutcome = "verified" | "bad_link";

export type ResendOutcome = "accepted" | "rate_limited" | "internal";

/** A status below 500 is the library refusing the link; anything else is a real fault. */
function isRefusedLink(error: unknown): boolean {
  return isAPIError(error) && error.statusCode < 500;
}

/**
 * Confirms the address a token was mailed to (AC-3 to AC-5). A second use of a link on a verified
 * account is `verified` again and changes nothing. Expired, tampered and unknown-user tokens are one
 * answer, so the response is no oracle. It never signs anyone in.
 *
 * A real fault throws a new error with a fixed text and no cause: the library's or the database's
 * message can carry the address, and must reach neither the log nor Sentry.
 */
export async function verifyEmailToken(token: string): Promise<VerifyOutcome> {
  try {
    await getAuth().api.verifyEmail({ query: { token } });
    return "verified";
  } catch (error) {
    if (isRefusedLink(error)) return "bad_link";
    throw new Error("email verification failed");
  }
}

/**
 * Sends a new link if `email` belongs to an account that is not verified (AC-6). The throttle runs
 * before the account is read. An unknown, a verified and an unverified address are all `accepted`.
 * If the throttle cannot work the request is refused (fail closed; the throttle logs it).
 */
export async function resendVerification(
  email: string,
  client: ClientAddress = NO_CLIENT_ADDRESS,
): Promise<ResendOutcome> {
  try {
    const decision = await throttleVerifyResend({ clientIp: client.clientIp, email });
    if (!decision.allowed) return "rate_limited";
  } catch (error) {
    if (error instanceof ThrottleUnavailableError) return "internal";
    throw error;
  }
  try {
    await getAuth().api.sendVerificationEmail({ body: { email: email.toLowerCase() } });
  } catch {
    throw new Error("verification resend failed");
  }
  return "accepted";
}
