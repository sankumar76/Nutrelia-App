"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRef, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { PasswordField } from "./password-field";
import type { RegisterFormLabels } from "./register-labels";
import { RegisterErrorSummary } from "./register-error-summary";
import { RegisterTextField } from "./register-text-field";
import { useRegisterForm } from "./use-register-form";

/** Stops a mouse or touch press from moving focus (and so from blurring the field being edited). */
function keepFocusOnPress(event: MouseEvent<HTMLButtonElement>): void {
  event.preventDefault();
}

/**
 * The register form (SCR-02, AC-1 to AC-5, AC-10; NUT-19 AC-2, AC-4, AC-8). Behaviour is in `useRegisterForm`; the refusals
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
          id={form.summaryId}
        />
      ) : null}

      <RegisterTextField
        control={form.control}
        name="username"
        label={labels.username.label}
        hint={labels.username.hint}
        type="text"
        autoComplete="username"
        announceError={announceError}
      />
      <RegisterTextField
        control={form.control}
        name="email"
        label={labels.email.label}
        type="email"
        autoComplete="email"
        announceError={announceError}
      />
      <RegisterTextField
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
        key={form.blocks}
        control={form.control}
        labels={labels}
        announceError={announceError}
      />

      <Button
        ref={submitRef}
        type="submit"
        disabled={form.busy}
        aria-busy={form.busy}
        // DEF-019: pressing the button used to blur the last field first. Its message then appeared,
        // the button moved, and the release landed beside it: the first click was lost. Cancelling
        // the press keeps focus where it is, so nothing moves; the click still submits, and a
        // failed submit moves focus to the first invalid field (AC-2). Keyboard use is unchanged.
        onMouseDown={keepFocusOnPress}
      >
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
