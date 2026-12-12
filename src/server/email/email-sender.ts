import "server-only";
import { z } from "zod";
import { fail, ok, type Result } from "@/lib/result";
import messages from "@/messages/en.json";

/** A plain-text message to one recipient (architecture section 4, C14). */
export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
}

/** `ok(null)` once the message is accepted by the transport; otherwise a typed error Result. */
export type SendResult = Result<null>;

/** Port for sending email. Adapters never throw: a failure is a Result (NFR-16, AC-6). */
export interface EmailSender {
  send(message: EmailMessage): Promise<SendResult>;
}

/** Where the test-mailbox copy of a message is written. The repository sits behind it. */
export interface OutboxStore {
  add(message: EmailMessage): Promise<void>;
}

/** Longest mailbox in an SMTP path (RFC 5321). */
const MAX_ADDRESS_LENGTH = 254;
/** Longest line RFC 5322 allows in a header. */
const MAX_SUBJECT_LENGTH = 998;
// Header injection and storage: any ASCII control character (CR, LF, NUL, tab) in a header field.
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;

const messageSchema = z.object({
  // `z.email()` accepts exactly one plain address: no display name, no list, no whitespace.
  to: z.email().max(MAX_ADDRESS_LENGTH),
  subject: z
    .string()
    .max(MAX_SUBJECT_LENGTH)
    .refine((value) => value.trim() !== "" && !CONTROL_CHARACTER.test(value)),
  // Postgres cannot store NUL in text.
  text: z.string().refine((value) => value.trim() !== "" && !value.includes("\u0000")),
});

/**
 * Checks a message at the port, before any transport sees it. A caller bug or hostile input
 * (CR/LF in the address or subject) fails here, so no row is written and no SDK is called
 * (AC-1, NUT-13 decision 4). Reports field names only, never the rejected values.
 */
export function validateMessage(input: unknown): Result<EmailMessage> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    return fail(
      "VALIDATION",
      messages.Email.invalidMessage,
      Object.fromEntries(fields.map((field) => [field, ["Email.fieldInvalid"]])),
    );
  }
  return ok(parsed.data);
}

/** Result for a transport failure the user can retry ("Send the link again", NFR-16). */
export function sendFailed(): SendResult {
  return fail("INTERNAL", messages.Email.sendFailed);
}
