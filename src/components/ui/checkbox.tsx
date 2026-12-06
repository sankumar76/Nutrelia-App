"use client";

import type * as React from "react";
import { cn } from "cn";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { CheckIcon } from "lucide-react";

// Local edits (NUT-14): the Radix Indicator is replaced by a plain icon shown from the root's
// data-state, because Indicator renders style="pointer-events:none", which the nonce-only CSP blocks
// (architecture section 8). Radix's hidden form input still renders an inline style: see the PR.
function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "group/checkbox peer border-input bg-surface-solid aria-invalid:border-destructive aria-invalid:aria-checked:border-primary data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground relative flex size-5 shrink-0 items-center justify-center rounded-[4px] border transition-colors group-has-disabled/field:opacity-50 after:absolute after:-inset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-2",
        className,
      )}
      {...props}
    >
      <CheckIcon
        aria-hidden="true"
        className="pointer-events-none hidden size-3.5 group-data-[state=checked]/checkbox:block"
      />
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
