"use client";

import "@/lib/zod-config";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useMemo } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";

export interface GalleryFormLabels {
  readonly nameLabel: string;
  readonly nameHint: string;
  readonly nameInitial: string;
  readonly nameTooShort: string;
  readonly emailLabel: string;
  readonly emailHint: string;
  readonly emailInitial: string;
  readonly emailInvalid: string;
  readonly submit: string;
  readonly saved: string;
}

const MIN_NAME_LENGTH = 3;

function createSchema(labels: GalleryFormLabels) {
  return z.object({
    name: z.string().min(MIN_NAME_LENGTH, { error: labels.nameTooShort }),
    email: z.email({ error: labels.emailInvalid }),
  });
}

type GalleryFormValues = z.infer<ReturnType<typeof createSchema>>;

interface TextFieldProps {
  readonly control: Control<GalleryFormValues>;
  readonly name: keyof GalleryFormValues;
  readonly label: string;
  readonly hint: string;
  readonly type?: "text" | "email";
  readonly autoComplete: string;
}

/** Label, input, hint and inline error, linked with aria-describedby (UX section 8, Forms). */
function TextField({ control, name, label, hint, type = "text", autoComplete }: TextFieldProps) {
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

/**
 * Form example for the component gallery: react-hook-form with a Zod resolver and the shadcn
 * Field components. The first field starts invalid so the error state is visible on arrival.
 * Strings arrive as props from the server page (no client i18n provider, PRF-07).
 */
export function GalleryForm({ labels }: { readonly labels: GalleryFormLabels }) {
  const schema = useMemo(() => createSchema(labels), [labels]);
  const form = useForm<GalleryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: labels.nameInitial, email: labels.emailInitial },
    mode: "onChange",
  });
  const { trigger } = form;

  // Validate once on arrival so the invalid field shows its error without a submit.
  useEffect(() => {
    void trigger();
  }, [trigger]);

  function onValid() {
    toast(labels.saved);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(onValid)(event);
      }}
      className="flex flex-col gap-4"
    >
      <TextField
        control={form.control}
        name="name"
        label={labels.nameLabel}
        hint={labels.nameHint}
        autoComplete="nickname"
      />
      <TextField
        control={form.control}
        name="email"
        label={labels.emailLabel}
        hint={labels.emailHint}
        type="email"
        autoComplete="email"
      />
      <div>
        <Button type="submit">{labels.submit}</Button>
      </div>
    </form>
  );
}
