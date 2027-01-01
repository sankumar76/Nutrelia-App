/**
 * The fixed names of the email and health log events (architecture section 9.3 "Email and health
 * log events", NUT-116 AC-1 (a) and (b)), beside `AUTH_EVENTS`. Call sites use this constant, never
 * a string literal, so a name cannot drift from the catalogue. A new event is added to section 9.3
 * first. The fields are only those of `LogFields`: never the provider message, the thrown error,
 * the address, the subject or a connection string (NFR-04, NFR-13).
 */
export const OPS_EVENTS = {
  /** error, no fields: the outbox transport cannot write its row, so the send fails. */
  EMAIL_OUTBOX_WRITE_FAILED: "email.outbox.write_failed",
  /** warn, no fields: the preview copy of a sent message cannot be written; the send result stands. */
  EMAIL_OUTBOX_COPY_FAILED: "email.outbox.copy_failed",
  /** error, `status` (the provider's HTTP status): Resend answers with an error, including 429. */
  EMAIL_PROVIDER_REJECTED: "email.provider.rejected",
  /** error, no fields: the provider call throws, times out or answers in an unreadable shape. */
  EMAIL_PROVIDER_FAILED: "email.provider.failed",
  /** error, `reason` (`timeout`, `unreachable`, `authentication` or `error`): `/api/health` answers 503. */
  HEALTH_DB_FAILED: "health.db.failed",
  /** error, no fields: on the preview a real-looking recipient is dropped; the send answers `VALIDATION` (C45). */
  EMAIL_PREVIEW_RECIPIENT_REFUSED: "email.preview.recipient_refused",
  /** error, no fields: the purge on write fails; the send result stands (C42). */
  EMAIL_OUTBOX_PURGE_FAILED: "email.outbox.purge_failed",
  /** error, no fields: a server request failed (`onRequestError`); the line carries the request ID. */
  REQUEST_FAILED: "request.failed",
} as const;
