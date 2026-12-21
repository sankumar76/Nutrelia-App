"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describedByOf } from "./described-by";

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
  /**
   * Draws the live strength meter for the typed value; absent on the log-in form. A function, so the
   * meter and its scoring code are imported only by the form that shows them: `/login` ships none
   * of it (PRF-02).
   */
  readonly renderStrength?: (password: string) => ReactNode;
  /** `false` while the error summary shows the messages, so a screen reader hears each only once. */
  readonly announceError: boolean;
  /** `aria-required="true"` on the input, never on the show/hide button (UX 4.5 R-1). */
  readonly required?: boolean;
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
  renderStrength,
  announceError,
  required = true,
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
        const describedBy = describedByOf({
          hintId: hint === undefined ? undefined : hintId,
          errorId: fieldState.invalid ? errorId : undefined,
        });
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
                aria-required={required ? true : undefined}
                aria-invalid={fieldState.invalid}
                aria-describedby={describedBy}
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
            {renderStrength?.(typeof typed === "string" ? typed : "")}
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
