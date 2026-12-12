"use client";

import { CircleAlertIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { registerAction } from "@/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  isRegisterErrorKey,
  REGISTER_FIELDS,
  type RegisterField,
} from "@/lib/contracts/auth-fields";
import type { RegisterInput } from "@/lib/contracts/auth";
import type { Result } from "@/lib/result";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { AuthTextField } from "./auth-text-field";
import { PasswordField } from "./password-field";
import type { RegisterFormLabels } from "./register-labels";

/** What the error summary is saying: a list of field messages, or one form-level message. */
type Summary = "fields" | "conflict" | "internal";

function isRegisterField(name: string): name is RegisterField {
  return REGISTER_FIELDS.some((field) => field === name);
}

/** The messages to list in the summary, in tab order, one per invalid field. */
function listMessages(errors: FieldErrors<RegisterInput>, labels: RegisterFormLabels) {
  const fieldLabels: Readonly<Record<RegisterField, string>> = {
    username: labels.username.label,
    email: labels.email.label,
    password: labels.password.label,
  };
  return REGISTER_FIELDS.flatMap((field) => {
    const message = errors[field]?.message;
    return message === undefined ? [] : [{ field, label: fieldLabels[field], message }];
  });
}

/**
 * The register form (SCR-02, AC-1 to AC-5, AC-10). react-hook-form with the same Zod schema the
 * action uses; field errors from the server go back with `setError`. Validation runs on blur and
 * on submit. The action redirects to the Diary on success, so this component only handles refusals.
 */
export function RegisterForm({ labels }: { readonly labels: RegisterFormLabels }) {
  // The contract's messages are keys; the page hands the browser their texts (`labels.errors`).
  // The schema is a deferred chunk (architecture section 7, "Form routes"): the form asks for it
  // on mount, so it has normally arrived before the first blur.
  const resolver = useMemo(
    () =>
      zodFormResolver<RegisterInput>(
        () => import("@/lib/contracts/auth").then((module) => module.registerSchema),
        (key) => (isRegisterErrorKey(key) ? labels.errors[key] : key),
      ),
    [labels.errors],
  );
  useEffect(() => {
    resolver.preload();
  }, [resolver]);
  const form = useForm<RegisterInput>({
    resolver,
    defaultValues: { username: "", email: "", password: "" },
    mode: "onBlur",
  });
  const { control, formState, handleSubmit, setError, setFocus } = form;
  const [summary, setSummary] = useState<Summary | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  // A conflict moves focus to the summary (UX 4.4); a server failure leaves it on the button.
  useEffect(() => {
    if (summary === "conflict") summaryRef.current?.focus();
  }, [summary]);

  async function onValid(values: RegisterInput): Promise<void> {
    setSummary(null);
    let result: Result<never> | undefined;
    try {
      result = await registerAction(values);
    } catch {
      result = undefined;
      setSummary("internal");
    }
    // A successful sign-up redirects to the Diary, so a result only arrives for a refusal.
    if (result === undefined || result.ok) return;

    const { code, fieldErrors } = result.error;
    if (code === "VALIDATION" && fieldErrors !== undefined) {
      let first: RegisterField | undefined;
      for (const [name, messages] of Object.entries(fieldErrors)) {
        const message = messages[0];
        if (!isRegisterField(name) || message === undefined) continue;
        setError(name, { type: "server", message });
        first ??= name;
      }
      setSummary("fields");
      const firstInOrder = REGISTER_FIELDS.find((field) => fieldErrors[field] !== undefined);
      setFocus(firstInOrder ?? first ?? "username");
      return;
    }
    setSummary(code === "CONFLICT" ? "conflict" : "internal");
    if (code !== "CONFLICT") submitRef.current?.focus();
  }

  const messages = listMessages(formState.errors, labels);
  const formMessage =
    summary === "conflict" ? labels.conflict : summary === "internal" ? labels.internal : undefined;
  const listVisible = summary === "fields" && messages.length > 0;
  const summaryVisible = formMessage !== undefined || listVisible;

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void handleSubmit(onValid, () => {
          setSummary("fields");
        })(event);
      }}
      className="flex flex-col gap-4"
    >
      {summaryVisible ? (
        <Alert variant="destructive" ref={summaryRef} tabIndex={-1}>
          <CircleAlertIcon aria-hidden="true" />
          {formMessage === undefined ? (
            <>
              <AlertTitle>{labels.summaryTitle}</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-4">
                  {messages.map(({ field, label, message }) => (
                    <li key={field}>
                      {label}: {message}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </>
          ) : (
            <AlertDescription>{formMessage}</AlertDescription>
          )}
        </Alert>
      ) : null}

      <AuthTextField
        control={control}
        name="username"
        label={labels.username.label}
        hint={labels.username.hint}
        type="text"
        autoComplete="username"
        announceError={!summaryVisible}
      />
      <AuthTextField
        control={control}
        name="email"
        label={labels.email.label}
        type="email"
        autoComplete="email"
        announceError={!summaryVisible}
      />
      <PasswordField
        control={control}
        name="password"
        label={labels.password.label}
        showLabel={labels.password.show}
        autoComplete="new-password"
        hint={labels.password.hint}
        strength={labels.strength}
        announceError={!summaryVisible}
      />

      <Button
        ref={submitRef}
        type="submit"
        disabled={formState.isSubmitting}
        aria-busy={formState.isSubmitting}
      >
        {formState.isSubmitting ? (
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
