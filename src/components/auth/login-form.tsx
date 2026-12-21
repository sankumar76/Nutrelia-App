"use client";

import { useRef } from "react";
import { AllFieldsRequired } from "./all-fields-required";
import { AuthErrorSummary } from "./auth-error-summary";
import { AuthSubmitButton } from "./auth-submit-button";
import { AuthTextField } from "./auth-text-field";
import type { LoginFormLabels } from "./login-labels";
import { CURRENT_PASSWORD, PasswordField } from "./password-field";
import { useLoginForm } from "./use-login-form";

/**
 * The log-in form (SCR-04, AC-1, AC-3, AC-4, AC-9). Behaviour is in `useLoginForm`; the refusals of
 * the server are mapped in `auth-outcome.ts`, which the register form uses too. The summary is the
 * one `role="alert"`; when it is the lock message, the password and the button point at it.
 */
export function LoginForm({
  labels,
  next,
}: {
  readonly labels: LoginFormLabels;
  /** The page's `next` search parameter, already reduced to a same-site path by the page. */
  readonly next?: string;
}) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const form = useLoginForm(labels, { summary: summaryRef, submit: submitRef }, next);
  const announceError = !form.summaryVisible;

  return (
    <form method="post" noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      {form.summary !== null && form.summaryVisible ? (
        <AuthErrorSummary
          ref={summaryRef}
          summary={form.summary}
          items={form.items}
          labels={labels}
          id={form.lockId}
        />
      ) : null}

      <AllFieldsRequired>{labels.allRequired}</AllFieldsRequired>

      <AuthTextField
        control={form.control}
        name="identifier"
        label={labels.identifier.label}
        type="text"
        autoComplete="username"
        announceError={announceError}
      />
      <PasswordField
        control={form.control}
        name="password"
        label={labels.password.label}
        showLabel={labels.password.show}
        autoComplete={CURRENT_PASSWORD}
        announceError={announceError}
        lockedBy={form.lockId}
      />

      <AuthSubmitButton
        ref={submitRef}
        busy={form.busy}
        label={labels.submit}
        busyLabel={labels.submitting}
        lockedBy={form.lockId}
      />
    </form>
  );
}
