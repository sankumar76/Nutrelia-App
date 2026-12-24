"use client";

import Link from "next/link";
import { CircleAlertIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject, type SubmitEvent } from "react";
import { useForm } from "react-hook-form";
import { resendVerificationAction } from "@/actions/auth";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { ResendVerificationInput } from "@/lib/contracts/verification";
import { LOGIN_PATH } from "@/lib/safe-next";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { AllFieldsRequired } from "./all-fields-required";
import { settle } from "./auth-outcome";
import { AuthSubmitButton } from "./auth-submit-button";
import { AuthTextField } from "./auth-text-field";
import { sendOutcome, type SendOutcome } from "./resend-state";
import { StateHeading } from "./state-heading";
import type { SendNewLinkLabels } from "./verification-labels";

interface SendNewLinkFormProps {
  readonly labels: SendNewLinkLabels;
  /** True when this state replaced another one in place, so its H1 takes focus. */
  readonly focusHeading: boolean;
  readonly onSent: (email: string) => void;
}

/** The browser-side resolver; the schema is a deferred chunk, as on the other forms. */
function useResendResolver(emailInvalid: string) {
  const resolver = useMemo(
    () =>
      zodFormResolver<ResendVerificationInput>(
        () =>
          import("@/lib/contracts/verification").then((module) => module.resendVerificationSchema),
        () => emailInvalid,
      ),
    [emailInvalid],
  );
  useEffect(() => {
    resolver.preload();
  }, [resolver]);
  return resolver;
}

/** State of the form: the same uniform answer whether or not the address has an account (AC-6). */
function useSendNewLink(
  labels: SendNewLinkLabels,
  onSent: (email: string) => void,
  submitRef: RefObject<HTMLButtonElement | null>,
) {
  const form = useForm<ResendVerificationInput>({
    resolver: useResendResolver(labels.emailInvalid),
    defaultValues: { email: "" },
    mode: "onBlur",
  });
  const [error, setError] = useState<Exclude<SendOutcome, "sent"> | null>(null);
  const { isSubmitting } = form.formState;
  // UX 4.4: after a refusal or a failure focus stays on the button, once it is enabled again.
  useEffect(() => {
    if (error !== null && !isSubmitting) submitRef.current?.focus();
  }, [error, isSubmitting, submitRef]);

  const submit = form.handleSubmit(async ({ email }) => {
    setError(null);
    const outcome = sendOutcome(await settle(resendVerificationAction({ email })));
    if (outcome === "sent") onSent(email);
    else setError(outcome);
  });
  return {
    control: form.control,
    error,
    busy: isSubmitting,
    onSubmit: (event: SubmitEvent<HTMLFormElement>): void => {
      void submit(event);
    },
  };
}

/**
 * "Send a new link" (ux-spec 4.8.2): reached from `/verify-email` without a token, after a reload, or
 * from the expired page. It asks for the address, because nothing remembers it.
 */
export function SendNewLinkForm({ labels, focusHeading, onSent }: SendNewLinkFormProps) {
  const submitRef = useRef<HTMLButtonElement>(null);
  const form = useSendNewLink(labels, onSent, submitRef);

  return (
    <>
      <StateHeading focusOnArrival={focusHeading}>{labels.title}</StateHeading>
      <p>{labels.intro}</p>
      <form method="post" noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
        {form.error === null ? null : (
          <Alert variant="destructive">
            <CircleAlertIcon aria-hidden="true" />
            <AlertDescription>
              {form.error === "rateLimited" ? labels.rateLimited : labels.internal}
            </AlertDescription>
          </Alert>
        )}
        <AllFieldsRequired>{labels.allRequired}</AllFieldsRequired>
        <AuthTextField
          control={form.control}
          name="email"
          label={labels.email}
          type="email"
          autoComplete="email"
          announceError
        />
        <AuthSubmitButton
          ref={submitRef}
          busy={form.busy}
          label={labels.submit}
          busyLabel={labels.submitting}
        />
      </form>
      <p className="text-center text-sm">
        {labels.loginPrompt}{" "}
        <Link
          href={LOGIN_PATH}
          className="text-brand-ink inline-flex min-h-(--tap) items-center font-semibold underline underline-offset-4"
        >
          {labels.loginLink}
        </Link>
      </p>
    </>
  );
}
