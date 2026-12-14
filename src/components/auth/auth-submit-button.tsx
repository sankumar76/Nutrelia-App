import { LoaderCircleIcon } from "lucide-react";
import type { MouseEvent, Ref } from "react";
import { Button } from "@/components/ui/button";

/** Stops a mouse or touch press from moving focus (and so from blurring the field being edited). */
function keepFocusOnPress(event: MouseEvent<HTMLButtonElement>): void {
  event.preventDefault();
}

interface RegisterSubmitButtonProps {
  readonly busy: boolean;
  readonly label: string;
  readonly busyLabel: string;
  /** Focused after a server failure, once the button is enabled again (QLT-02). */
  readonly ref: Ref<HTMLButtonElement>;
}

/** "Create account", with a spinner and "Creating account..." while the request runs (AC-10). */
export function RegisterSubmitButton({ busy, label, busyLabel, ref }: RegisterSubmitButtonProps) {
  return (
    <Button
      ref={ref}
      type="submit"
      disabled={busy}
      aria-busy={busy}
      // DEF-019: pressing the button used to blur the last field first. Its message then appeared,
      // the button moved, and the release landed beside it: the first click was lost. Cancelling
      // the press keeps focus where it is, so nothing moves; the click still submits, and a failed
      // submit moves focus to the first invalid field (AC-2). Keyboard use is unchanged.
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
