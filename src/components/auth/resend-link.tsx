"use client";

import { CircleAlertIcon, LoaderCircleIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cooldownText } from "./resend-state";
import { useResend, type Resend } from "./use-resend";
import type { ResendLabels } from "./verification-labels";

interface ResendLinkProps {
  /** Where to send; the action ignores it for a signed-in unverified person. */
  readonly email: string;
  readonly labels: ResendLabels;
  /** True on Check your email, where the first link has just been sent. */
  readonly coolingOnArrival?: boolean;
}

function statusText(notice: Resend["notice"], labels: ResendLabels): string {
  if (notice === "none") return "";
  return notice === "sent" ? labels.sent : labels.ready;
}

/**
 * "Send the link again" (ux-spec 4.8.2, 4.9.1), shared by Check your email and the Diary banner.
 * The button is `aria-disabled`, never `disabled`, so it keeps focus while it sends and cools down.
 * The countdown line is hidden from assistive technology, so nothing is announced at the ticks; the
 * one polite status region is always in the DOM and changes only after a send and at the end.
 */
export function ResendLink({ email, labels, coolingOnArrival = false }: ResendLinkProps) {
  const { sending, seconds, notice, error, press } = useResend(email, coolingOnArrival);
  const blocked = sending || seconds > 0;

  return (
    <div className="flex flex-col gap-2">
      {error === null ? null : (
        <Alert variant="destructive">
          <CircleAlertIcon aria-hidden="true" />
          <AlertDescription>
            {error === "rateLimited" ? labels.rateLimited : labels.internal}
          </AlertDescription>
        </Alert>
      )}
      <Button
        type="button"
        variant="outline"
        aria-disabled={blocked}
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
        {statusText(notice, labels)}
      </p>
    </div>
  );
}
