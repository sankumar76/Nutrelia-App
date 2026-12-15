import "server-only";
import {
  ATTEMPT_RETENTION_SECONDS,
  LOGIN_LIMITS,
  SIGNUP_LIMITS,
  type ActionLimits,
} from "@/config/rate-limits";
import type { AuthAttemptAction, AuthAttemptKeyType } from "@/generated/prisma/enums";
import { getEnv } from "@/server/config/env";
import { logError } from "@/server/log/log-event";
import {
  countAttempts,
  deleteAttemptsBefore,
  insertAttempt,
  markAttemptsFailed,
  markAttemptsSucceeded,
} from "@/server/repositories/auth-attempt-repository";
import { clientIpKeyInput } from "@/server/rate-limit/client-ip";
import {
  accountKey,
  emailKey,
  globalSignupKey,
  hashKey,
  ipKey,
  unknownIdentifierKey,
  usernameKey,
  type ThrottleKey,
} from "@/server/rate-limit/keys";

// The throttle behind AUTH-06 and the sign-up throttle (architecture section 8). It is generic in
// action and limits (`src/config/rate-limits.ts`), so VERIFY_RESEND and RESET_REQUEST reuse it.
//
// Counting is insert-then-count: each attempt row is inserted in its own autocommit statement and
// the rows of that key in the window, including the new one, are then counted. Over the limit means
// refused. Concurrent requests can over-count, which fails closed; they can never under-count.
// A throttle that cannot record or count fails closed (QA-OQ-4, architecture v1.0.15): the decision
// functions throw `ThrottleUnavailableError` after one `auth.throttle.failed` line, the caller
// answers the generic `INTERNAL` result, and no hash is made. Bookkeeping after the decision (the
// purge, the `success` update, releasing a reservation) never changes a decided answer: a failure
// is logged as `auth.throttle.bookkeeping_failed` and leaves rows that over-count.

const MS_PER_SECOND = 1000;

const ACTION_LIMITS: Readonly<Record<ThrottledAction, ActionLimits>> = {
  LOGIN: LOGIN_LIMITS,
  SIGNUP: SIGNUP_LIMITS,
};

/** The throttle could not record, count or read; the request must be refused as an internal failure. */
export class ThrottleUnavailableError extends Error {
  constructor() {
    super("the throttle is unavailable");
    this.name = "ThrottleUnavailableError";
  }
}

/** The key a decision was working on when it failed, if it got that far (for the one log line). */
interface Progress {
  keyType?: AuthAttemptKeyType;
}

/**
 * Runs a decision and turns any failure into `ThrottleUnavailableError` (fail closed), logging one
 * fixed event with the key type when it is known and nothing else.
 */
async function failClosed<T>(progress: Progress, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch {
    logError(
      "auth.throttle.failed",
      progress.keyType === undefined ? {} : { key_type: progress.keyType },
    );
    throw new ThrottleUnavailableError();
  }
}

/** The actions this module serves so far; RESET_REQUEST and VERIFY_RESEND join with their stories. */
export type ThrottledAction = Extract<AuthAttemptAction, "LOGIN" | "SIGNUP">;

/** What one throttle decision works with; made by `beginThrottle`. */
export interface ThrottleContext {
  readonly action: ThrottledAction;
  readonly limits: ActionLimits;
  readonly secret: string;
  readonly now: Date;
  /** Updated as keys are recorded, so a failure can name the key it was on. */
  readonly progress: Progress;
}

/** The rows one step inserted and the first key that went over its limit, if any. */
export interface Step {
  readonly ids: readonly number[];
  readonly tripped: AuthAttemptKeyType | undefined;
}

/**
 * Starts a decision: deletes the rows older than 24 hours (purge on write, AC-17; the daily job
 * never runs on the preview) and returns the context. A failed purge only costs table size, so it
 * is logged and does not refuse anyone.
 */
export async function beginThrottle(
  action: ThrottledAction,
  now: Date = new Date(),
  progress: Progress = {},
): Promise<ThrottleContext> {
  try {
    await deleteAttemptsBefore(new Date(now.getTime() - ATTEMPT_RETENTION_SECONDS * MS_PER_SECOND));
  } catch {
    logError("auth.throttle.bookkeeping_failed");
  }
  return {
    action,
    limits: ACTION_LIMITS[action],
    secret: getEnv().RATE_LIMIT_HMAC_SECRET,
    now,
    progress,
  };
}

/**
 * Records and counts each key in order. Every key is recorded before any decision, so a refused
 * attempt has taken the same steps as an allowed one (AC-4, AC-8). `reservation` inserts the rows
 * as `success: true`, which only the hosted daily cap does (architecture v1.0.15).
 */
