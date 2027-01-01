import { useEffect, type RefObject } from "react";
import type { SummaryItem } from "./auth-error-summary";
import { focusTargetFor, type Outcome, type Summary } from "./auth-outcome";

// The behaviour the register and log-in forms share (QLT-03, STD-01): the focus rules after a
// refusal, how the server's answer is put on the form, and the summary list. Each form's own hook
// adds its resolver, its action and the few things only it does.

/** The elements a form hook moves focus to; created by the component, which also attaches them. */
export interface AuthFormRefs {
  readonly summary: RefObject<HTMLDivElement | null>;
  readonly submit: RefObject<HTMLButtonElement | null>;
}

/**
 * UX 4.4: a conflict moves focus to the summary; a server failure moves it to the submit button.
 * Both only once submitting has ended (QLT-02, QLT-11): see `focusTargetFor`.
 */
export function useFocusAfterRefusal(
  summary: Summary | null,
  submitting: boolean,
  refs: AuthFormRefs,
): void {
  const { summary: summaryRef, submit: submitRef } = refs;
  useEffect(() => {
    const target = focusTargetFor(summary, submitting);
    if (target === "summary") summaryRef.current?.focus();
    if (target === "submit") submitRef.current?.focus();
  }, [summary, submitting, summaryRef, submitRef]);
}

/** What a form lets the shared code do to it. */
export interface AuthFormActions<Field extends string> {
  readonly setFieldError: (field: Field, message: string) => void;
  readonly focusField: (field: Field) => void;
  readonly showSummary: (summary: Summary) => void;
  readonly leave: () => void;
}

/** Puts the server's answer on the form: field errors on their fields, and the summary to show. */
export function showOutcome<Field extends string>(
  outcome: Outcome<Field>,
  actions: AuthFormActions<Field>,
): void {
  if (outcome.kind === "navigating") {
    actions.leave();
    return;
  }
  if (outcome.kind === "fields") {
    for (const { field, message } of outcome.messages) actions.setFieldError(field, message);
    actions.focusField(outcome.focus);
  }
  actions.showSummary(outcome.kind);
}

/**
 * The messages to list in the summary, in tab order, one per invalid field. A `null` label lists the
 * message alone.
 */
export function summaryItemsFor<Field extends string>(
  fields: readonly Field[],
  fieldLabels: Readonly<Record<Field, string | null>>,
  messageOf: (field: Field) => string | undefined,
): SummaryItem[] {
  return fields.flatMap((field) => {
    const message = messageOf(field);
    return message === undefined ? [] : [{ field, label: fieldLabels[field], message }];
  });
}
