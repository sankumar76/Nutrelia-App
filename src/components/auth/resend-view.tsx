import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cooldownText, sendErrorText } from "./resend-state";
import { SendErrorAlert } from "./send-error-alert";
import type { Resend, ResendNotice } from "./use-resend";
import type { ResendLabels } from "./verification-labels";

/** Where a refusal or a failure is said: an alert (4.8.2) or the polite status region (4.9.1). */
export type ResendMessages = "alert" | "status";

interface ResendViewProps extends Resend {
  readonly labels: ResendLabels;
  readonly messages: ResendMessages;
}

function statusText(notice: ResendNotice, labels: ResendLabels): string {
  if (notice === "none") return "";
  return notice === "sent" ? labels.sent : labels.ready;
}

/** `aria-disabled`, never `disabled`, so it keeps focus while it sends and cools down. */
function ResendButton({ sending, seconds, press, labels }: Omit<ResendViewProps, "messages">) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-disabled={sending || seconds > 0}
      aria-busy={sending}
      onClick={press}
      className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50 md:w-fit"
    >
      {sending ? (
        <>
          <LoaderCircleIcon
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
          {labels.sending}
        </>
      ) : (
        labels.button
      )}
    </Button>
  );
}

/**
 * What "Send the link again" shows. The countdown line is hidden from assistive technology, so
 * nothing is announced at the ticks; the one polite status region is always in the DOM.
 */
export function ResendView({ messages, ...resend }: ResendViewProps) {
  const { seconds, notice, error, labels } = resend;
  const statusError = messages === "status" && error !== null;

  return (
    <div className="flex flex-col gap-2">
      {messages === "alert" ? <SendErrorAlert error={error} labels={labels} /> : null}
      <ResendButton {...resend} />
      {seconds > 0 ? (
        <p
          aria-hidden="true"
          data-slot="resend-countdown"
          className="text-muted-foreground text-sm"
        >
          {cooldownText(seconds, labels)}
        </p>
      ) : null}
      <p role="status" className="text-sm">
        {statusError ? sendErrorText(error, labels) : statusText(notice, labels)}
      </p>
    </div>
  );
}
