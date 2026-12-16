import "server-only";
import type { CountedRows } from "@/config/rate-limits";
import type { AuthAttemptAction, AuthAttemptKeyType } from "@/generated/prisma/enums";
import { getDb } from "@/server/db";

// The only code that reads or writes `auth_attempt` (architecture section 5.1). Window counts and the
// purge use the query builder with a `Date` cutoff, never raw SQL (AC-17): that is correct because
// database sessions are UTC (C41, STORY-01.12). Each statement is its own autocommit statement, so
// a throttle row is visible to the next request at once and never rolls back with a sign-up.

/** The columns that identify one throttle key; never a raw IP, email, User ID or account id. */
export interface AttemptKey {
  readonly action: AuthAttemptAction;
  readonly keyType: AuthAttemptKeyType;
  readonly keyHash: string;
}

/**
 * Inserts one attempt (`attempted_at` from the database default) and returns its id. `success` is
 * false while the attempt is in flight; only the hosted daily cap inserts a reservation as true.
 */
export async function insertAttempt(key: AttemptKey, success = false): Promise<number> {
  const row = await getDb().authAttempt.create({
    data: { action: key.action, keyType: key.keyType, keyHash: key.keyHash, success },
    select: { id: true },
  });
  return row.id;
}

/**
 * Counts the attempts of one key made after `since`: a row exactly at `since` is outside the window
 * (comparison `>`, consistency-report 8.2). `failures` leaves out rows marked successful,
 * `successes` keeps only those, `all` counts every row. The read stops at `cap` rows, so its cost
 * does not grow with the number of rows a flood has written for the key (PRF-02): pass the limit
 * plus one and "over the limit" is still exact. The newest-first order is the order of the key index
 * (action, key_type, key_hash, attempted_at DESC); without it Prisma orders by id, which the index
 * cannot serve, and the read walks the whole table in a long flood.
 */
export function countAttempts(
  key: AttemptKey,
  since: Date,
  counts: CountedRows,
  cap: number,
): Promise<number> {
  return getDb().authAttempt.count({
    take: cap,
    orderBy: { attemptedAt: "desc" },
    where: {
      action: key.action,
      keyType: key.keyType,
      keyHash: key.keyHash,
      attemptedAt: { gt: since },
      ...(counts === "all" ? {} : { success: counts === "successes" }),
    },
  });
}

/** Sets `success` on the rows this request inserted, by id, never by key. */
export async function markAttemptsSucceeded(ids: readonly number[]): Promise<void> {
  if (ids.length === 0) return;
  await getDb().authAttempt.updateMany({
    where: { id: { in: [...ids] } },
    data: { success: true },
  });
}

/** Sets `success` back to false on the reservations this request made (the hosted daily cap). */
export async function markAttemptsFailed(ids: readonly number[]): Promise<void> {
  if (ids.length === 0) return;
  await getDb().authAttempt.updateMany({
    where: { id: { in: [...ids] } },
    data: { success: false },
  });
}

/** Deletes every attempt older than `cutoff` (purge on write, AC-17). Returns how many went. */
export async function deleteAttemptsBefore(cutoff: Date): Promise<number> {
  const { count } = await getDb().authAttempt.deleteMany({
    where: { attemptedAt: { lt: cutoff } },
  });
  return count;
}
