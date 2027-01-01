"use client";

import { useEffect, useId, useMemo, useState, type SubmitEvent } from "react";
import { useForm } from "react-hook-form";
import { registerAction } from "@/actions/auth";
import { isRegisterErrorKey, REGISTER_FIELDS } from "@/lib/contracts/auth-fields";
import type { RegisterInput } from "@/lib/contracts/auth";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { isSummaryVisible, outcomeOf, settle, type Summary } from "./auth-outcome";
import type { RegisterFormLabels } from "./register-labels";
import {
  showOutcome,
  summaryItemsFor,
  useFocusAfterRefusal,
  type AuthFormRefs,
} from "./use-auth-form";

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
 * State and behaviour of the register form (SCR-02): react-hook-form with the same Zod schema the
 * action uses, validation on blur and on submit, the refusals of the server, and the focus rules.
 * On success the address goes to `onRegistered`, which shows Check your email in place (NUT-117); the
 * button stays busy until then, so the form is not sent twice.
 */
export function useRegisterForm(
  labels: RegisterFormLabels,
  refs: AuthFormRefs,
  onRegistered: (email: string) => void,
) {
  const form = useForm<RegisterInput>({
    resolver: useRegisterResolver(labels.errors),
    defaultValues: { username: "", email: "", dateOfBirth: "", password: "" },
    mode: "onBlur",
  });
  const [summary, setSummary] = useState<Summary | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Raised after every server refusal: a shown password is hidden again, the value is kept
  // (UX 4.4 for the 18+ block, UX 4.7.3 for every other refusal, QLT-06).
  const [refusals, setRefusals] = useState(0);
  const summaryId = useId();
  const { isSubmitting, errors } = form.formState;
  useFocusAfterRefusal(summary, isSubmitting, refs);

  const onValid = async (values: RegisterInput): Promise<void> => {
    setSummary(null);
    const settled = await settle(registerAction(values));
    if ("result" in settled && settled.result.ok) {
      setLeaving(true);
      onRegistered(values.email);
      return;
    }
    const outcome = outcomeOf(settled, REGISTER_FIELDS, undefined, labels.underAge);
    if (outcome.kind !== "navigating") setRefusals((count) => count + 1);
    if (outcome.kind === "underage") {
      // Marks the date field invalid for assistive technology; the sentence itself is only in the summary.
      form.setError("dateOfBirth", { type: "block" });
    }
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
    {
      username: labels.username.label,
      email: labels.email.label,
      dateOfBirth: labels.dateOfBirth.label,
      password: labels.password.label,
    },
    (field) => errors[field]?.message,
  );

  return {
    control: form.control,
    summary,
    items,
    summaryId,
    refusals,
    summaryVisible: isSummaryVisible(summary, items.length),
    busy: isSubmitting || leaving,
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      void submit(event);
    },
  };
}
