import "server-only";
import { getEnv } from "@/server/config/env";
import { createEmailSender, type EmailSender, type OutboxStore } from "@/server/email";
import { insertOutboxMessage } from "@/server/repositories/email-outbox";

/** Repository behind the `OutboxStore` port; only services may call repositories (section 10). */
const outboxStore: OutboxStore = {
  add: (message) =>
    insertOutboxMessage({
      toAddress: message.to,
      subject: message.subject,
      bodyText: message.text,
    }),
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
