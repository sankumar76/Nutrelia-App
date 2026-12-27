import "server-only";
import { after } from "next/server";
import { getEnv } from "@/server/config/env";
import { isMailboxOpen, type EmailMessage } from "@/server/email";
import { getEmailSender } from "./email";

// How an auth flow sends mail (architecture section 8 "Email verification" rule 2, "Mail leaves the
// request path"). Verification uses it; the reset and change-of-email flows reuse it.

/**
 * Sends `message` after the response has gone out, so a provider round trip never shows in the
 * response time of one branch only. Best effort and not retried: a lost send is recovered by "Send
 * the link again". The sender never throws and logs its own failures. Call it only while serving a
 * request (`after` needs one).
 */
export function sendAfterResponse(message: EmailMessage): void {
  after(async () => {
    await getEmailSender().send(message);
  });
}

/**
 * Whether messages go to the test mailbox instead of a real inbox, so a screen may say where to read
 * them (ux-spec 4.8.2). Both must hold: the mailbox page exists in this environment (the same rule
 * the route uses, so the note can never show where it is closed) and the transport is the outbox.
 */
export function isTestMailboxActive(): boolean {
  const env = getEnv();
  return isMailboxOpen(env) && env.EMAIL_TRANSPORT === "outbox";
}
