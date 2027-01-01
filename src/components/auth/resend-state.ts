import type { Result } from "@/lib/result";
import type { Settled } from "./auth-outcome";

// The pure part of "Send the link again" (ux-spec 4.8.2), so the countdown and the reading of the
// answer are unit-tested without a browser.

export const MS_PER_SECOND = 1000;

/**
 * Whole seconds left until `endsAt`, never below 0. It is computed from the end time, not counted
 * down, so a tab that was hidden shows the right number on return.
 */
export function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / MS_PER_SECOND));
}

/** "You can ask again in {n} seconds.", "in 1 second" at one. */
export function cooldownText(
  seconds: number,
  labels: { readonly cooldownMany: string; readonly cooldownOne: string },
): string {
  return seconds === 1
    ? labels.cooldownOne
    : labels.cooldownMany.replace("{seconds}", () => String(seconds));
}

export type SendOutcome = "sent" | "rateLimited" | "failed";
export type SendError = Exclude<SendOutcome, "sent">;

/** The sentence for a send that did not happen (ux-spec 4.8.2). */
export function sendErrorText(
  error: SendError,
  labels: { readonly rateLimited: string; readonly internal: string },
): string {
  return error === "rateLimited" ? labels.rateLimited : labels.internal;
}

/** What the settled resend call means. A thrown error (network, server) is a failure. */
export function sendOutcome(settled: Settled): SendOutcome {
  if ("thrown" in settled) return "failed";
  const result: Result<unknown> = settled.result;
  if (result.ok) return "sent";
  return result.error.code === "RATE_LIMITED" ? "rateLimited" : "failed";
}
