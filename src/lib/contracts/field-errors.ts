import type { z } from "@/lib/zod-config";
import type { FieldErrors } from "@/lib/errors";

/**
 * Groups the issues of a failed parse by the field they belong to, in the order the schema raised
 * them, without repeats. An issue with no field (the input was not an object at all) is dropped:
 * the caller's summary message covers it.
 */
export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const grouped = new Map<string, string[]>();
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string") continue;
    const messages = grouped.get(field) ?? [];
    if (!messages.includes(issue.message)) messages.push(issue.message);
    grouped.set(field, messages);
  }
  return Object.fromEntries(grouped);
}
