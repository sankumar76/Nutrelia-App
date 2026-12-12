"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { StrengthLevel } from "@/lib/password-strength";
import { PasswordStrength } from "./password-strength";

interface PasswordFieldProps<TValues extends FieldValues> {
  readonly control: Control<TValues>;
  readonly name: FieldPath<TValues>;
  readonly label: string;
  /** The name of the show/hide button; it never changes, `aria-pressed` carries the state. */
  readonly showLabel: string;
  /** `new-password` when choosing one (sign-up), `current-password` when typing it (log-in). */
  readonly autoComplete: "new-password" | "current-password";
  /** The rule shown under the field; absent on the log-in form. */
  readonly hint?: string;
  /** The live strength meter; absent on the log-in form. */
  readonly strength?: {
    readonly label: string;
    readonly text: Readonly<Record<StrengthLevel, string>>;
  };
  /** `false` while the error summary shows the messages, so a screen reader hears each only once. */
  readonly announceError: boolean;
}

/**
 * The password input with a show/hide button and, on sign-up, the live strength meter. The button
 * is a real button with `aria-pressed` and a name that does not change (a changing name plus the
 * pressed state would say the opposite). Pasting is never blocked (WCAG 3.3.8) and there is no
 * second "repeat password" field. Shared by `RegisterForm` and `LoginForm`.
 */
export function PasswordField<TValues extends FieldValues>({
  control,
  name,
  label,
  showLabel,
  autoComplete,
  hint,
  strength,
  announceError,
}: PasswordFieldProps<TValues>) {
  const [visible, setVisible] = useState(false);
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
          fieldState.invalid ? errorId : undefined,
        ]
          .filter((id): id is string => id !== undefined)
          .join(" ");
        const typed: unknown = field.value;
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <div className="flex gap-2">
              <Input
                {...field}
                id={inputId}
                type={visible ? "text" : "password"}
                autoComplete={autoComplete}
                aria-invalid={fieldState.invalid}
                aria-describedby={describedBy === "" ? undefined : describedBy}
              />
              <Button
                type="button"
                variant="outline"
                className="min-w-(--tap) px-0"
                aria-label={showLabel}
                aria-pressed={visible}
                onClick={() => {
                  setVisible((current) => !current);
                }}
              >
                {visible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
              </Button>
            </div>
            {strength === undefined ? null : (
              <PasswordStrength
                password={typeof typed === "string" ? typed : ""}
                label={strength.label}
                text={strength.text}
              />
            )}
            {hint === undefined ? null : <FieldDescription id={hintId}>{hint}</FieldDescription>}
            {fieldState.invalid ? (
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
