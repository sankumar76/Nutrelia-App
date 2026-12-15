import { LoaderCircleIcon } from "lucide-react";
import type { MouseEvent, Ref } from "react";
import { Button } from "@/components/ui/button";
import { keepFocusOnPress } from "./keep-focus-on-press";

interface AuthSubmitButtonProps {
  readonly busy: boolean;
  readonly label: string;
  readonly busyLabel: string;
  /** Focused after a server failure, once the button is enabled again (QLT-02). */
  readonly ref: Ref<HTMLButtonElement>;
  /**
   * The id of the alert that explains the lock (log-in lock, UX 4.7.2). While set the button is
   * `aria-disabled`, not `disabled`: it stays focusable, keeps its label and shows no spinner, and
   * a press or Enter does nothing (the form ignores the submit).
   */
  readonly lockedBy?: string | undefined;
}

/**
 * The submit button of the register and log-in forms: its label, then a spinner and the busy label
 * while the request runs (register AC-10, log-in UX 4.4).
 */
export function AuthSubmitButton({ busy, label, busyLabel, ref, lockedBy }: AuthSubmitButtonProps) {
  const locked = lockedBy !== undefined;
  return (
    <Button
      ref={ref}
      type="submit"
      disabled={busy}
      aria-busy={busy}
      {...(locked
        ? {
            "aria-disabled": true,
            "aria-describedby": lockedBy,
            onClick: (event: MouseEvent<HTMLButtonElement>) => {
              event.preventDefault();
            },
          }
        : {})}
      // DEF-019: pressing the button used to blur the last field first. Its message then appeared,
      // the button moved, and the release landed beside it: the first click was lost. Cancelling
      // the press keeps focus where it is, so nothing moves; the click still submits, and a failed
      // submit moves focus to the first invalid field (AC-2). Keyboard use is unchanged.
      // Looks disabled only while `aria-disabled` is set; the button stays focusable (UX 4.7.2).
      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onMouseDown={keepFocusOnPress}
    >
      {busy ? (
        <>
          <LoaderCircleIcon
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
          {busyLabel}
        </>
      ) : (
        label
      )}
    </Button>
  );
}
