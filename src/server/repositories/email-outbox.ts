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
  });
}

/** The newest `limit` messages, newest first; equal timestamps are ordered by id, newest first. */
export async function listNewestOutboxMessages(limit: number): Promise<OutboxRecord[]> {
  return getDb().emailOutbox.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
}

/**
 * Deletes rows strictly older than `now - days` and returns how many were removed (7-day
 * retention, architecture section 5.1). `days` must be a positive whole number: anything else is
 * rejected before the database is touched, so a wrong argument can never empty the table. `now`
 * is injectable so the exact boundary can be tested. Called by the daily job once EPIC-02/13 wires
 * it.
 */
export async function deleteOutboxOlderThan(days: number, now: Date = new Date()): Promise<number> {
  if (!Number.isSafeInteger(days) || days < 1 || days > MAX_RETENTION_DAYS) {
    throw new AppError("VALIDATION", "Retention must be a whole number of days from 1 to 36500.");
  }
  const cutoff = new Date(now.getTime() - days * MS_PER_DAY);
  const result = await getDb().emailOutbox.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return result.count;
}
