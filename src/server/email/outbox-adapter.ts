import "server-only";
import { ok } from "@/lib/result";
import { logError, logWarn } from "@/server/log/log-event";
import { OPS_EVENTS } from "@/server/log/ops-events";
import { sendFailed, type EmailSender, type OutboxStore, type SendResult } from "./email-sender";

/** Test transport: writes one outbox row and sends nothing (AC-1). */
export function createOutboxAdapter(store: OutboxStore): EmailSender {
  return {
    async send(message): Promise<SendResult> {
      try {
        await store.add(message);
        return ok(null);
      } catch {
        // The cause can carry the address or a connection string: log a fixed event name only.
        logError(OPS_EVENTS.EMAIL_OUTBOX_WRITE_FAILED);
        return sendFailed();
      }
    },
  };
}

/**
 * Wraps a transport so that every message is also copied to the outbox (AC-3, NUT-13 decision 1).
 * The copy is written whatever the transport answers, so a tester can still open the link when
 * the provider fails; a failed copy never turns a delivered message into an error.
 */
export function withOutboxCopy(transport: EmailSender, store: OutboxStore): EmailSender {
  return {
    async send(message): Promise<SendResult> {
      const result = await transport.send(message);
      try {
        await store.add(message);
      } catch {
        logWarn(OPS_EVENTS.EMAIL_OUTBOX_COPY_FAILED);
      }
      return result;
    },
  };
}
