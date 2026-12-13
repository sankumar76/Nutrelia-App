"use client";

import { useEffect, useId, useMemo, useState, type RefObject, type SubmitEvent } from "react";
import { useForm, type FieldErrors, type UseFormReturn } from "react-hook-form";
import { registerAction } from "@/actions/auth";
import { isRegisterErrorKey, REGISTER_FIELDS } from "@/lib/contracts/auth-fields";
import type { RegisterInput } from "@/lib/contracts/auth";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import type { SummaryItem } from "./register-error-summary";
import type { RegisterFormLabels } from "./register-labels";
import {
  focusTargetFor,
  isSummaryVisible,
  outcomeOf,
  settle,
  type Outcome,
  type Summary,
} from "./register-outcome";

/** The messages to list in the summary, in tab order, one per invalid field. */
function summaryItems(
  errors: FieldErrors<RegisterInput>,
  labels: RegisterFormLabels,
): SummaryItem[] {
  const fieldLabels = {
    username: labels.username.label,
    email: labels.email.label,
    dateOfBirth: labels.dateOfBirth.label,
    password: labels.password.label,
  } as const;
  return REGISTER_FIELDS.flatMap((field) => {
    const message = errors[field]?.message;
    return message === undefined ? [] : [{ field, label: fieldLabels[field], message }];
  });
}

/**
 * The browser-side resolver. The contract's messages are keys, and the page hands the browser their
 * texts (`errors`). The schema is a deferred chunk (architecture section 7, "Form routes"): the form
 * asks for it on mount, so it has normally arrived before the first blur.
 */
function useRegisterResolver(errors: RegisterFormLabels["errors"]) {
  const resolver = useMemo(
    () =>
      zodFormResolver<RegisterInput>(
        () => import("@/lib/contracts/auth").then((module) => module.registerSchema),
        (key) => (isRegisterErrorKey(key) ? errors[key] : key),
      ),
    [errors],
  );
  useEffect(() => {
    resolver.preload();
  }, [resolver]);
  return resolver;
}

/**
 * UX 4.4: a conflict or the 18+ block moves focus to the summary (AC-8); a server failure moves it to the
 * submit button.
 * Both only once submitting has ended (QLT-02, QLT-11): see `focusTargetFor`.
 */
function useFocusAfterRefusal(
  summary: Summary | null,
  submitting: boolean,
  refs: RegisterFormRefs,
): void {
  const { summary: summaryRef, submit: submitRef } = refs;
  useEffect(() => {
    const target = focusTargetFor(summary, submitting);
    if (target === "summary") summaryRef.current?.focus();
    if (target === "submit") submitRef.current?.focus();
  }, [summary, submitting, summaryRef, submitRef]);
}

/** Puts a refusal on the form: server field errors on their fields, and the summary to show. */
function showOutcome(
  outcome: Outcome,
  form: UseFormReturn<RegisterInput>,
  show: (summary: Summary) => void,
  leave: () => void,
): void {
  if (outcome.kind === "navigating") {
    leave();
    return;
  }
  if (outcome.kind === "underage") {
    // Marks the date field invalid for assistive technology; the sentence itself is only in the summary.
    form.setError("dateOfBirth", { type: "block" });
  }
  if (outcome.kind === "fields") {
    for (const { field, message } of outcome.messages) {
      form.setError(field, { type: "server", message });
    }
    form.setFocus(outcome.focus);
  }
  show(outcome.kind);
}

/** The elements the hook moves focus to; created by the component, which also attaches them. */
export interface RegisterFormRefs {
  readonly summary: RefObject<HTMLDivElement | null>;
  readonly submit: RefObject<HTMLButtonElement | null>;
}

/**
 * State and behaviour of the register form (SCR-02): react-hook-form with the same Zod schema the
 * action uses, validation on blur and on submit, the refusals of the server, and the focus rules.
 * The action redirects to the Diary on success, so `leaving` keeps the button busy until it arrives.
 */
export function useRegisterForm(labels: RegisterFormLabels, refs: RegisterFormRefs) {
  const form = useForm<RegisterInput>({
    resolver: useRegisterResolver(labels.errors),
    defaultValues: { username: "", email: "", dateOfBirth: "", password: "" },
    mode: "onBlur",
  });
  const [summary, setSummary] = useState<Summary | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Each block shows the password hidden again (UX 4.4); the value itself is kept.
  const [blocks, setBlocks] = useState(0);
  const summaryId = useId();
  const { isSubmitting, errors } = form.formState;
  useFocusAfterRefusal(summary, isSubmitting, refs);

  const onValid = async (values: RegisterInput): Promise<void> => {
    setSummary(null);
    const outcome = outcomeOf(await settle(registerAction(values)), labels.underAge);
    if (outcome.kind === "underage") setBlocks((count) => count + 1);
    showOutcome(outcome, form, setSummary, () => {
      setLeaving(true);
    });
  };
  const submit = form.handleSubmit(onValid, () => {
    setSummary("fields");
  });
  const items = summaryItems(errors, labels);

  return {
    control: form.control,
    summary,
    items,
    summaryId,
    blocks,
    summaryVisible: isSummaryVisible(summary, items.length),
    busy: isSubmitting || leaving,
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      void submit(event);
    },
  };
}
