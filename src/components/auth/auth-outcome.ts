import { unstable_rethrow } from "next/navigation";
import type { FieldErrors } from "@/lib/errors";
import type { Result, ResultError } from "@/lib/result";

// What the register and log-in forms do with the answer of their Server Action. Pure (no React, no
// DOM), so every branch is unit-tested: success, field errors, a conflict (register AC-6), wrong
// credentials (log-in AC-3), UX 4.4 (500). The caller names its own fields.

/** What the error summary is saying: a list of field messages, or one form-level message. */
export type Summary =
  "fields" | "conflict" | "underage" | "credentials" | "rateLimited" | "internal";

/** One call of the action, settled: its `Result`, or what it threw (a network failure, a redirect). */
export type Settled = { readonly result: Result<unknown> } | { readonly thrown: unknown };

/** One field message from the server, to show on that field. */
export interface FieldMessage<Field extends string> {
  readonly field: Field;
  readonly message: string;
}

export type Outcome<Field extends string> =
  /** The action succeeded and Next is navigating to the Diary: keep the form busy, show nothing. */
  | { readonly kind: "navigating" }
  /** `messages` are in tab order; `focus` is the first invalid field (AC-2, UX 4.4). */
  | {
      readonly kind: "fields";
      readonly messages: readonly FieldMessage<Field>[];
      readonly focus: Field;
    }
  | { readonly kind: "conflict" }
  /** The register 18+ block (AC-2): one message, no field text, nothing was stored. */
  | { readonly kind: "underage" }
  /** The log-in refusal: one message for every wrong ID, wrong password and malformed value. */
  | { readonly kind: "credentials" }
  /** The throttle refused the attempt (AUTH-06): one message, the same for every key that tripped. */
  | { readonly kind: "rateLimited" }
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

/** The server's field messages for the form's fields, in tab order, one per field. */
function fieldMessages<Field extends string>(
  fieldErrors: FieldErrors,
  fields: readonly Field[],
): FieldMessage<Field>[] {
  return fields.flatMap((field) => {
    const message = fieldErrors[field]?.[0];
    return message === undefined ? [] : [{ field, message }];
  });
}

/** What a form tells the mapper about its own refusals. */
export interface OutcomeOptions {
  /** The code that means "wrong credentials": only the log-in form passes it. */
  readonly credentialsCode?: ResultError["code"];
}

/**
 * A refusal: the field rules (fields), the generic conflict (register AC-6), the 18+ block (register
 * AC-2), wrong credentials (log-in AC-3, only when the form passes `credentialsCode`), or a failure.
 * The order is code, then `reason`, then `fieldErrors` by field name; display text is never compared
 * (architecture section 6, "Refusal reason").
 */
function refusalOutcome<Field extends string>(
  error: ResultError,
  fields: readonly Field[],
  { credentialsCode }: OutcomeOptions,
): Outcome<Field> {
  if (error.code === "CONFLICT") return { kind: "conflict" };
  // Only our own result counts: a 429 from anywhere else never reaches here as a `Result`, it is a
  // thrown error and shows the server-failure text (UX 4.7.2).
  if (error.code === "RATE_LIMITED") return { kind: "rateLimited" };
  if (error.code === credentialsCode) return { kind: "credentials" };
  if (error.code === "VALIDATION" && error.reason === "UNDERAGE") return { kind: "underage" };
  if (error.code !== "VALIDATION" || error.fieldErrors === undefined) return { kind: "internal" };
  const messages = fieldMessages(error.fieldErrors, fields);
  const [first] = messages;
  return first === undefined
    ? { kind: "internal" }
    : { kind: "fields", messages, focus: first.field };
}

/** Maps a settled call to what the form shows. The first field message is the one to focus. */
export function outcomeOf<Field extends string>(
  settled: Settled,
  fields: readonly Field[],
  options: OutcomeOptions = {},
): Outcome<Field> {
  if ("thrown" in settled) {
    return isNavigationError(settled.thrown) ? { kind: "navigating" } : { kind: "internal" };
  }
  const { result } = settled;
  return result.ok ? { kind: "navigating" } : refusalOutcome(result.error, fields, options);
}

/** Is the error summary on screen: a form-level message, or a list with at least one item? */
export function isSummaryVisible(summary: Summary | null, itemCount: number): boolean {
  if (summary === null) return false;
  return summary !== "fields" || itemCount > 0;
}

/**
 * Where focus goes after a refusal (UX 4.4); `null` means leave it where it is. The log-in form
 * handles its own locked state (UX 4.7.2) and does not ask for a target then.
 */
export type FocusTarget = "summary" | "submit" | null;

/**
 * A conflict or the 18+ block moves focus to the summary; a server failure and a sign-up refusal by
 * the throttle move it to the submit button (UX 4.7.2). All wait until
 * submitting has ended: the button is disabled while sending (a disabled button cannot take focus,
 * QLT-02), and `isSubmitting` turns true before `summary` is cleared, so on a retry the old
 * summary must not take focus back while the new request runs (QLT-11).
 */
export function focusTargetFor(summary: Summary | null, submitting: boolean): FocusTarget {
  if (submitting) return null;
  if (summary === "conflict" || summary === "underage") return "summary";
  return summary === "internal" || summary === "rateLimited" ? "submit" : null;
}
