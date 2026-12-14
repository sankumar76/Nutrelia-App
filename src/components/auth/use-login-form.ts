"use client";

import { useEffect, useMemo, useState, type SubmitEvent } from "react";
import { useForm } from "react-hook-form";
import { loginAction } from "@/actions/auth";
import type { LoginFormValues } from "@/lib/contracts/login";
import { isLoginErrorKey, LOGIN_FIELDS } from "@/lib/contracts/login-fields";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { isSummaryVisible, outcomeOf, settle, type Summary } from "./auth-outcome";
import type { LoginFormLabels } from "./login-labels";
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
function useLoginResolver(errors: LoginFormLabels["errors"]) {
  const resolver = useMemo(
    () =>
      zodFormResolver<LoginFormValues>(
        () => import("@/lib/contracts/login").then((module) => module.loginFormSchema),
        (key) => (isLoginErrorKey(key) ? errors[key] : key),
      ),
    [errors],
  );
  useEffect(() => {
    resolver.preload();
  }, [resolver]);
  return resolver;
}

/**
 * State and behaviour of the log-in form (SCR-04, AC-1, AC-3, AC-4): react-hook-form with the schema
 * the action uses, validation on blur and on submit, and the refusals of the server. The action
 * redirects on success, so `leaving` keeps the button busy until the Diary arrives (QLT-01). After a
 * refused attempt the password is cleared, the ID or email is kept and focus goes to the password
 * (UX 4.4). `next` is only passed on: the action checks it again.
 */
export function useLoginForm(
  labels: LoginFormLabels,
  refs: AuthFormRefs,
  next: string | undefined,
) {
  const form = useForm<LoginFormValues>({
    resolver: useLoginResolver(labels.errors),
    defaultValues: { identifier: "", password: "" },
    mode: "onBlur",
  });
  const [summary, setSummary] = useState<Summary | null>(null);
  const [leaving, setLeaving] = useState(false);
  const { isSubmitting, errors } = form.formState;
  useFocusAfterRefusal(summary, isSubmitting, refs);

  const onValid = async (values: LoginFormValues): Promise<void> => {
    setSummary(null);
    const settled = await settle(loginAction(next === undefined ? values : { ...values, next }));
    const outcome = outcomeOf(settled, LOGIN_FIELDS, "UNAUTHENTICATED");
    if (outcome.kind === "credentials") {
      form.setValue("password", "");
      form.setFocus("password");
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
    LOGIN_FIELDS,
    { identifier: labels.identifier.label, password: labels.password.label },
    (field) => errors[field]?.message,
  );

  return {
    control: form.control,
    summary,
    items,
    summaryVisible: isSummaryVisible(summary, items.length),
    busy: isSubmitting || leaving,
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      void submit(event);
    },
  };
}
