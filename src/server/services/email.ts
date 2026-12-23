import "server-only";
import { getEnv } from "@/server/config/env";
import { createEmailSender, type EmailSender, type OutboxStore } from "@/server/email";
import { logError } from "@/server/log/log-event";
import { OPS_EVENTS } from "@/server/log/ops-events";
import {
  deleteOutboxOlderThan,
  insertOutboxMessage,
  OUTBOX_RETENTION_DAYS,
} from "@/server/repositories/email-outbox";

/** Repository behind the `OutboxStore` port; only services may call repositories (section 10). */
const outboxStore: OutboxStore = {
  /**
   * Inserts the row, then purges rows older than the retention: there is no scheduler on the
   * preview (architecture "Outbox retention without a scheduler"). The purge runs after the
   * insert, and its failure is logged as one fixed line and never fails the send: the message is
   * already stored, and the page's read filter hides old rows anyway.
   */
  async add(message) {
    await insertOutboxMessage({
      toAddress: message.to,
      subject: message.subject,
      bodyText: message.text,
    });
    try {
      await deleteOutboxOlderThan(OUTBOX_RETENTION_DAYS);
    } catch {
      // The cause can carry the SQL text or a connection string: log a fixed event only.
      logError(OPS_EVENTS.EMAIL_OUTBOX_PURGE_FAILED);
    }
  },
};

let sender: EmailSender | undefined;

/**
 * The email sender for this deployment, built on first use from the validated environment so
 * importing this module never reads settings or opens a connection. Server Actions call
 * `getEmailSender().send(...)` and show the Result (S2: verification and reset).
 */
export function getEmailSender(): EmailSender {
  sender ??= createEmailSender(getEnv(), outboxStore);
  return sender;
}
