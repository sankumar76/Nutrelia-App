"use client";

import { useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { LabelTooltipProps } from "./label-tooltip";

/**
 * The Radix half of `LabelTooltip`; only `label-tooltip.tsx` imports it, and only on demand. It
 * carries its own provider so no layout has to wrap the page in one (a provider added later would
 * remount everything below it).
 *
 * The open state is controlled so that `suppressed` can keep the tooltip shut without switching
 * between controlled and uncontrolled. A tooltip that never opens leaves no `aria-describedby` on
 * its trigger, so a screen reader does not say the visible name twice (NUT-15 QLT-05).
 */
export function LabelTooltipImpl({
  label,
  side,
  sideOffset,
  suppressed = false,
  children,
}: LabelTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <TooltipProvider>
      <Tooltip
        open={open && !suppressed}
        onOpenChange={(next) => {
          setOpen(next && !suppressed);
        }}
      >
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side={side} sideOffset={sideOffset}>
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
