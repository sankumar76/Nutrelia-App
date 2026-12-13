import { unstable_rethrow } from "next/navigation";
import { REGISTER_FIELDS, type RegisterField } from "@/lib/contracts/auth-fields";
import type { FieldErrors } from "@/lib/errors";
import type { Result, ResultError } from "@/lib/result";

// What the register form does with the answer of `registerAction`. Pure (no React, no DOM), so every
// branch is unit-tested: AC-1 (success), AC-2/AC-5 (field errors), AC-6 (conflict), UX 4.4 (500).

/** What the error summary is saying: a list of field messages, or one form-level message. */
export type Summary = "fields" | "conflict" | "underage" | "internal";

/** One call of the action, settled: its `Result`, or what it threw (a network failure, a redirect). */
export type Settled = { readonly result: Result<unknown> } | { readonly thrown: unknown };

/** One field message from the server, to show on that field. */
export interface FieldMessage {
  readonly field: RegisterField;
  readonly message: string;
}

export type Outcome =
  /** The action succeeded and Next is navigating to the Diary: keep the form busy, show nothing. */
  | { readonly kind: "navigating" }
  /** `messages` are in tab order; `focus` is the first invalid field (AC-2, UX 4.4). */
  | {
      readonly kind: "fields";
      readonly messages: readonly FieldMessage[];
      readonly focus: RegisterField;
    }
  | { readonly kind: "conflict" }
  /** The 18+ block (AC-2): one message, no field text, nothing was stored. */
  | { readonly kind: "underage" }
  | { readonly kind: "internal" };

/** Awaits the action and keeps what it threw: a rejection must not escape the submit handler. */
export async function settle(call: Promise<Result<unknown>>): Promise<Settled> {
  try {
    return { result: await call };
  } catch (thrown) {
    return { thrown };
  }
}

/**
 * True when the action "failed" only because it redirected. On success the action calls
 * `redirect("/diary")`; in Next 16 the client then rejects the action's promise with a navigation
 * error while the router navigates. `unstable_rethrow` throws if and only if it is one.
 */
export function isNavigationError(error: unknown): boolean {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
}

/** The server's field messages for the register fields, in tab order, one per field. */
function fieldMessages(fieldErrors: FieldErrors): FieldMessage[] {
  return REGISTER_FIELDS.flatMap((field) => {
    const message = fieldErrors[field]?.[0];
    return message === undefined ? [] : [{ field, message }];
  });
}

/**
 * A refusal: the 18+ block (AC-2), the field rules, the generic conflict (AC-6), or a failure. The
 * block is told apart by its text: the server puts the same sentence on the date field, and the page
 * hands the form that sentence from the same message file.
 */
function refusalOutcome(error: ResultError, underAge: string): Outcome {
  if (error.code === "CONFLICT") return { kind: "conflict" };
  if (error.code !== "VALIDATION" || error.fieldErrors === undefined) return { kind: "internal" };
  if (error.fieldErrors["dateOfBirth"]?.[0] === underAge) return { kind: "underage" };
  const messages = fieldMessages(error.fieldErrors);
  const [first] = messages;
  return first === undefined
    ? { kind: "internal" }
    : { kind: "fields", messages, focus: first.field };
}

/** Maps a settled call to what the form shows. The first field message is the one to focus. */
export function outcomeOf(settled: Settled, underAge: string): Outcome {
  if ("thrown" in settled) {
    return isNavigationError(settled.thrown) ? { kind: "navigating" } : { kind: "internal" };
  }
  const { result } = settled;
  return result.ok ? { kind: "navigating" } : refusalOutcome(result.error, underAge);
}

/** Is the error summary on screen: a form-level message, or a list with at least one item? */
export function isSummaryVisible(summary: Summary | null, itemCount: number): boolean {
  if (summary === null) return false;
  return summary !== "fields" || itemCount > 0;
}

/** Where focus goes after a refusal (UX 4.4); `null` means leave it where it is. */
export type FocusTarget = "summary" | "submit" | null;

/**
 * A conflict or the 18+ block moves focus to the summary and a server failure to the submit button. Both wait until
 * submitting has ended: the button is disabled while sending (a disabled button cannot take focus,
 * QLT-02), and `isSubmitting` turns true before `summary` is cleared, so on a retry the old
 * summary must not take focus back while the new request runs (QLT-11).
 */
export function focusTargetFor(summary: Summary | null, submitting: boolean): FocusTarget {
  if (submitting) return null;
  if (summary === "conflict" || summary === "underage") return "summary";
  return summary === "internal" ? "submit" : null;
}
