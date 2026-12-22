import "server-only";
import { AppError } from "@/lib/errors";
import { getDb } from "@/server/db";

// Rows are test-mailbox copies of outgoing email: not user-owned, so no function takes a userId
// and no export or cascade rule applies (architecture section 5.2, classified Internal).

/** One stored message, as the mailbox page shows it. */
export interface OutboxRecord {
  readonly id: number;
  readonly toAddress: string;
  readonly subject: string;
  readonly bodyText: string;
  readonly createdAt: Date;
}

export interface NewOutboxRecord {
  readonly toAddress: string;
  readonly subject: string;
  readonly bodyText: string;
}

/** Every column the page needs, named once so `OutboxRecord` and the query cannot drift apart. */
const OUTBOX_SELECT = {
  id: true,
  toAddress: true,
  subject: true,
  bodyText: true,
  createdAt: true,
} as const;

/** Days a message stays in the test mailbox: the purge on write and the page's read filter use it. */
export const OUTBOX_RETENTION_DAYS = 7;
const MS_PER_DAY = 86_400_000;
/** One hundred years. A larger value would overflow `Date` and means a caller bug, not retention. */
const MAX_RETENTION_DAYS = 36_500;

/** Stores one message. `created_at` comes from the database clock. */
export async function insertOutboxMessage(message: NewOutboxRecord): Promise<void> {
  await getDb().emailOutbox.create({
    data: {
      toAddress: message.toAddress,
      subject: message.subject,
      bodyText: message.bodyText,
    },
    select: { id: true },
  });
}

/** The newest `limit` messages, newest first; equal timestamps are ordered by id, newest first. */
export async function listNewestOutboxMessages(limit: number): Promise<OutboxRecord[]> {
  return getDb().emailOutbox.findMany({
    select: OUTBOX_SELECT,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
}

/**
 * Deletes rows strictly older than `now - days` and returns how many were removed (7-day
 * retention, architecture section 5.1). `days` must be a positive whole number and `now` a valid
 * date: anything else is rejected before the database is touched, so a wrong argument can never
 * empty the table. `now` is injectable so the exact boundary can be tested. Called on every write
 * of the outbox (`services/email.ts`, architecture "Outbox retention without a scheduler").
 *
 * The cutoff is a `Date` bound through the query builder: it reaches PostgreSQL without a zone and
 * is read in the session's zone, which is correct only because every session is UTC (C41, NUT-149,
 * guarded by `tests/integration/database-timezone.test.ts`). No code may change the session zone.
 */
export async function deleteOutboxOlderThan(days: number, now: Date = new Date()): Promise<number> {
  if (!Number.isSafeInteger(days) || days < 1 || days > MAX_RETENTION_DAYS) {
    throw new AppError("VALIDATION", "Retention must be a whole number of days from 1 to 36500.");
  }
  const cutoff = cutoffInstant(now, days);
  const { count } = await getDb().emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return count;
}

/** `now - days`; rejects a value that is not a usable date. */
function cutoffInstant(now: Date, days: number): Date {
  const cutoff = now instanceof Date ? new Date(now.getTime() - days * MS_PER_DAY) : undefined;
  // A four-digit year is the only form PostgreSQL reads back as the same instant.
  const usable =
    cutoff !== undefined &&
    Number.isFinite(cutoff.getTime()) &&
    /^\d{4}-/.test(cutoff.toISOString());
  if (!usable) throw new AppError("VALIDATION", "The clock must be a valid date.");
  return cutoff;
}
