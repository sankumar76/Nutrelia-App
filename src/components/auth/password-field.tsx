"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useId, useState } from "react";
import { Controller, type Control } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { RegisterInput } from "@/lib/contracts/auth";
import { PasswordStrength } from "./password-strength";
import type { RegisterFormLabels } from "./register-labels";

interface PasswordFieldProps {
  readonly control: Control<RegisterInput>;
  readonly labels: RegisterFormLabels;
  /** See `RegisterTextField`: `false` while the error summary shows the messages. */
  readonly announceError: boolean;
}

/**
 * The password input with a show/hide button and the live strength meter. The button is a real
 * button with `aria-pressed` and a name that does not change (a changing name plus the pressed
 * state would say the opposite). Pasting is never blocked (WCAG 3.3.8) and there is no second
 * "repeat password" field.
 */
export function PasswordField({ control, labels, announceError }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <Controller
      name="password"
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={inputId}>{labels.password.label}</FieldLabel>
          <div className="flex gap-2">
            <Input
              {...field}
              id={inputId}
              type={visible ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.invalid ? `${hintId} ${errorId}` : hintId}
            />
            <Button
              type="button"
              variant="outline"
              className="min-w-(--tap) px-0"
              aria-label={labels.password.show}
              aria-pressed={visible}
              onClick={() => {
                setVisible((current) => !current);
              }}
            >
              {visible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            </Button>
          </div>
          <PasswordStrength
            password={field.value}
            label={labels.strength.label}
            text={labels.strength.text}
          />
          <FieldDescription id={hintId}>{labels.password.hint}</FieldDescription>
          {fieldState.invalid ? (
            <FieldError id={errorId} role={announceError ? "alert" : undefined}>
              {fieldState.error?.message}
            </FieldError>
          ) : null}
        </Field>
      )}
    />
  );
}
