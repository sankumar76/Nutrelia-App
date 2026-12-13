import "server-only";
import { listNewestOutboxMessages, type OutboxRecord } from "@/server/repositories/email-outbox";

/** Rows the test mailbox lists (AC-4); the page says so. */
export const OUTBOX_PAGE_SIZE = 100;

/** The newest messages for `/dev/outbox`, newest first, at most `OUTBOX_PAGE_SIZE`. */
export function listOutboxMessages(): Promise<OutboxRecord[]> {
  return listNewestOutboxMessages(OUTBOX_PAGE_SIZE);
}
