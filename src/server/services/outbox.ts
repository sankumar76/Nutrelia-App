import "server-only";
import { getEnv } from "@/server/config/env";
import { isSyntheticRecipient } from "@/server/email";
import {
  listNewestOutboxMessages,
  OUTBOX_RETENTION_DAYS,
  type OutboxRecord,
} from "@/server/repositories/email-outbox";

/** Rows the test mailbox lists (AC-4); the page says so. */
export const OUTBOX_PAGE_SIZE = 100;

const MS_PER_DAY = 86_400_000;

/**
 * The newest messages for `/dev/outbox`, newest first, at most `OUTBOX_PAGE_SIZE`. It never lists a
 * row older than the retention (7 days, on every environment; a row exactly 7 days old is still
 * listed) and, on the preview, never a row whose address is not synthetic (C45, defence in depth for
 * a row written before the sender refused it or seeded by hand). Both filters run in code after the
 * newest-100 query, so no raw `timestamptz` SQL is needed and a page may list fewer than 100 rows.
 * `now` is injectable for the boundary tests.
 */
export async function listOutboxMessages(now: Date = new Date()): Promise<OutboxRecord[]> {
  const rows = await listNewestOutboxMessages(OUTBOX_PAGE_SIZE);
  const oldestListed = now.getTime() - OUTBOX_RETENTION_DAYS * MS_PER_DAY;
  const syntheticOnly = getEnv().APP_ENV === "preview";
  return rows.filter(
    (row) =>
      row.createdAt.getTime() >= oldestListed &&
      (!syntheticOnly || isSyntheticRecipient(row.toAddress)),
  );
}
