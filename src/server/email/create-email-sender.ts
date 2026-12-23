import "server-only";
import type { EmailEnv, Env } from "@/server/config/env";
import { fail } from "@/lib/result";
import messages from "@/messages/en.json";
import { logError } from "@/server/log/log-event";
import { OPS_EVENTS } from "@/server/log/ops-events";
import { copiesToOutbox, isResendTestSink, isSyntheticRecipient } from "./email-policy";
import {
  validateMessage,
  type EmailSender,
  type OutboxStore,
  type SendResult,
} from "./email-sender";
import { createOutboxAdapter, withOutboxCopy } from "./outbox-adapter";
import { createResendAdapter } from "./resend-adapter";

/** The settings the sender depends on: the app environment and the transport with its own settings. */
export type EmailSenderEnv = Pick<Env, "APP_ENV"> & EmailEnv;

/**
 * The typed refusal of a real-looking recipient on the preview (C45). A message key, like
 * `Email.fieldInvalid`: the calling flow decides what the person is told.
 */
function recipientRefused(): SendResult {
  // A fixed line: the address, its domain and the subject could identify a real person (NFR-04).
  logError(OPS_EVENTS.EMAIL_PREVIEW_RECIPIENT_REFUSED);
  return fail("VALIDATION", messages.Email.recipientNotAllowed, {
    fieldErrors: { to: ["Email.recipientNotAllowed"] },
  });
}

/**
 * Builds the sender for the validated environment (architecture section 4, C14): the outbox
 * transport for `EMAIL_TRANSPORT=outbox`, Resend for `resend`, plus the outbox copy on the
 * preview. The message is validated first, so a bad one never reaches a transport.
 *
 * On the preview only made-up recipients are served (C45, architecture section 8): a real-looking
 * address is dropped with a typed `VALIDATION` failure, never redacted and kept, because a stored
 * row would still hold the live link. A reserved-domain recipient goes to the outbox alone, even
 * with the Resend transport, so no mail is sent to a domain that cannot receive it. The rule sits
 * here, once, around both transports.
 */
export function createEmailSender(env: EmailSenderEnv, outbox: OutboxStore): EmailSender {
  const outboxTransport = createOutboxAdapter(outbox);
  const transport =
    env.EMAIL_TRANSPORT === "outbox"
      ? outboxTransport
      : createResendAdapter({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM });
  const delivery = copiesToOutbox(env) ? withOutboxCopy(transport, outbox) : transport;
  const preview = env.APP_ENV === "preview";

  return {
    async send(message) {
      const checked = validateMessage(message);
      if (!checked.ok) return checked;
      if (!preview) return delivery.send(checked.data);
      const { to } = checked.data;
      if (!isSyntheticRecipient(to)) return recipientRefused();
      // A reserved domain is served by the test mailbox alone; only a provider test sink is sent.
      return (isResendTestSink(to) ? delivery : outboxTransport).send(checked.data);
    },
  };
}
