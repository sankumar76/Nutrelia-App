"use client";

import { ResendView, type ResendMessages } from "./resend-view";
import { useResend } from "./use-resend";
import type { ResendLabels } from "./verification-labels";

interface ResendLinkProps {
  /** Where to send; the action ignores it for a signed-in unverified person. */
  readonly email: string;
  readonly labels: ResendLabels;
  /** True on Check your email, where the first link has just been sent. */
  readonly coolingOnArrival?: boolean;
  /** `status` on the Diary banner, which has one polite region and no alert (AC-10). */
  readonly messages?: ResendMessages;
}

/** "Send the link again" (ux-spec 4.8.2, 4.9.1), shared by Check your email and the Diary banner. */
export function ResendLink({
  email,
  labels,
  coolingOnArrival = false,
  messages = "alert",
}: ResendLinkProps) {
  const resend = useResend(email, coolingOnArrival);
  return <ResendView {...resend} labels={labels} messages={messages} />;
}
