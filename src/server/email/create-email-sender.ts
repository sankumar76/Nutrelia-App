import "server-only";
import type { EmailEnv, Env } from "@/server/config/env";
import { copiesToOutbox } from "./email-policy";
import { validateMessage, type EmailSender, type OutboxStore } from "./email-sender";
import { createOutboxAdapter, withOutboxCopy } from "./outbox-adapter";
import { createResendAdapter } from "./resend-adapter";

/** The settings the sender depends on: the app environment and the transport with its own settings. */
export type EmailSenderEnv = Pick<Env, "APP_ENV"> & EmailEnv;

/**
 * Builds the sender for the validated environment (architecture section 4, C14): the outbox
 * transport for `EMAIL_TRANSPORT=outbox`, Resend for `resend`, plus the outbox copy on the
 * preview. The message is validated first, so a bad one never reaches a transport.
 */
export function createEmailSender(env: EmailSenderEnv, outbox: OutboxStore): EmailSender {
  const transport =
    env.EMAIL_TRANSPORT === "outbox"
      ? createOutboxAdapter(outbox)
      : createResendAdapter({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM });
  const delivery = copiesToOutbox(env) ? withOutboxCopy(transport, outbox) : transport;

  return {
    async send(message) {
      const checked = validateMessage(message);
      return checked.ok ? delivery.send(checked.data) : checked;
    },
  };
}
