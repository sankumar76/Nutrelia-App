import type { LoginErrorKey } from "@/lib/contracts/login";

/**
 * Every string the log-in form shows, as one plain object (NFR-10). The page builds it from
 * `en.json` on the server and passes it down, because there is no client i18n provider and sending
 * all of `en.json` to the browser is not allowed (PRF-07).
 */
export interface LoginFormLabels {
  readonly identifier: { readonly label: string };
  readonly password: { readonly label: string; readonly show: string };
  /** "All fields are required." (UX 4.5 R-1), shown once above the first field. */
  readonly allRequired: string;
  readonly submit: string;
  readonly submitting: string;
  readonly summaryTitle: string;
  /** Texts of the contract's message keys, for the browser-side validation. */
  readonly errors: Readonly<Record<LoginErrorKey, string>>;
  readonly invalidCredentials: string;
  /** The locked state (AUTH-06): shown in the alert, with no countdown. */
  readonly rateLimited: string;
  readonly internal: string;
}
