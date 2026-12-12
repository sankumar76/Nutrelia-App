import "server-only";

export { createEmailSender } from "./create-email-sender";
export { copiesToOutbox, isMailboxOpen } from "./email-policy";
export type { EmailMessage, EmailSender, OutboxStore, SendResult } from "./email-sender";
