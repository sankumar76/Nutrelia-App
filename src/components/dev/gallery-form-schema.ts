import "@/lib/zod-config";
import { z } from "zod";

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

/** Validation schema of the gallery form; messages come from the page as props (PRF-07). */
export function createGallerySchema(labels: GalleryFormLabels) {
  return z.object({
    name: z.string().min(MIN_NAME_LENGTH, { error: labels.nameTooShort }),
    email: z.email({ error: labels.emailInvalid }),
  });
}

export type GalleryFormValues = z.infer<ReturnType<typeof createGallerySchema>>;
