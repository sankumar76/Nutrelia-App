import type { Env } from "@/server/config/env";

type EmailSettings = Pick<Env, "APP_ENV" | "EMAIL_TRANSPORT">;

/**
 * Whether every message is also copied to the outbox so testers can open links sent to made-up
 * addresses (AC-3). Only the preview does it, and only when the transport is not already the
 * outbox: that transport writes the row itself, so a second writer would duplicate it.
 */
export function copiesToOutbox(env: EmailSettings): boolean {
  return env.APP_ENV === "preview" && env.EMAIL_TRANSPORT === "resend";
}

/**
 * Whether `/dev/outbox` exists: the outbox transport (local, CI) or the preview (AC-4, AC-5).
 * Everywhere else it answers 404 like an unknown URL.
 */
export function isMailboxOpen(env: EmailSettings): boolean {
  return env.EMAIL_TRANSPORT === "outbox" || env.APP_ENV === "preview";
}
