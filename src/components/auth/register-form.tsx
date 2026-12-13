"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { AuthTextField } from "./auth-text-field";
import { PasswordField } from "./password-field";
import { RegisterErrorSummary } from "./register-error-summary";
import type { RegisterFormLabels } from "./register-labels";
import { useRegisterForm } from "./use-register-form";

/**
 * The register form (SCR-02, AC-1 to AC-5, AC-10). Behaviour is in `useRegisterForm`; the refusals
 * of the server are mapped in `register-outcome.ts`.
 */
export function RegisterForm({ labels }: { readonly labels: RegisterFormLabels }) {
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const form = useRegisterForm(labels, { summary: summaryRef, submit: submitRef });
  const announceError = !form.summaryVisible;

  return (
    <form method="post" noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      {form.summary !== null && form.summaryVisible ? (
        <RegisterErrorSummary
          ref={summaryRef}
          summary={form.summary}
          items={form.items}
          labels={labels}
        />
      ) : null}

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
      <PasswordField
        control={form.control}
        name="password"
        label={labels.password.label}
        showLabel={labels.password.show}
        autoComplete="new-password"
        hint={labels.password.hint}
        strength={labels.strength}
        announceError={announceError}
      />

      <Button ref={submitRef} type="submit" disabled={form.busy} aria-busy={form.busy}>
        {form.busy ? (
          <>
            <LoaderCircleIcon
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
            />
            {labels.submitting}
          </>
        ) : (
          labels.submit
        )}
      </Button>
    </form>
  );
}
