import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import { zodFieldErrors } from "@/lib/contracts/field-errors";
import type { z } from "@/lib/zod-config";

// A react-hook-form resolver for a Zod schema, in place of `zodResolver` from
// `@hookform/resolvers/zod` on the production forms. That package supports Zod 3 and Zod 4 in one
// file, so a bundler cannot drop either: it added about 85 KiB (gzipped) to /register and broke the
// 200 KiB route budget (NFR-01; architecture section 7). This one does what the forms need: parse,
// and report the first message of each field.
//
// The schema is loaded lazily (architecture section 7, "Form routes", v1.0.8): this module imports
// Zod only as a type, and the form hands it a loader (`() => import(...)`), so Zod is a deferred
// chunk that the first blur or submit (or the form's preload on mount) fetches.

/** Loads the schema of a form; normally a dynamic `import()` of its contract module. */
export type SchemaLoader<T extends FieldValues> = () => Promise<z.ZodType<T>>;

/** A resolver plus `preload`, which starts the schema download without validating anything. */
export type LazyResolver<T extends FieldValues> = Resolver<T> & { readonly preload: () => void };

/**
 * `resolver: zodFormResolver(() => import("@/lib/contracts/x").then((m) => m.xSchema))`. On success
 * the form gets the parsed (stripped, typed) values; on failure each invalid field gets its first
 * message. The contract's messages are keys (NFR-10: the texts live in `en.json`), so `translate`
 * turns a key into the text to show.
 *
 * One import is in flight at a time and a successful one is kept. If the load fails (offline,
 * deploy skew) the values pass through with no errors, so the Server Action, which parses with the
 * same schema, stays the authority; the failure is not kept, so the next validation tries again.
 */
export function zodFormResolver<T extends FieldValues>(
  load: SchemaLoader<T>,
  translate: (message: string) => string = (message) => message,
): LazyResolver<T> {
  let pending: Promise<z.ZodType<T>> | undefined;

  function schema(): Promise<z.ZodType<T>> {
    pending ??= Promise.resolve()
      .then(load)
      .catch((error: unknown) => {
        pending = undefined;
        throw error;
      });
    return pending;
  }

  const resolver: Resolver<T> = async (values) => {
    let loaded: z.ZodType<T>;
    try {
      loaded = await schema();
    } catch {
      return { values, errors: {} };
    }

    const result = loaded.safeParse(values);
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

  return Object.assign(resolver, {
    preload: () => {
      // A failed preload is silent: validation retries the load and falls through on failure.
      void schema().catch(() => undefined);
    },
  });
}
