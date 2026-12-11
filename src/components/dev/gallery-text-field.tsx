"use client";

import { useId } from "react";
import { Controller, type Control } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { GalleryFormValues } from "./gallery-form-schema";

interface GalleryTextFieldProps {
  readonly control: Control<GalleryFormValues>;
  readonly name: keyof GalleryFormValues;
  readonly label: string;
  readonly hint: string;
  readonly type?: "text" | "email";
  readonly autoComplete: string;
}

/** Label, input, hint and inline error, linked with aria-describedby (UX section 8, Forms). */
export function GalleryTextField({
  control,
  name,
  label,
  hint,
  type = "text",
  autoComplete,
}: GalleryTextFieldProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
          <Input
            {...field}
            id={inputId}
            type={type}
            autoComplete={autoComplete}
            aria-invalid={fieldState.invalid}
            aria-describedby={fieldState.invalid ? `${hintId} ${errorId}` : hintId}
          />
          <FieldDescription id={hintId}>{hint}</FieldDescription>
          {fieldState.invalid ? (
            <FieldError id={errorId}>{fieldState.error?.message}</FieldError>
          ) : null}
        </Field>
      )}
    />
  );
}
