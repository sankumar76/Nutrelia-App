"use client";

import { useEffect, useMemo, useRef, useState, type RefObject, type SubmitEvent } from "react";
import { useForm } from "react-hook-form";
import { resendVerificationAction } from "@/actions/auth";
import type { ResendVerificationInput } from "@/lib/contracts/verification";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { AllFieldsRequired } from "./all-fields-required";
import { settle } from "./auth-outcome";
import { AuthSubmitButton } from "./auth-submit-button";
import { AuthTextField } from "./auth-text-field";
import { usePreloadCheckEmail } from "./lazy-check-email";
import { RegisterLoginLink } from "./register-login-link";
import { sendOutcome, type SendError } from "./resend-state";
import { SendErrorAlert } from "./send-error-alert";
import { SentenceWithEmail } from "./sentence-with-email";
import { StateHeading } from "./state-heading";
import type { SendNewLinkLabels } from "./verification-labels";

interface SendNewLinkFormProps {
  readonly labels: SendNewLinkLabels;
  /** True when this state replaced another one in place, so its H1 takes focus. */
  readonly focusHeading: boolean;
  /**
   * The address of a signed-in unverified visitor. The mail goes there whatever is sent (AC-6), so it
   * is stated instead of asked for.
   */
  readonly sessionEmail?: string | undefined;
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
  { labels, sessionEmail, onSent }: SendNewLinkFormProps,
  submitRef: RefObject<HTMLButtonElement | null>,
) {
  const resolver = useResendResolver(labels.emailInvalid);
  const form = useForm<ResendVerificationInput>({
    // A stated address is not the visitor's to correct, so it is not checked here.
    ...(sessionEmail === undefined ? { resolver } : {}),
    defaultValues: { email: sessionEmail ?? "" },
    mode: "onBlur",
  });
  const [error, setError] = useState<SendError | null>(null);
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

interface NewLinkFieldsProps {
  readonly labels: SendNewLinkLabels;
  readonly form: ReturnType<typeof useSendNewLink>;
  readonly asksAddress: boolean;
  readonly submitRef: RefObject<HTMLButtonElement | null>;
}

function NewLinkFields({ labels, form, asksAddress, submitRef }: NewLinkFieldsProps) {
  return (
    <form method="post" noValidate onSubmit={form.onSubmit} className="flex flex-col gap-4">
      <SendErrorAlert error={form.error} labels={labels} />
      {asksAddress ? (
        <>
          <AllFieldsRequired>{labels.allRequired}</AllFieldsRequired>
          <AuthTextField
            control={form.control}
            name="email"
            label={labels.email}
            type="email"
            autoComplete="email"
            announceError
          />
        </>
      ) : null}
      <AuthSubmitButton
        ref={submitRef}
        busy={form.busy}
        label={labels.submit}
        busyLabel={labels.submitting}
      />
    </form>
  );
}

/**
 * "Send a new link" (ux-spec 4.8.2): reached from `/verify-email` without a token, after a reload, or
 * from the expired page. It asks a guest for the address, because nothing remembers it.
 */
export function SendNewLinkForm(props: SendNewLinkFormProps) {
  const { labels, focusHeading, sessionEmail } = props;
  const submitRef = useRef<HTMLButtonElement>(null);
  const form = useSendNewLink(props, submitRef);
  usePreloadCheckEmail();

  return (
    <>
      <StateHeading focusOnArrival={focusHeading}>{labels.title}</StateHeading>
      <p>
        {sessionEmail === undefined ? (
          labels.intro
        ) : (
          <SentenceWithEmail template={labels.toOwn} email={sessionEmail} />
        )}
      </p>
      <NewLinkFields
        labels={labels}
        form={form}
        asksAddress={sessionEmail === undefined}
        submitRef={submitRef}
      />
      <p className="text-center text-sm">
        {labels.loginPrompt} <RegisterLoginLink>{labels.loginLink}</RegisterLoginLink>
      </p>
    </>
  );
}
