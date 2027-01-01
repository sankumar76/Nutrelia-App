"use client";

import { useState, type ReactNode } from "react";
import { LazyCheckEmail, usePreloadCheckEmail } from "./lazy-check-email";
import { RegisterForm } from "./register-form";
import type { RegisterFormLabels } from "./register-labels";
import type { CheckEmailLabels } from "./verification-labels";

interface RegisterScreenProps {
  /** The form's page heading and the "Log in" line, rendered by the server page. */
  readonly heading: ReactNode;
  readonly footer: ReactNode;
  readonly labels: RegisterFormLabels;
  readonly checkEmail: CheckEmailLabels;
  readonly showMailboxNote: boolean;
}

/**
 * `/register`: the form, then SCR-03 in its place after a successful submit (NUT-117 OQ-2). The
 * address lives in this state only; the form, with the password, is unmounted.
 */
export function RegisterScreen({
  heading,
  footer,
  labels,
  checkEmail,
  showMailboxNote,
}: RegisterScreenProps) {
  const [email, setEmail] = useState<string | null>(null);
  usePreloadCheckEmail();

  if (email !== null) {
    return <LazyCheckEmail email={email} labels={checkEmail} showMailboxNote={showMailboxNote} />;
  }
  return (
    <>
      {heading}
      <RegisterForm labels={labels} onRegistered={setEmail} />
      {footer}
    </>
  );
}
