import { CircleAlertIcon } from "lucide-react";
import type { Ref } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Summary } from "./auth-outcome";

/** One line of the summary: the field's label and the message shown on that field. */
export interface SummaryItem {
  readonly field: string;
  readonly label: string;
  readonly message: string;
}

/** The texts the summary can show; a form supplies the form-level ones it can produce. */
export interface AuthSummaryLabels {
  readonly summaryTitle: string;
  readonly internal: string;
  /** Register: the generic "could not create your account" (AC-6). */
  readonly conflict?: string;
  /** Log in: the one wrong-credentials text (AC-3). */
  readonly invalidCredentials?: string;
  /** Register: the 18+ block message (AC-2). */
  readonly underAge?: string;
  /** Both forms: the throttle refused the attempt (NUT-97); the text differs per form. */
  readonly rateLimited?: string;
}

interface AuthErrorSummaryProps {
  readonly summary: Summary;
  readonly items: readonly SummaryItem[];
  readonly labels: AuthSummaryLabels;
  /** Lets the register date field point at the 18+ block message with `aria-describedby` (AC-8). */
  readonly id?: string | undefined;
  /** Focused after a register conflict (UX 4.4), so the message is read out. */
  readonly ref: Ref<HTMLDivElement>;
}

/** The one form-level message for a summary that is not a list of fields. */
function formLevelText(summary: Exclude<Summary, "fields">, labels: AuthSummaryLabels): string {
  const texts = {
    conflict: labels.conflict,
    underage: labels.underAge,
    credentials: labels.invalidCredentials,
    rateLimited: labels.rateLimited,
    internal: labels.internal,
  } as const;
  return texts[summary] ?? labels.internal;
}

/**
 * The form's error summary (`role="alert"`, register AC-10, log-in AC-9): a list of the field
 * messages, or one form-level message for a conflict, the 18+ block, wrong credentials and a server
 * failure.
 */
export function AuthErrorSummary({ summary, items, labels, id, ref }: AuthErrorSummaryProps) {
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
        <AlertDescription>{formLevelText(summary, labels)}</AlertDescription>
      )}
    </Alert>
  );
}
