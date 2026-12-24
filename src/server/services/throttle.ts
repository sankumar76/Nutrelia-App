import "server-only";
import {
  ATTEMPT_RETENTION_SECONDS,
  LOGIN_LIMITS,
  SIGNUP_LIMITS,
  VERIFY_RESEND_LIMITS,
  type ActionLimits,
  type KeyLimit,
} from "@/config/rate-limits";
import type { AuthAttemptAction, AuthAttemptKeyType } from "@/generated/prisma/enums";
import { getEnv } from "@/server/config/env";
import { isHostedEnv } from "@/server/config/env-schema";
import { AUTH_EVENTS } from "@/server/log/auth-events";
import { logError } from "@/server/log/log-event";
import {
  countAttempts,
  deleteAttemptsBefore,
  insertAttempt,
  markAttemptsFailed,
  markAttemptsSucceeded,
  type AttemptKey,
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
// functions throw `ThrottleUnavailableError` after one `auth.throttle.failed` line (`auth.throttle.fault`
// when the cause is a JavaScript fault in our own code, not the store), the caller
// answers the generic `INTERNAL` result, and no hash is made. Bookkeeping after the decision (the
// purge, the `success` update, releasing a reservation) never changes a decided answer: a failure
// is logged as `auth.throttle.bookkeeping_failed` and leaves rows that over-count.

const MS_PER_SECOND = 1000;

const ACTION_LIMITS: Readonly<Record<ThrottledAction, ActionLimits>> = {
  LOGIN: LOGIN_LIMITS,
  SIGNUP: SIGNUP_LIMITS,
  VERIFY_RESEND: VERIFY_RESEND_LIMITS,
};

/** The throttle could not record, count or read; the request must be refused as an internal failure. */
export class ThrottleUnavailableError extends Error {
  constructor() {
    super("the throttle is unavailable");
    this.name = "ThrottleUnavailableError";
  }
}

/** Who is asking, as far as the throttle needs to know (NUT-97 AC-13); shared by every action. */
export interface ClientAddress {
  /** Output of `parseClientIp`: an IPv4 address, an IPv6 /64 prefix, or `undefined` when missing. */
  readonly clientIp: string | undefined;
}

/** No address: no `IP` key on `local` and `ci`, the shared key on a hosted environment. */
export const NO_CLIENT_ADDRESS: ClientAddress = { clientIp: undefined };

/** Sets `success` on the rows of one request once its outcome is known. */
export type Settle = (success: boolean) => Promise<void>;

/** The key a decision was working on when it failed, if it got that far (for the one log line). */
interface Progress {
  keyType?: AuthAttemptKeyType;
}

/**
 * True for a JavaScript fault class (a bug in our code, such as a value no key may have), as
 * opposed to a store error (Prisma, the driver, the network), so the log tells an outage from a
 * defect without carrying a message (STD-04). An error object is never logged.
 */
function isCodeFault(error: unknown): boolean {
  return (
    error instanceof RangeError ||
    error instanceof TypeError ||
    error instanceof ReferenceError ||
    error instanceof SyntaxError
  );
}

/**
 * Runs a decision and turns any failure into `ThrottleUnavailableError` (fail closed), logging one
 * fixed event with the key type when it is known and nothing else.
 */
async function failClosed<T>(progress: Progress, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    logError(
      isCodeFault(error) ? AUTH_EVENTS.THROTTLE_FAULT : AUTH_EVENTS.THROTTLE_FAILED,
      progress.keyType === undefined ? {} : { key_type: progress.keyType },
    );
    throw new ThrottleUnavailableError();
  }
}

/** The actions this module serves so far; RESET_REQUEST joins with its story. */
type ThrottledAction = Extract<AuthAttemptAction, "LOGIN" | "SIGNUP" | "VERIFY_RESEND">;

/** What one throttle decision works with; made by `beginThrottle`. */
interface ThrottleContext {
  readonly action: ThrottledAction;
  readonly limits: ActionLimits;
  readonly secret: string;
  readonly now: Date;
  /** Updated as keys are recorded, so a failure can name the key it was on. */
  readonly progress: Progress;
}

/** The rows one step inserted and the first key that went over its limit, if any. */
interface RecordedKeys {
  readonly ids: readonly number[];
  readonly tripped: AuthAttemptKeyType | undefined;
}

const NOTHING_RECORDED: RecordedKeys = { ids: [], tripped: undefined };

/**
 * Starts a decision: deletes the rows older than 24 hours (purge on write, AC-17; the daily job
 * never runs on the preview) and returns the context. A failed purge only costs table size, so it
 * is logged and does not refuse anyone.
 */
