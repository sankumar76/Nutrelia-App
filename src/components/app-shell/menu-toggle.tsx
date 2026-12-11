"use client";

import { PanelLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * The menu button in the header from 768 px (UX section 4.3): the only control that collapses or
 * expands the side menu. Its name and `aria-expanded` follow the state at the current width, and a
 * tooltip repeats the name.
 */
export function MenuToggle({
  collapseLabel,
  expandLabel,
}: {
  readonly collapseLabel: string;
  readonly expandLabel: string;
}) {
  const { expanded, toggleSidebar, menuId } = useSidebar();
  const label = expanded ? collapseLabel : expandLabel;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          className="hidden w-(--tap) px-0 md:inline-flex"
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={menuId}
          onClick={toggleSidebar}
        >
          <PanelLeftIcon aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
