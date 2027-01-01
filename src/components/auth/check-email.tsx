"use client";

import { ResendLink } from "./resend-link";
import { SentenceWithEmail } from "./sentence-with-email";
import { StateHeading } from "./state-heading";
import { TestMailboxNote } from "./test-mailbox-note";
import { useDocumentTitle } from "./use-document-title";
import type { CheckEmailLabels } from "./verification-labels";

interface CheckEmailProps {
  /** From the form's state only: never a URL, a cookie or storage (NFR-04). */
  readonly email: string;
  readonly labels: CheckEmailLabels;
  /** True while the outbox transport is active (decided on the server). */
  readonly showMailboxNote: boolean;
}

/**
 * SCR-03 "Check your email" (AUTH-03, NUT-117 AC-8, ux-spec 4.8.2), shown in place. Every sentence is
 * the same for a new address and an address that already has an account. "Wrong email? Change it" is
 * not rendered until STORY-02.03b ships.
 */
export function CheckEmail({ email, labels, showMailboxNote }: CheckEmailProps) {
  useDocumentTitle(labels.documentTitle);

  return (
    <div data-slot="check-email" className="flex flex-col gap-4">
      <StateHeading>{labels.title}</StateHeading>
      <p>
        <SentenceWithEmail template={labels.sent} email={email} />
      </p>
      <p>{labels.next}</p>
      {showMailboxNote ? <TestMailboxNote labels={labels.mailbox} /> : null}
      <ResendLink email={email} labels={labels.resend} coolingOnArrival />
    </div>
  );
}
