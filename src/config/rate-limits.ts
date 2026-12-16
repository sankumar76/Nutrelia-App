import type { AuthAttemptKeyType } from "@/generated/prisma/enums";

// Every limit of the throttles in one place (architecture section 8 "Sign-up throttle", section 6
// "Rate limits"). A change to a number is a config edit and a story AC, not an architecture change.
// `src/server/services/throttle.ts` (the decision) and `src/server/rate-limit` (the keys) read this file
// and hold no number of their own.

/**
 * Which rows of a key a window counts (consistency-report 8.1, architecture section 8):
 * - `failures`: rows whose `success` is not true, including rows still in flight and the attempt
 *   being decided; a success is never counted and never resets anything (AUTH-06);
 * - `all`: every attempt row, success or not (the sign-up identifier keys);
 * - `successes`: rows with `success` true only (the hosted daily cap, whose row is a reservation
 *   that already counts as a success).
 */
export type CountedRows = "failures" | "all" | "successes";

/** One key of an action: at most `limit` counted rows in the last `windowSeconds`. */
export interface KeyLimit {
  readonly keyType: AuthAttemptKeyType;
  readonly limit: number;
  readonly windowSeconds: number;
  readonly counts: CountedRows;
}

/** The limits of one action. `retryAfter` is the same for every key (see `RETRY_AFTER_SECONDS`). */
export interface ActionLimits {
  readonly retryAfter: number;
  readonly keys: readonly KeyLimit[];
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Seconds a refused caller is told to wait, a fixed value per action: the action's window, never
 * computed from the rows of the key that tripped, so it cannot show which key it was (A-ARCH-13).
 * Set only with `RATE_LIMITED`.
 */
export const RETRY_AFTER_SECONDS = {
  LOGIN: 15 * MINUTE,
  SIGNUP: HOUR,
} as const;

/** AUTH-06: 5 failed log-ins in 15 minutes per account and per IP; the 6th attempt is refused. */
export const LOGIN_LIMITS: ActionLimits = {
  retryAfter: RETRY_AFTER_SECONDS.LOGIN,
  keys: [
    { keyType: "ACCOUNT", limit: 5, windowSeconds: 15 * MINUTE, counts: "failures" },
    { keyType: "IP", limit: 5, windowSeconds: 15 * MINUTE, counts: "failures" },
  ],
};

/**
 * Sign-up (NUT-17 SEC-01). `IP`, `EMAIL` and `USERNAME` count every attempt that passed the schema;
 * `GLOBAL` counts successful sign-ups only and applies on hosted environments only.
 */
export const SIGNUP_LIMITS: ActionLimits = {
  retryAfter: RETRY_AFTER_SECONDS.SIGNUP,
  keys: [
    { keyType: "IP", limit: 10, windowSeconds: HOUR, counts: "all" },
    { keyType: "EMAIL", limit: 5, windowSeconds: HOUR, counts: "all" },
    { keyType: "USERNAME", limit: 5, windowSeconds: HOUR, counts: "all" },
    { keyType: "GLOBAL", limit: 30, windowSeconds: DAY, counts: "successes" },
  ],
};

/** Rows older than this are deleted on every write; no scheduler is relied on (AC-17). */
export const ATTEMPT_RETENTION_SECONDS = DAY;
