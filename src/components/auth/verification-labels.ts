// Every string of the email verification screens, as plain objects (NFR-10). The server builds them
// from `en.json` (`load-verification-labels.ts`) and passes them down: there is no client i18n
// provider. `{email}` and `{seconds}` stay in a template where the browser fills them in.

/** The "Send the link again" control (ux-spec 4.8.2 and 4.9.1). */
export interface ResendLabels {
  readonly button: string;
  readonly sending: string;
  /** "You can ask again in {seconds} seconds." */
  readonly cooldownMany: string;
  readonly cooldownOne: string;
  /** Said by the status region after a send; SCR-03 and the banner word it differently. */
  readonly sent: string;
  /** Said when the cooldown ends. */
  readonly ready: string;
  readonly rateLimited: string;
  readonly internal: string;
}

export interface MailboxNoteLabels {
  readonly before: string;
  readonly link: string;
  readonly after: string;
}

/** SCR-03 "Check your email". */
export interface CheckEmailLabels {
  /** The full document title, application name included. */
  readonly documentTitle: string;
  readonly title: string;
  /** "... we have sent a link to {email}. ..." */
  readonly sent: string;
  readonly next: string;
  readonly resend: ResendLabels;
  readonly mailbox: MailboxNoteLabels;
}

/** The "Send a new link" state of `/verify-email`. */
export interface SendNewLinkLabels {
  readonly documentTitle: string;
  readonly title: string;
  readonly intro: string;
  /** "We will send a new link to {email}." */
  readonly toOwn: string;
  readonly allRequired: string;
  readonly email: string;
  readonly emailInvalid: string;
  readonly submit: string;
  readonly submitting: string;
  readonly loginPrompt: string;
  readonly loginLink: string;
  readonly rateLimited: string;
  readonly internal: string;
}

/** A result state of a mailed link: its title, heading, sentence and one action. */
export interface LinkStateLabels {
  readonly documentTitle: string;
  readonly title: string;
  readonly body: string;
  readonly action: string;
}

/** Everything `/verify-email` can show. */
export interface VerifyEmailLabels {
  readonly checking: string;
  readonly confirmed: LinkStateLabels;
  readonly expired: LinkStateLabels;
  /** A fault on our side: the link was not checked. */
  readonly failed: LinkStateLabels;
  readonly sendNew: SendNewLinkLabels;
  readonly checkEmail: CheckEmailLabels;
}

/** The unverified banner on the Diary (ux-spec 4.9.1). */
export interface UnverifiedBannerLabels {
  readonly title: string;
  /** "We sent a link to {email}. ..." */
  readonly body: string;
  readonly resend: ResendLabels;
  readonly mailbox: MailboxNoteLabels;
}
