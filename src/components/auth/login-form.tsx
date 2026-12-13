"use client";

import { CircleAlertIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { loginAction } from "@/actions/auth";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { isLoginErrorKey, LOGIN_FIELDS, type LoginField } from "@/lib/contracts/login-fields";
import type { LoginFormValues } from "@/lib/contracts/login";
import { zodFormResolver } from "@/lib/zod-form-resolver";
import { AuthTextField } from "./auth-text-field";
import type { LoginFormLabels } from "./login-labels";
import { PasswordField } from "./password-field";
// The redirect-is-success rule is the register form's (QLT-01): one copy of it for both forms.
import { isNavigationError, settle } from "./register-outcome";

/** What the error summary is saying: field messages, or one form-level message. */
type Summary = "fields" | "credentials" | "internal";

function isLoginField(name: string): name is LoginField {
  return LOGIN_FIELDS.some((field) => field === name);
}

/** The messages to list in the summary, in tab order, one per invalid field. */
function listMessages(errors: FieldErrors<LoginFormValues>, labels: LoginFormLabels) {
  const fieldLabels: Readonly<Record<LoginField, string>> = {
    identifier: labels.identifier.label,
    password: labels.password.label,
  };
  return LOGIN_FIELDS.flatMap((field) => {
    const message = errors[field]?.message;
    return message === undefined ? [] : [{ field, label: fieldLabels[field], message }];
  });
}

/**
 * The log-in form (SCR-04, AC-1, AC-3, AC-4, AC-9). react-hook-form with the schema the action
 * uses. Validation runs on blur and on submit. The action redirects on success, so this component
 * only handles refusals. After a refused attempt the password is cleared, the ID or email is kept
 * and focus goes to the password (UX section 4.4); the summary is the one `role="alert"`.
 * `next` is only passed on: the action checks it again.
 */
export function LoginForm({
  labels,
  next,
}: {
  readonly labels: LoginFormLabels;
  /** The page's `next` search parameter, already reduced to a same-site path by the page. */
  readonly next?: string;
}) {
  // The contract's messages are keys; the page hands the browser their texts (`labels.errors`).
  // The schema is a deferred chunk (architecture section 7, "Form routes"): the form asks for it
  // on mount, so it has normally arrived before the first blur.
  const resolver = useMemo(
    () =>
      zodFormResolver<LoginFormValues>(
        () => import("@/lib/contracts/login").then((module) => module.loginFormSchema),
        (key) => (isLoginErrorKey(key) ? labels.errors[key] : key),
      ),
    [labels.errors],
  );
  useEffect(() => {
    resolver.preload();
  }, [resolver]);
  const form = useForm<LoginFormValues>({
    resolver,
    defaultValues: { identifier: "", password: "" },
    mode: "onBlur",
  });
  const { control, formState, handleSubmit, setError, setFocus, setValue } = form;
  const [summary, setSummary] = useState<Summary | null>(null);
  // A successful log-in redirects: the button stays busy until the Diary arrives (QLT-01).
  const [leaving, setLeaving] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);

  // A server fault leaves focus on the button (UX 4.4). The button is disabled while the request is
  // pending, so focus moves only once the form is idle again.
  useEffect(() => {
    if (summary === "internal" && !formState.isSubmitting) submitRef.current?.focus();
  }, [summary, formState.isSubmitting]);

  async function onValid(values: LoginFormValues): Promise<void> {
    setSummary(null);
    const settled = await settle(loginAction(next === undefined ? values : { ...values, next }));
    // On success the action redirects, and the client sees the action's promise reject with the
    // navigation error while the router navigates: that is success, not a fault.
    if ("thrown" in settled ? isNavigationError(settled.thrown) : settled.result.ok) {
      setLeaving(true);
      return;
    }
    if ("thrown" in settled || settled.result.ok || settled.result.error.code === "INTERNAL") {
      // A server fault (or a network failure): say so and keep the values.
      setSummary("internal");
      return;
    }

    const { code, fieldErrors } = settled.result.error;
    if (code === "VALIDATION" && fieldErrors !== undefined) {
      let first: LoginField | undefined;
      for (const [name, messages] of Object.entries(fieldErrors)) {
        const message = messages[0];
        if (!isLoginField(name) || message === undefined) continue;
        setError(name, { type: "server", message });
        first ??= name;
      }
      setSummary("fields");
      setFocus(
        LOGIN_FIELDS.find((field) => fieldErrors[field] !== undefined) ?? first ?? "identifier",
      );
      return;
    }
    // Wrong ID or password, unknown account, malformed value: one message, no field marked.
    setValue("password", "");
    setSummary("credentials");
    setFocus("password");
  }

  const messages = listMessages(formState.errors, labels);
  const formMessage =
    summary === "credentials"
      ? labels.invalidCredentials
      : summary === "internal"
        ? labels.internal
        : undefined;
  const listVisible = summary === "fields" && messages.length > 0;
  const summaryVisible = formMessage !== undefined || listVisible;
  const busy = formState.isSubmitting || leaving;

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
        <Alert variant="destructive">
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
        name="identifier"
        label={labels.identifier.label}
        type="text"
        autoComplete="username"
        announceError={!summaryVisible}
      />
      <PasswordField
        control={control}
        name="password"
        label={labels.password.label}
        showLabel={labels.password.show}
        autoComplete="current-password"
        announceError={!summaryVisible}
      />

      <Button ref={submitRef} type="submit" disabled={busy} aria-busy={busy}>
        {busy ? (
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
