import type { RegisterFormValues } from "@/lib/contracts/auth";

/**
 * What the register form held when the person left to read the privacy notice, so that Back returns
 * to the form as it was (NUT-119 AC-3, UX 4.9.2: the form never clears a tick on its own). Next.js
 * remounts the page on Back, so the form cannot keep it itself.
 *
 * Kept in the memory of this tab only: never in web storage or a cookie, gone on reload, and never
 * the password. It is read once by the next register form and dropped by the log-in form.
 */
let draft: RegisterFormValues | undefined;

/** Keeps the typed values, with the password blanked. */
export function keepRegisterDraft(values: RegisterFormValues): void {
  draft = { ...values, password: "" };
}

/** The kept values, or `undefined`. Reading does not drop them: see `dropRegisterDraft`. */
export function readRegisterDraft(): RegisterFormValues | undefined {
  return draft;
}

export function dropRegisterDraft(): void {
  draft = undefined;
}
