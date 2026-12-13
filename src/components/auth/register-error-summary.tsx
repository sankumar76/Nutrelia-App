import { CircleAlertIcon } from "lucide-react";
import type { Ref } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { RegisterField } from "@/lib/contracts/auth-fields";
import type { Summary } from "./register-outcome";
import type { RegisterFormLabels } from "./register-labels";

/** One line of the summary: the field's label and the message shown on that field. */
export interface SummaryItem {
  readonly field: RegisterField;
  readonly label: string;
  readonly message: string;
}

interface RegisterErrorSummaryProps {
  readonly summary: Summary;
  readonly items: readonly SummaryItem[];
  readonly labels: RegisterFormLabels;
  /** Lets the date field point at the block message with `aria-describedby` (AC-8). */
  readonly id: string;
  /** Focused after an AC-6 conflict (UX 4.4), so the message is read out. */
  readonly ref: Ref<HTMLDivElement>;
}

/** The one sentence of a form-level summary: the conflict, the 18+ block, or a server failure. */
function formMessage(summary: Exclude<Summary, "fields">, labels: RegisterFormLabels): string {
  if (summary === "conflict") return labels.conflict;
  return summary === "underage" ? labels.underAge : labels.internal;
}

/**
 * The form's error summary (`role="alert"`, AC-10): a list of the field messages, or one form-level
 * message for the generic conflict (AC-6) and for a server failure.
 */
export function RegisterErrorSummary({
  summary,
  items,
  labels,
  id,
  ref,
}: RegisterErrorSummaryProps) {
  return (
    <Alert id={id} variant="destructive" ref={ref} tabIndex={-1}>
      <CircleAlertIcon aria-hidden="true" />
      {summary === "fields" ? (
        <>
          <AlertTitle>{labels.summaryTitle}</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {items.map(({ field, label, message }) => (
                <li key={field}>
                  {label}: {message}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </>
      ) : (
        <AlertDescription>{formMessage(summary, labels)}</AlertDescription>
      )}
    </Alert>
  );
}
