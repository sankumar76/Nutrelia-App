"use client";

import { useId } from "react";
import { Controller, type Control } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { RegisterInput } from "@/lib/contracts/auth";

/** Keeps the mobile keyboard and the browser from "fixing" an ID or an address as if it were prose. */
const PLAIN_TEXT_INPUT = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;

interface RegisterTextFieldProps {
  readonly control: Control<RegisterInput>;
  readonly name: "username" | "email" | "dateOfBirth";
  readonly label: string;
  /** Shown under the input before any error; absent for the email field. */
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
}

/**
 * Label above, input, hint and inline error, linked with `aria-describedby`; `aria-invalid` on the
 * input and `data-invalid` on the field (architecture section 10, UI rule 1).
 */
export function RegisterTextField({
  control,
  name,
  label,
  hint,
  type,
  autoComplete,
  announceError,
  blockedBy,
}: RegisterTextFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const describedBy = [
          hint === undefined ? undefined : hintId,
          blockedBy,
          fieldState.invalid && blockedBy === undefined ? errorId : undefined,
        ]
          .filter((id): id is string => id !== undefined)
          .join(" ");
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <Input
              {...field}
              {...(type === "date" ? undefined : PLAIN_TEXT_INPUT)}
              id={inputId}
              type={type}
              autoComplete={autoComplete}
              aria-invalid={fieldState.invalid}
              aria-describedby={describedBy === "" ? undefined : describedBy}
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