export async function recordStep(
  context: ThrottleContext,
  keys: readonly ThrottleKey[],
  reservation = false,
): Promise<Step> {
  const ids: number[] = [];
  let tripped: AuthAttemptKeyType | undefined;
  for (const key of keys) {
    const rule = context.limits.keys.find((candidate) => candidate.keyType === key.keyType);
    if (rule === undefined) throw new Error("no limit is configured for this key type");
    context.progress.keyType = key.keyType;
    const row = {
      action: context.action,
      keyType: key.keyType,
      keyHash: hashKey(context.secret, key),
    };
    ids.push(await insertAttempt(row, reservation));
    const since = new Date(context.now.getTime() - rule.windowSeconds * MS_PER_SECOND);
    const counted = await countAttempts(row, since, rule.counts);
    if (counted > rule.limit) tripped ??= key.keyType;
  }
  return { ids, tripped };
}

/**
 * Rows to settle once the outcome is known: `kept` are set to `success` on a success and stay
 * `false` otherwise; `reservations` were inserted as `true` and are set back to `false` on
 * anything but a success.
 */
export interface Settlement {
  readonly kept: readonly number[];
  readonly reservations: readonly number[];
}

/**
 * Sets `success` on the rows of this request by id (AC-5), never by key. A failure here cannot
 * undo the outcome the person already got, so it is logged and the request goes on.
 */
export async function settleAttempts(settlement: Settlement, success: boolean): Promise<void> {
  try {
    if (success) await markAttemptsSucceeded(settlement.kept);
    else await markAttemptsFailed(settlement.reservations);
  } catch {
    logError("auth.throttle.bookkeeping_failed");
  }
}

/** The outcome of a throttle check: allowed with a way to settle, or refused by one key type. */
export type ThrottleDecision =
  | {
      readonly allowed: true;
      /** Call once with the outcome: sets `success` on this request's rows. */
      readonly settle: (success: boolean) => Promise<void>;
    }
  | { readonly allowed: false; readonly keyType: AuthAttemptKeyType };

/** Rows of the `IP` key, or none on `local` and `ci` when the address is missing (AC-13). */
function ipKeys(clientIp: string | undefined): readonly ThrottleKey[] {
  const input = clientIpKeyInput(clientIp, getEnv().APP_ENV);
  return input === undefined ? [] : [ipKey(input)];
}

/**
 * The login throttle (AC-1 to AC-8, architecture section 8 "Login throttle order"): the `IP`
 * attempt is recorded and counted, then `findAccountId` makes the one indexed read (the same read
 * for known and unknown identifiers), then the `ACCOUNT` attempt is recorded and counted, keyed on
 * the account id or, when none matches, on the normalised identifier. Both are done before the
 * decision, and before any password verification.
 */
export async function throttleLogin(input: {
  readonly clientIp: string | undefined;
  /** The identifier, trimmed; case is folded here. At most `IDENTIFIER_MAX_LENGTH` characters. */
  readonly identifier: string;
  readonly findAccountId: () => Promise<string | undefined>;
  readonly now?: Date;
}): Promise<ThrottleDecision> {
  const progress: Progress = {};
  return failClosed(progress, async () => {
    const context = await beginThrottle("LOGIN", input.now, progress);
    const ip = await recordStep(context, ipKeys(input.clientIp));
    const accountId = await input.findAccountId();
    const account = await recordStep(context, [
      accountId === undefined ? unknownIdentifierKey(input.identifier) : accountKey(accountId),
    ]);
    const tripped = ip.tripped ?? account.tripped;
    if (tripped !== undefined) return { allowed: false, keyType: tripped } as const;
    const settlement = { kept: [...ip.ids, ...account.ids], reservations: [] };
    return {
      allowed: true,
      settle: (success: boolean) => settleAttempts(settlement, success),
    } as const;
  });
}

/**
 * The sign-up throttle (AC-9 to AC-12, AC-14): `IP`, `EMAIL` and `USERNAME` count every attempt that
 * passed the schema. On a hosted environment the `GLOBAL` daily cap follows: its row is inserted as
 * a reservation that already counts as a success, then the successes in 24 hours are counted
 * including it, so at most 30 users are created per window, also under parallel submits. The
 * caller settles with `true` only for a created user; any other outcome releases the reservation.
 */
export async function throttleSignup(input: {
  readonly clientIp: string | undefined;
  readonly email: string;
  readonly username: string;
  readonly now?: Date;
}): Promise<ThrottleDecision> {
  const progress: Progress = {};
  return failClosed(progress, async () => {
    const context = await beginThrottle("SIGNUP", input.now, progress);
    const identifiers = await recordStep(context, [
      ...ipKeys(input.clientIp),
      emailKey(input.email),
      usernameKey(input.username),
    ]);
    if (identifiers.tripped !== undefined) {
      return { allowed: false, keyType: identifiers.tripped } as const;
    }

    // Off on `local` and `ci`, so the e2e suite, which registers many unique users, is not throttled.
    const hosted = getEnv().APP_ENV === "preview";
    const global = hosted
      ? await recordStep(context, [globalSignupKey()], true)
      : { ids: [], tripped: undefined };
    const settlement = { kept: identifiers.ids, reservations: global.ids };
    if (global.tripped !== undefined) {
      await settleAttempts(settlement, false);
      return { allowed: false, keyType: global.tripped } as const;
    }
    return {
      allowed: true,
      settle: (success: boolean) => settleAttempts(settlement, success),
    } as const;
  });
}
