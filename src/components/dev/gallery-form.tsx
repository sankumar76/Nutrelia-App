"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import {
  createGallerySchema,
  type GalleryFormLabels,
  type GalleryFormValues,
} from "./gallery-form-schema";
import { GalleryTextField } from "./gallery-text-field";

function useGalleryForm(labels: GalleryFormLabels) {
  const schema = useMemo(() => createGallerySchema(labels), [labels]);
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

  return form;
}

/**
 * Form example for the component gallery: react-hook-form with a Zod resolver and the shadcn
 * Field components. The first field starts invalid so the error state is visible on arrival.
 * Strings arrive as props from the server page (no client i18n provider, PRF-07).
 */
export function GalleryForm({ labels }: { readonly labels: GalleryFormLabels }) {
  const form = useGalleryForm(labels);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void form.handleSubmit(() => toast(labels.saved))(event);
      }}
      className="flex flex-col gap-4"
    >
      <GalleryTextField
        control={form.control}
        name="name"
        label={labels.nameLabel}
        hint={labels.nameHint}
        autoComplete="nickname"
      />
      <GalleryTextField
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
