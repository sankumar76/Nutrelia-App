"use client";

import { useId } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describedByOf } from "./described-by";

/** Keeps the mobile keyboard and the browser from "fixing" an ID or an address as if it were prose. */
const PLAIN_TEXT_INPUT = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

interface AuthTextFieldProps<TValues extends FieldValues> {
  readonly control: Control<TValues>;
  readonly name: FieldPath<TValues>;
  readonly label: string;
  /** Shown under the input before any error; absent when the field needs none. */
  readonly hint?: string;
  readonly type: "text" | "email" | "date";
  readonly autoComplete: "username" | "email" | "bday";
  /** `false` while the error summary shows the messages, so a screen reader hears each only once. */
  readonly announceError: boolean;
  /**
   * The id of the 18+ block message while it is shown: the field is invalid and points at that
   * message, and shows no error text of its own, so a screen reader reads the sentence once (AC-8).
   */
  readonly blockedBy?: string | undefined;
  /**
   * Whether the input is required: it then carries `aria-required="true"` (UX 4.5 R-1). Never the
   * native `required`, because the forms are `noValidate` and the 4.4 messages are the only
   * validation UI. Every field of the auth forms is required, hence the default.
   */
  readonly required?: boolean;
}

/**
 * A text field of the sign-up and log-in forms: label above, input, hint and inline error, linked
 * with `aria-describedby`; `aria-invalid` on the input and `data-invalid` on the field (architecture
 * section 10, UI rule 1). Shared by `RegisterForm` and `LoginForm`.
 */
export function AuthTextField<TValues extends FieldValues>({
  control,
  name,
  label,
  hint,
  type,
  autoComplete,
  announceError,
  blockedBy,
  required = true,
}: AuthTextFieldProps<TValues>) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const describedBy = describedByOf({
          hintId: hint === undefined ? undefined : hintId,
          blockedById: blockedBy,
          errorId: fieldState.invalid && blockedBy === undefined ? errorId : undefined,
        });
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <Input
              {...field}
              {...(type === "date" ? undefined : PLAIN_TEXT_INPUT)}
              id={inputId}
              type={type}
              autoComplete={autoComplete}
              aria-required={required ? true : undefined}
              aria-invalid={fieldState.invalid}
              aria-describedby={describedBy}
            />
            {hint === undefined ? null : <FieldDescription id={hintId}>{hint}</FieldDescription>}
            {fieldState.invalid && blockedBy === undefined ? (
              <FieldError id={errorId} role={announceError ? "alert" : undefined}>
                {fieldState.error?.message}
              </FieldError>
            ) : null}
          </Field>
        );
      }}
    />
  );
}
