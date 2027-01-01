"use client";

import { useEffect, useId, useMemo, useState, type SubmitEvent } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { registerAction } from "@/actions/auth";
import {
  isRegisterErrorKey,
  REGISTER_FIELDS,
  type RegisterField,
} from "@/lib/contracts/auth-fields";
import type { RegisterFormValues } from "@/lib/contracts/auth";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { isSummaryVisible, outcomeOf, settle, type Summary } from "./auth-outcome";
import { dropRegisterDraft, keepRegisterDraft, readRegisterDraft } from "./register-draft";
import type { RegisterFormLabels } from "./register-labels";
import {
  showOutcome,
  summaryItemsFor,
  useFocusAfterRefusal,
  type AuthFormRefs,
} from "./use-auth-form";

const EMPTY_VALUES: RegisterFormValues = {
  username: "",
  email: "",
  dateOfBirth: "",
  password: "",
  privacyConsent: false,
};

/**
 * The values the form starts with. Back from the privacy notice (NUT-119 AC-3) restores what was
 * kept when the person left, without the password; the kept copy is dropped once a form has it.
 */
function useInitialValues(): RegisterFormValues {
  const [initial] = useState(() => readRegisterDraft() ?? EMPTY_VALUES);
  useEffect(dropRegisterDraft, []);
  return initial;
}

/**
 * The browser-side resolver. The contract's messages are keys, and the page hands the browser their
 * texts (`errors`). The schema is a deferred chunk (architecture section 7, "Form routes"): the form
 * asks for it on mount, so it has normally arrived before the first blur.
 */
function useRegisterResolver(errors: RegisterFormLabels["errors"]) {
  const resolver = useMemo(
    () =>
      zodFormResolver<RegisterFormValues>(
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
 * The 18+ block on the form (UX 4.4): the id of the summary that carries the sentence, so the date
 * field can point at it, and marking that field invalid for assistive technology. The sentence
 * itself is only in the summary.
 */
function useUnderageBlock(form: UseFormReturn<RegisterFormValues>) {
  const summaryId = useId();
  return {
    summaryId,
    markDateBlocked: (): void => {
      form.setError("dateOfBirth", { type: "block" });
    },
  };
}

/**
 * The labels the error summary puts in front of each field's message. A tick box has none: its
 * message says what to tick, and its label is a full sentence (UX 4.9.2).
 */
function summaryLabels(labels: RegisterFormLabels): Record<RegisterField, string | null> {
  return {
    username: labels.username.label,
    email: labels.email.label,
    dateOfBirth: labels.dateOfBirth.label,
    password: labels.password.label,
    privacyConsent: null,
  };
}

/**
 * State and behaviour of the register form (SCR-02): react-hook-form with the same Zod schema the
 * action uses, validation on blur and on submit, the refusals of the server, and the focus rules.
 * On success the address goes to `onRegistered`, which shows Check your email in place (NUT-117); the
 * button stays busy until then, so the form is not sent twice.
 * Over 40 lines by design: the submit handling reads the form state and cannot leave this hook.
 */
export function useRegisterForm(
  labels: RegisterFormLabels,
  refs: AuthFormRefs,
  onRegistered: (email: string) => void,
) {
  const form = useForm<RegisterFormValues>({
    resolver: useRegisterResolver(labels.errors),
    defaultValues: useInitialValues(),
    mode: "onBlur",
  });
  const consentId = useId();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Raised after every server refusal: a shown password is hidden again, the value is kept
  // (UX 4.4 for the 18+ block, UX 4.7.3 for every other refusal, QLT-06).
  const [refusals, setRefusals] = useState(0);
  const { summaryId, markDateBlocked } = useUnderageBlock(form);
  const { isSubmitting, errors } = form.formState;
  useFocusAfterRefusal(summary, isSubmitting, refs);

  const onValid = async (values: RegisterFormValues): Promise<void> => {
    setSummary(null);
    const settled = await settle(registerAction(values));
    if ("result" in settled && settled.result.ok) {
      setLeaving(true);
      onRegistered(values.email);
      return;
    }
    const outcome = outcomeOf(settled, REGISTER_FIELDS);
    if (outcome.kind !== "navigating") setRefusals((count) => count + 1);
    if (outcome.kind === "underage") markDateBlocked();
    showOutcome(outcome, {
      setFieldError: (field, message) => {
        form.setError(field, { type: "server", message });
      },
      focusField: form.setFocus,
      showSummary: setSummary,
      leave: () => {
        setLeaving(true);
      },
    });
  };
  const submit = form.handleSubmit(onValid, () => {
    setSummary("fields");
  });
  const items = summaryItemsFor(
    REGISTER_FIELDS,
    summaryLabels(labels),
    (field) => errors[field]?.message,
    // A tick box's entry links to it (UX 4.9.2).
  ).map((item) => (item.field === "privacyConsent" ? { ...item, targetId: consentId } : item));

  return {
    control: form.control,
    summary,
    items,
    summaryId,
    consentId,
    refusals,
    summaryVisible: isSummaryVisible(summary, items.length),
    busy: isSubmitting || leaving,
    keepDraft: (): void => {
      keepRegisterDraft(form.getValues());
    },
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      void submit(event);
    },
  };
}
