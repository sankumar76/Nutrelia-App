"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describedByOf } from "./described-by";

/** The `autocomplete` value of the log-in password input, named once so the form and the field agree. */
export const CURRENT_PASSWORD = "current-password";

/**
 * Marks the row that holds the password input and its Show password button, so a form can tell that
 * focus is "in the password field" whichever of the two has it (UX 4.7.2).
 */
export const PASSWORD_CONTROLS_SELECTOR = "[data-password-controls]";

interface PasswordFieldProps<TValues extends FieldValues> {
  readonly control: Control<TValues>;
  readonly name: FieldPath<TValues>;
  readonly label: string;
  /** The name of the show/hide button; it never changes, `aria-pressed` carries the state. */
  readonly showLabel: string;
  /** `new-password` when choosing one (sign-up), `current-password` when typing it (log-in). */
  readonly autoComplete: "new-password" | typeof CURRENT_PASSWORD;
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
  /**
   * The id of the alert that explains why the field is locked (log-in lock, UX 4.7.2). While set the
   * input is natively `disabled`, keeps its value, and points at the alert.
   */
  readonly lockedBy?: string | undefined;
  /**
   * A number the form raises after every server refusal (UX 4.7.3): each change puts a shown
   * password back to hidden. The value stays and nothing is announced.
   */
  readonly hideSignal?: number;
}

/**
 * Whether the password is shown. It goes back to hidden when `hideSignal` changes and when the
 * field becomes locked (UX 4.7.2, 4.7.3), by adjusting the state while rendering, so no frame ever
 * shows the value of a disabled field and no effect is needed.
 */
function useVisibility(hideSignal: number | undefined, locked: boolean) {
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState({ hideSignal, locked });
  if (seen.hideSignal !== hideSignal || seen.locked !== locked) {
    setSeen({ hideSignal, locked });
    if (visible) setVisible(false);
  }
  return [visible && !locked, setVisible] as const;
}

interface PasswordToggleProps {
  readonly label: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly onToggle: () => void;
}

/** The show/hide button: a fixed name, `aria-pressed` for the state, natively disabled while locked. */
function PasswordToggle({ label, visible, locked, onToggle }: PasswordToggleProps) {
  return (
    <Button
      type="button"
      variant="outline"
      className="min-w-(--tap) px-0"
      aria-label={label}
      aria-pressed={visible}
      disabled={locked}
      onClick={onToggle}
    >
      {visible ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
    </Button>
  );
}

/**
 * The password input with a show/hide button and, on sign-up, the live strength meter. The button
 * is a real button with `aria-pressed` and a name that does not change (a changing name plus the
 * pressed state would say the opposite). Pasting is never blocked (WCAG 3.3.8) and there is no
 * second "repeat password" field. Shared by `RegisterForm` and `LoginForm`.
 */
// STD-17: over 40 lines on purpose. Nearly all of it is the one JSX tree of the field (label, input,
// toggle, strength, hint, error) inside the Controller render callback, which has to see
// `fieldState`; the toggle, the visibility rule and the described-by list are already separate.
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
  lockedBy,
  hideSignal,
}: PasswordFieldProps<TValues>) {
  const locked = lockedBy !== undefined;
  const [visible, setVisible] = useVisibility(hideSignal, locked);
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
          blockedById: lockedBy,
          errorId: fieldState.invalid ? errorId : undefined,
        });
        const typed: unknown = field.value;
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <div className="flex gap-2" data-password-controls="">
              <Input
                {...field}
                id={inputId}
                type={visible ? "text" : "password"}
                autoComplete={autoComplete}
                disabled={locked}
                aria-required={required ? true : undefined}
                aria-invalid={fieldState.invalid}
                aria-describedby={describedBy}
              />
              <PasswordToggle
                label={showLabel}
                visible={visible}
                locked={locked}
                onToggle={() => {
                  setVisible((current) => !current);
                }}
              />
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
