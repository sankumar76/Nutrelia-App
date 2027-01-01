"use client";

import { CircleAlertIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { describedByOf } from "./described-by";
import { keepFocusOnPress } from "./keep-focus-on-press";

interface AuthCheckboxFieldProps<TValues extends FieldValues> {
  readonly control: Control<TValues>;
  readonly name: FieldPath<TValues>;
  /** The id of the box, so the error summary can link to it. */
  readonly id: string;
  /** The accessible name of the box: plain text, no link inside it. */
  readonly label: string;
  /** Shown under the label and linked with `aria-describedby`; it may hold a link. */
  readonly description: ReactNode;
  /** `false` while the error summary shows the messages, so a screen reader hears each only once. */
  readonly announceError: boolean;
  /**
   * While the form is sending: the box is `aria-disabled` and ignores presses. Not the native
   * `disabled`, so a field error in the server's answer can still move focus to the box.
   */
  readonly busy: boolean;
  /** `aria-required="true"` on the box, never the native `required` (UX 4.5 R-1). */
  readonly required?: boolean;
}

/**
 * A required tick box of the sign-up form (UX 4.9.2): the shared `Checkbox`, its label, a
 * description and the inline error. The whole row is the target (`--tap` high), and a press on it
 * keeps focus where it is, so a blur message cannot move the row from under the pointer (DEF-019).
 * No blur validation: a tick box has no meaningful blur error, so it is validated on submit.
 */
export function AuthCheckboxField<TValues extends FieldValues>({
  control,
  name,
  id,
  label,
  description,
  announceError,
  busy,
  required = true,
}: AuthCheckboxFieldProps<TValues>) {
  const descriptionId = useId();
  const errorId = useId();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1">
          <div className="flex items-center">
            <Checkbox
              ref={field.ref}
              id={id}
              name={field.name}
              checked={field.value === true}
              onCheckedChange={(checked) => {
                if (!busy) field.onChange(checked === true);
              }}
              onMouseDown={keepFocusOnPress}
              aria-required={required ? true : undefined}
              aria-invalid={fieldState.invalid}
              aria-describedby={describedByOf({
                hintId: descriptionId,
                errorId: fieldState.invalid ? errorId : undefined,
              })}
              aria-disabled={busy ? true : undefined}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            />
            <FieldLabel
              htmlFor={id}
              onMouseDown={keepFocusOnPress}
              className="min-h-(--tap) flex-1 items-center pl-3 leading-snug font-normal"
            >
              {label}
            </FieldLabel>
          </div>
          <FieldDescription id={descriptionId} className="pl-8">
            {description}
          </FieldDescription>
          {fieldState.invalid ? (
            <FieldError
              id={errorId}
              role={announceError ? "alert" : undefined}
              className="flex items-start gap-1 pl-8"
            >
              <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
              <span>{fieldState.error?.message}</span>
            </FieldError>
          ) : null}
        </Field>
      )}
    />
  );
}
