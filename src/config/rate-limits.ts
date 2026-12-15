import type { AuthAttemptKeyType } from "@/generated/prisma/enums";

// Every limit of the throttles in one place (architecture section 8 "Sign-up throttle", section 6
// "Rate limits"). A change to a number is a config edit and a story AC, not an architecture change.
// `src/server/rate-limit` reads this file and holds no number of its own.

/** One key of an action: at most `limit` counted attempts in the last `windowSeconds`. */
export interface KeyLimit {
  readonly keyType: AuthAttemptKeyType;
  readonly limit: number;
  readonly windowSeconds: number;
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
    { keyType: "ACCOUNT", limit: 5, windowSeconds: 15 * MINUTE },
    { keyType: "IP", limit: 5, windowSeconds: 15 * MINUTE },
  ],
};

/**
 * Sign-up (NUT-17 SEC-01). `IP`, `EMAIL` and `USERNAME` count every attempt that passed the schema;
 * `GLOBAL` counts successful sign-ups only and applies on hosted environments only.
 */
export const SIGNUP_LIMITS: ActionLimits = {
  retryAfter: RETRY_AFTER_SECONDS.SIGNUP,
  keys: [
    { keyType: "IP", limit: 10, windowSeconds: HOUR },
    { keyType: "EMAIL", limit: 5, windowSeconds: HOUR },
    { keyType: "USERNAME", limit: 5, windowSeconds: HOUR },
    { keyType: "GLOBAL", limit: 30, windowSeconds: DAY },
  ],
};

/** Rows older than this are deleted on every write; no scheduler is relied on (AC-17). */
export const ATTEMPT_RETENTION_SECONDS = DAY;