async function beginThrottle(
  action: ThrottledAction,
  now: Date = new Date(),
  progress: Progress = {},
): Promise<ThrottleContext> {
  try {
    await deleteAttemptsBefore(new Date(now.getTime() - ATTEMPT_RETENTION_SECONDS * MS_PER_SECOND));
  } catch {
    logError(AUTH_EVENTS.THROTTLE_BOOKKEEPING_FAILED);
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
 * Rows to settle once the outcome is known: `kept` are set to `success` on a success and stay
 * `false` otherwise; `reservations` were inserted as `true` and are set back to `false` on
 * anything but a success.
 */
interface Settlement {
  readonly kept: readonly number[];
  readonly reservations: readonly number[];
}

/**
 * Sets `success` on the rows of this request by id (AC-5), never by key. A failure here cannot
 * undo the outcome the person already got, so it is logged and the request goes on.
 */
async function settleAttempts(settlement: Settlement, success: boolean): Promise<void> {
  try {
    if (success) await markAttemptsSucceeded(settlement.kept);
    else await markAttemptsFailed(settlement.reservations);
  } catch {
    logError(AUTH_EVENTS.THROTTLE_BOOKKEEPING_FAILED);
  }
}

/** How a row is inserted: only the hosted daily cap inserts a reservation, as `success: true`. */
interface RecordOptions {
  readonly reservation?: boolean;
}

/**
 * Counts the rows of one key in its window, reading no more than the decision needs (PRF-02): one
 * row past the limit already means "refused", so a flooded key costs the same as a quiet one. If the
 * count throws after a reservation was inserted, the reservation is released before the error goes
 * on (QLT-03, DEF-032), so a transient fault does not use up one of the daily sign-ups.
 */
async function countWithinLimit(
  context: ThrottleContext,
  row: AttemptKey,
  rule: KeyLimit,
  reservationId: number | undefined,
): Promise<number> {
  const since = new Date(context.now.getTime() - rule.windowSeconds * MS_PER_SECOND);
  try {
    return await countAttempts(row, since, rule.counts, rule.limit + 1);
  } catch (error) {
    if (reservationId !== undefined) {
      await settleAttempts({ kept: [], reservations: [reservationId] }, false);
    }
    throw error;
  }
}

/**
 * Records and counts each key in order. Every key is recorded before any decision, so a refused
 * attempt has taken the same steps as an allowed one (AC-4, AC-8). With `reservation` the rows are
 * inserted as `success: true`, which only the hosted daily cap does (architecture v1.0.15).
 */
async function recordAndCount(
  context: ThrottleContext,
  keys: readonly ThrottleKey[],
  { reservation = false }: RecordOptions = {},
): Promise<RecordedKeys> {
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
    const id = await insertAttempt(row, reservation);
    ids.push(id);
    const counted = await countWithinLimit(context, row, rule, reservation ? id : undefined);
    if (counted > rule.limit) tripped ??= key.keyType;
  }
  return { ids, tripped };
}

/** The outcome of a throttle check: allowed with a way to settle, or refused by one key type. */
export type ThrottleDecision =
  | {
      readonly allowed: true;
      /** Call once with the outcome: sets `success` on this request's rows. */
      readonly settle: Settle;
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
  /**
   * The identifier, trimmed; case is folded here. Its folded form is at most `IDENTIFIER_MAX_LENGTH`
   * characters, which the caller checks (the key derivation refuses more, QLT-01).
   */
  readonly identifier: string;
  readonly findAccountId: () => Promise<string | undefined>;
  readonly now?: Date;
}): Promise<ThrottleDecision> {
  const progress: Progress = {};
  return failClosed(progress, async () => {
    const context = await beginThrottle("LOGIN", input.now, progress);
    const ip = await recordAndCount(context, ipKeys(input.clientIp));
    // A failure of this read is the ACCOUNT step failing, not the IP step that came before it.
    progress.keyType = "ACCOUNT";
    const accountId = await input.findAccountId();
    const account = await recordAndCount(context, [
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
 * The hosted daily cap (AC-12): off on `local` and `ci`, so the e2e suite, which registers many
 * unique users, is not throttled. The row is a reservation that already counts as a success.
 */
function recordDailyCap(context: ThrottleContext): Promise<RecordedKeys> {
  return isHostedEnv(getEnv().APP_ENV)
    ? recordAndCount(context, [globalSignupKey()], { reservation: true })
    : Promise.resolve(NOTHING_RECORDED);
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
    const identifiers = await recordAndCount(context, [
      ...ipKeys(input.clientIp),
      emailKey(input.email),
      usernameKey(input.username),
    ]);
    if (identifiers.tripped !== undefined) {
      return { allowed: false, keyType: identifiers.tripped } as const;
    }
    const global = await recordDailyCap(context);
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

/**
 * The verification resend throttle (NUT-117 AC-6, architecture section 8 rule 3): the `IP` key, then
 * the `EMAIL` key of the submitted address, both recorded and counted before any account is read, so
 * an unknown, a verified and an unverified address take the same steps. Every attempt counts, so
 * there is nothing to settle.
 */
export async function throttleVerifyResend(input: {
  readonly clientIp: string | undefined;
  readonly email: string;
  readonly now?: Date;
}): Promise<{ readonly allowed: true } | Extract<ThrottleDecision, { allowed: false }>> {
  const progress: Progress = {};
  return failClosed(progress, async () => {
    const context = await beginThrottle("VERIFY_RESEND", input.now, progress);
    const { tripped } = await recordAndCount(context, [
      ...ipKeys(input.clientIp),
      emailKey(input.email),
    ]);
    return tripped === undefined
      ? ({ allowed: true } as const)
      : ({ allowed: false, keyType: tripped } as const);
  });
}
