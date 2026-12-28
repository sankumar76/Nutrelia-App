import { InfoIcon } from "lucide-react";
import { useId } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ResendLink } from "./resend-link";
import { SentenceWithEmail } from "./sentence-with-email";
import { TestMailboxNote } from "./test-mailbox-note";
import type { UnverifiedBannerLabels } from "./verification-labels";

interface UnverifiedBannerProps {
  /** The session's own address: it is their own page, so no neutral wording is needed. */
  readonly email: string;
  readonly labels: UnverifiedBannerLabels;
  readonly showMailboxNote: boolean;
}

/**
 * The standing warning for a signed-in person whose email is not confirmed (EAC-1, NUT-117 AC-10,
 * ux-spec 4.9.1). A `section` named by its title and deliberately NOT `role="alert"`: it is a state,
 * and announcing it on every Diary load would be noise. Not dismissible; it is gone on the first load
 * after confirmation. A Server Component: only the resend control runs in the browser.
 */
export function UnverifiedBanner({ email, labels, showMailboxNote }: UnverifiedBannerProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-slot="unverified-banner">
      <Alert role="none" className="[--c:var(--warning)]">
        <InfoIcon aria-hidden="true" />
        <AlertTitle id={titleId}>{labels.title}</AlertTitle>
        <AlertDescription className="text-foreground flex flex-col gap-3 [overflow-wrap:anywhere]">
          <span>
            <SentenceWithEmail template={labels.body} email={email} />
          </span>
          {showMailboxNote ? <TestMailboxNote labels={labels.mailbox} /> : null}
          <ResendLink email={email} labels={labels.resend} messages="status" />
        </AlertDescription>
      </Alert>
    </section>
  );
}
