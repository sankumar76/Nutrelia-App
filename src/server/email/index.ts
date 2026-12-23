import "server-only";

export { createEmailSender } from "./create-email-sender";
export {
  copiesToOutbox,
  isMailboxOpen,
  isResendTestSink,
  isSyntheticRecipient,
} from "./email-policy";
export type { EmailMessage, EmailSender, OutboxStore, SendResult } from "./email-sender";
