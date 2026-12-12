import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import { zodFieldErrors } from "@/lib/contracts/field-errors";
import type { z } from "@/lib/zod-config";

// A react-hook-form resolver for a Zod schema, in place of `zodResolver` from
// `@hookform/resolvers/zod` on the production forms. That package supports Zod 3 and Zod 4 in one
// file, so a bundler cannot drop either: it added about 85 KiB (gzipped) to /register and broke the
// 200 KiB route budget (NFR-01; architecture section 7). This one does what the forms need: parse,
// and report the first message of each field.

/**
 * `resolver: zodFormResolver(schema)`. On success the form gets the parsed (stripped, typed) values;
 * on failure each invalid field gets its first message. The contract's messages are keys (NFR-10:
 * the texts live in `en.json`), so `translate` turns a key into the text to show.
 */
export function zodFormResolver<T extends FieldValues>(
  schema: z.ZodType<T>,
  translate: (message: string) => string = (message) => message,
): Resolver<T> {
  return (values) => {
    const result = schema.safeParse(values);
    if (result.success) return { values: result.data, errors: {} };

    const errors: Record<string, { type: string; message: string }> = {};
    for (const [field, messages] of Object.entries(zodFieldErrors(result.error))) {
      const [message] = messages;
      if (message !== undefined)
        errors[field] = { type: "validation", message: translate(message) };
    }
    // cast: the keys are the schema's own field names, which are `T`'s keys; react-hook-form's
    // `FieldErrors<T>` is a mapped type that a plain record cannot be proven to match.
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}
