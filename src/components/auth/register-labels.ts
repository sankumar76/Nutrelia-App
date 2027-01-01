import type { RegisterErrorKey } from "@/lib/contracts/auth";
import type { StrengthLevel } from "@/lib/password-strength";

/**
 * Every string the register form shows, as one plain object (NFR-10). The page builds it from
 * `en.json` on the server and passes it down, because there is no client i18n provider and sending
 * all of `en.json` to the browser is not allowed (PRF-07).
 */
export interface RegisterFormLabels {
  readonly username: { readonly label: string; readonly hint: string };
  readonly email: { readonly label: string };
  readonly dateOfBirth: { readonly label: string; readonly hint: string };
  readonly password: {
    readonly label: string;
    readonly hint: string;
    readonly show: string;
  };
  readonly strength: {
    readonly label: string;
    /** "Strength: {level}" with the level word already inserted for each level. */
    readonly text: Readonly<Record<StrengthLevel, string>>;
  };
  /**
   * The privacy consent (NUT-119, UX 4.9.2). Legal wording from the `Legal` message group, not yet
   * approved: PLACEHOLDER-LEGAL. The description reads "before + link + after".
   */
  readonly consent: {
    readonly label: string;
    readonly descriptionBefore: string;
    readonly link: string;
    readonly descriptionAfter: string;
  };
  /** "All fields are required." (UX 4.5 R-1), shown once above the first field. */
  readonly allRequired: string;
  readonly submit: string;
  readonly submitting: string;
  readonly summaryTitle: string;
  /** Texts of the contract's message keys, for the browser-side validation. */
  readonly errors: Readonly<Record<RegisterErrorKey, string>>;
  /** The 18+ block message (AC-2): shown alone in the summary, verbatim from the server. */
  readonly underAge: string;
  readonly validation: string;
  readonly conflict: string;
  /** The sign-up throttle refused the attempt (NUT-97); nothing was created. */
  readonly rateLimited: string;
  readonly internal: string;
}
