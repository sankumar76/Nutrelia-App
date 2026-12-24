"use client";

import { useEffect, useRef, useState } from "react";
import { resendVerificationAction } from "@/actions/auth";
import { RETRY_AFTER_SECONDS } from "@/config/rate-limits";
import { settle } from "./auth-outcome";
import { secondsLeft, sendOutcome, type SendOutcome } from "./resend-state";

const COOLDOWN_MS = RETRY_AFTER_SECONDS.VERIFY_RESEND * 1000;
/** How often the countdown is read; below a second, so the shown number never lags a whole tick. */
const TICK_MS = 250;

/** What the polite status region says: nothing, that a link is on its way, or that one may ask again. */
export type ResendNotice = "none" | "sent" | "ready";

interface Cooldown {
  /** 0 when not cooling down. */
  readonly seconds: number;
  readonly start: () => void;
}

/** The 60-second cooldown, ticking while it runs; `onEnd` is called once when it is over. */
function useCooldown(startOnArrival: boolean, onEnd: () => void): Cooldown {
  const [endsAt, setEndsAt] = useState(() => (startOnArrival ? Date.now() + COOLDOWN_MS : null));
  const [seconds, setSeconds] = useState(() =>
    startOnArrival ? RETRY_AFTER_SECONDS.VERIFY_RESEND : 0,
  );
  const ended = useRef(onEnd);
  useEffect(() => {
    ended.current = onEnd;
  }, [onEnd]);
  useEffect(() => {
    if (endsAt === null) return undefined;
    const timer = setInterval(() => {
      const left = secondsLeft(endsAt, Date.now());
      setSeconds(left);
      if (left > 0) return;
      setEndsAt(null);
      ended.current();
    }, TICK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [endsAt]);
  return {
    seconds,
    start: () => {
      setSeconds(RETRY_AFTER_SECONDS.VERIFY_RESEND);
      setEndsAt(Date.now() + COOLDOWN_MS);
    },
  };
}

export interface Resend {
  readonly sending: boolean;
  readonly seconds: number;
  readonly notice: ResendNotice;
  /** The last refusal, shown as an alert until the next press. */
  readonly error: Exclude<SendOutcome, "sent"> | null;
  /** Sends a new link; does nothing while sending or cooling down. */
  readonly press: () => void;
}

/**
 * State of "Send the link again". A cooldown starts after a send (and on arrival on Check your
 * email, where the first mail has just gone); a refusal or a failure starts none, because nothing was
 * sent. The server stays the authority: it throttles whatever this shows.
 */
export function useResend(email: string, startOnArrival: boolean): Resend {
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<ResendNotice>("none");
  const [error, setError] = useState<Resend["error"]>(null);
  // A ref as well as state: two presses before the next render must still send once.
  const busy = useRef(false);
  const cooldown = useCooldown(startOnArrival, () => {
    setNotice("ready");
  });

  const send = async (): Promise<void> => {
    const outcome = sendOutcome(await settle(resendVerificationAction({ email })));
    busy.current = false;
    setSending(false);
    if (outcome !== "sent") {
      setError(outcome);
      return;
    }
    setNotice("sent");
    cooldown.start();
  };

  return {
    sending,
    seconds: cooldown.seconds,
    notice,
    error,
    press: () => {
      if (busy.current || cooldown.seconds > 0) return;
      busy.current = true;
      setSending(true);
      setError(null);
      setNotice("none");
      void send();
    },
  };
}
