"use client";

import { useRef } from "react";
import { AllFieldsRequired } from "./all-fields-required";
import { AuthErrorSummary } from "./auth-error-summary";
import { AuthSubmitButton } from "./auth-submit-button";
import { AuthTextField } from "./auth-text-field";
import { PasswordField } from "./password-field";
import { PasswordStrength } from "./password-strength";
import { PrivacyConsentField } from "./privacy-consent-field";
import type { RegisterFormLabels } from "./register-labels";
import { useRegisterForm } from "./use-register-form";

/**
 * The register form (SCR-02, AC-1 to AC-5, AC-10; NUT-19 AC-2, AC-4, AC-8). Behaviour is in
 * `useRegisterForm`; the refusals of the server are mapped in `auth-outcome.ts`.
 *
 * Over the 40-line guideline (coding standards section 1) by design: the body is declarative
 * markup, one element per field, with no branches. A new field adds one element here.
 */
export function RegisterForm({
  labels,
  onRegistered,
}: {
  readonly labels: RegisterFormLabels;
  /** Called with the submitted address when the server accepts the sign-up. */
  readonly onRegistered: (email: string) => void;
}) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const form = useRegisterForm(labels, { summary: summaryRef, submit: submitRef }, onRegistered);
  const announceError = !form.summaryVisible;

  return (
    <form method="post" noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      {form.summary !== null && form.summaryVisible ? (
        <AuthErrorSummary
          ref={summaryRef}
          summary={form.summary}
          items={form.items}
          labels={labels}
          id={form.summaryId}
        />
      ) : null}

      <AllFieldsRequired>{labels.allRequired}</AllFieldsRequired>

      <AuthTextField
        control={form.control}
        name="username"
        label={labels.username.label}
        hint={labels.username.hint}
        type="text"
        autoComplete="username"
        announceError={announceError}
      />
      <AuthTextField
        control={form.control}
        name="email"
        label={labels.email.label}
        type="email"
        autoComplete="email"
        announceError={announceError}
      />
      <AuthTextField
        control={form.control}
        name="dateOfBirth"
        label={labels.dateOfBirth.label}
        hint={labels.dateOfBirth.hint}
        type="date"
        autoComplete="bday"
        announceError={announceError}
        blockedBy={form.summary === "underage" ? form.summaryId : undefined}
      />
      <PasswordField
        // Every server refusal puts show/hide back to hidden (AC-8, UX 4.7.3).
        hideSignal={form.refusals}
        control={form.control}
        name="password"
        label={labels.password.label}
        showLabel={labels.password.show}
        autoComplete="new-password"
        hint={labels.password.hint}
        renderStrength={(password) => (
          <PasswordStrength
            password={password}
            label={labels.strength.label}
            text={labels.strength.text}
          />
        )}
        announceError={announceError}
      />
      <PrivacyConsentField
        control={form.control}
        id={form.consentId}
        labels={labels.consent}
        announceError={announceError}
        busy={form.busy}
        onLeaveForNotice={form.keepDraft}
      />

      <AuthSubmitButton
        ref={submitRef}
        busy={form.busy}
        label={labels.submit}
        busyLabel={labels.submitting}
      />
    </form>
  );
}
