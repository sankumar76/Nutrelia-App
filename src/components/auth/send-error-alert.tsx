import { CircleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { sendErrorText, type SendError } from "./resend-state";

/** The alert above a send control after a refusal or a failure; nothing when there was none. */
export function SendErrorAlert({
  error,
  labels,
}: {
  readonly error: SendError | null;
  readonly labels: { readonly rateLimited: string; readonly internal: string };
}) {
  if (error === null) return null;
  return (
    <Alert variant="destructive">
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription>{sendErrorText(error, labels)}</AlertDescription>
    </Alert>
  );
}
