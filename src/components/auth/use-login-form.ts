"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
  type SubmitEvent,
} from "react";
import { useForm, type UseFormReturn, type UseFormSetFocus } from "react-hook-form";
import { loginAction } from "@/actions/auth";
import type { LoginFormValues } from "@/lib/contracts/login";
import { isLoginErrorKey, LOGIN_FIELDS } from "@/lib/contracts/login-fields";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { isSummaryVisible, outcomeOf, settle, type Summary } from "./auth-outcome";
import type { LoginFormLabels } from "./login-labels";
import { PASSWORD_CONTROLS_SELECTOR } from "./password-field";
import { dropRegisterDraft } from "./register-draft";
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

/** Where focus was when the form was submitted, which decides where the lock leaves it (UX 4.7.2). */
type FocusAtSubmit = "submit" | "password" | "other";

function focusAtSubmit(refs: AuthFormRefs): FocusAtSubmit {
  const active = document.activeElement;
  if (active === null) return "other";
  if (active === refs.submit.current) return "submit";
  // The input and the Show password button both count: the lock disables both (QLT-12).
  return active.closest(PASSWORD_CONTROLS_SELECTOR) === null ? "other" : "password";
}

/**
 * After the lock arrives (UX 4.7.2): focus stays on the button if it was there; if it was in the
 * password input or on its Show password button, which the lock disables, it moves to the User ID field; otherwise it stays. Never
 * to the page or the alert. Waits until submitting has ended, as the other refusals do.
 */
function useFocusAfterLock(
  locked: boolean,
  submitting: boolean,
  refs: AuthFormRefs,
  at: RefObject<FocusAtSubmit>,
  setFocus: UseFormSetFocus<LoginFormValues>,
): void {
  const { submit } = refs;
  // Runs once when the lock arrives (and submitting has ended), never on a later render, so it
  // cannot pull focus back from wherever the person has moved it since.
  useEffect(() => {
    if (!locked || submitting) return;
    if (at.current === "submit") submit.current?.focus();
    if (at.current === "password") setFocus("identifier");
  }, [locked, submitting, submit, at, setFocus]);
}

/** The `onValid` of the submit: sends the values to the action and puts its answer on the form. */
function loginAttemptHandler(
  form: UseFormReturn<LoginFormValues>,
  next: string | undefined,
  setSummary: (summary: Summary | null) => void,
  setLeaving: (leaving: boolean) => void,
): (values: LoginFormValues) => Promise<void> {
  return async (values) => {
    setSummary(null);
    const settled = await settle(loginAction(next === undefined ? values : { ...values, next }));
    const outcome = outcomeOf(settled, LOGIN_FIELDS, { credentialsCode: "UNAUTHENTICATED" });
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
}

/**
 * State and behaviour of the log-in form (SCR-04, AC-1, AC-3, AC-4): react-hook-form with the schema
 * the action uses, validation on blur and on submit, and the refusals of the server. The action
 * redirects on success, so `leaving` keeps the button busy until the Diary arrives (QLT-01). After a
 * refused attempt the password is cleared, the ID or email is kept and focus goes to the password
 * (UX 4.4). `next` is only passed on: the action checks it again.
 *
 * Locked state (AUTH-06, UX 4.7.2): after a `RATE_LIMITED` answer the form shows one alert, the
 * password input is disabled with its value kept, the button is `aria-disabled` and does nothing,
 * and the User ID stays editable. There is no timer: the lock ends when the page is reloaded.
 */
// STD-17: a few lines over 40 on purpose. The hook is one linear sequence (form, state, three
// effects, the handler) and what it returns is one object; the focus rules, the resolver and the
// attempt handler are already separate functions above. A ref read inside a helper called while
// rendering is refused by react-hooks/refs, so the submit handler stays inline.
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
  const lockId = useId();
  const submittedFrom = useRef<FocusAtSubmit>("other");
  const { isSubmitting, errors } = form.formState;
  const locked = summary === "rateLimited";
  // The locked state has its own focus rules, below.
  useFocusAfterRefusal(locked ? null : summary, isSubmitting, refs);
  useFocusAfterLock(locked, isSubmitting, refs, submittedFrom, form.setFocus);
  // Someone who reaches Log in has left sign-up: what was kept for Back is dropped (NUT-119).
  useEffect(dropRegisterDraft, []);

  const onValid = loginAttemptHandler(form, next, setSummary, setLeaving);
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
    lockId: locked ? lockId : undefined,
    summaryVisible: isSummaryVisible(summary, items.length),
    busy: isSubmitting || leaving,
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      // A locked form sends nothing: not by the button, not by Enter in the User ID field.
      if (locked) {
        event.preventDefault();
        return;
      }
      submittedFrom.current = focusAtSubmit(refs);
      void submit(event);
    },
  };
}
