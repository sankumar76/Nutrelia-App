"use client";

import { useEffect, useState } from "react";
import { verifyEmailAction } from "@/actions/auth";
import { settle, type Settled } from "./auth-outcome";
import { useFragmentToken } from "./use-fragment-token";

/** Nothing is shown this long while the token is posted (the global loading rule, AC-3). */
const CHECKING_DELAY_MS = 300;

/** The states of `/verify-email` (ux-spec 4.8.2). `reading` shows nothing. */
export type VerifyView =
  | { readonly kind: "reading" }
  | { readonly kind: "checking" }
  | { readonly kind: "confirmed" }
  | { readonly kind: "expired" }
  | { readonly kind: "failed"; readonly token: string }
  /** `focus` is true when the state replaced another one in place. */
  | { readonly kind: "sendNew"; readonly focus: boolean }
  | { readonly kind: "sent"; readonly email: string };

/** The state a settled verification leads to. A refused link is one answer whatever the cause. */
export function viewAfterVerify(settled: Settled, token: string): VerifyView {
  if ("result" in settled) {
    if (settled.result.ok) return { kind: "confirmed" };
    if (settled.result.error.code === "VALIDATION") return { kind: "expired" };
  }
  // A network or server fault: the link was not checked, so it can be tried again.
  return { kind: "failed", token };
}

/**
 * Posts a token and reports the states on the way: "Checking" stays hidden for the first 300 ms, and
 * a newer token wins over an answer still in flight. `cancel` drops a pending "Checking".
 */
export function createLinkVerifier(
  post: (token: string) => Promise<Settled>,
  show: (view: VerifyView) => void,
) {
  let attempt = 0;
  let delay: ReturnType<typeof setTimeout> | undefined;
  const cancel = (): void => {
    clearTimeout(delay);
  };
  const verify = async (token: string): Promise<void> => {
    const own = ++attempt;
    cancel();
    show({ kind: "reading" });
    delay = setTimeout(() => {
      show({ kind: "checking" });
    }, CHECKING_DELAY_MS);
    const settled = await post(token);
    if (own !== attempt) return;
    cancel();
    show(viewAfterVerify(settled, token));
  };
  return { verify, cancel };
}

/** The state of the landing page: reads the fragment once and verifies the token it held. */
export function useVerifyLink() {
  const [view, setView] = useState<VerifyView>({ kind: "reading" });
  const [verifier] = useState(() =>
    createLinkVerifier((token) => settle(verifyEmailAction({ token })), setView),
  );
  useEffect(() => verifier.cancel, [verifier]);

  useFragmentToken((token) => {
    if (token === undefined) setView({ kind: "sendNew", focus: false });
    else void verifier.verify(token);
  });

  return { view, setView, retry: verifier.verify };
}
