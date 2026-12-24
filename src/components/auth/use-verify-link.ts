"use client";

import { useEffect, useRef, useState } from "react";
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
 * The state of the landing page: reads the fragment once, posts the token, and keeps "Checking"
 * hidden for the first 300 ms. A newer link wins over an answer still in flight.
 */
export function useVerifyLink() {
  const [view, setView] = useState<VerifyView>({ kind: "reading" });
  const attempt = useRef(0);
  const delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(delay.current);
    },
    [],
  );

  const verify = async (token: string): Promise<void> => {
    const own = ++attempt.current;
    clearTimeout(delay.current);
    setView({ kind: "reading" });
    delay.current = setTimeout(() => {
      setView({ kind: "checking" });
    }, CHECKING_DELAY_MS);
    const settled = await settle(verifyEmailAction({ token }));
    if (own !== attempt.current) return;
    clearTimeout(delay.current);
    setView(viewAfterVerify(settled, token));
  };

  useFragmentToken((token) => {
    if (token === undefined) setView({ kind: "sendNew", focus: false });
    else void verify(token);
  });

  return { view, setView, retry: verify };
}
