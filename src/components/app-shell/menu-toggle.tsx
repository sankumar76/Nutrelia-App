"use client";

import { PanelLeftIcon } from "lucide-react";
import { LabelTooltip } from "@/components/common/label-tooltip";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";

/**
 * The menu button in the header from 768 px (UX section 4.3): the only control that collapses or
 * expands the side menu. After hydration its name and `aria-expanded` follow the state at the
 * current width. Before that the server does not know the width, so the button is named "Menu" and
 * says nothing about its state rather than saying something wrong (QLT-04). The tooltip repeats
 * the name in both states, because the button has no visible text (QLT-05).
 */
export function MenuToggle({
  menuLabel,
  collapseLabel,
  expandLabel,
}: {
  readonly menuLabel: string;
  readonly collapseLabel: string;
  readonly expandLabel: string;
}) {
  const { expanded, hydrated, toggleSidebar, menuId } = useSidebar();
  const label = !hydrated ? menuLabel : expanded ? collapseLabel : expandLabel;

  return (
    <LabelTooltip label={label} side="bottom" sideOffset={8}>
      <Button
        variant="ghost"
        className="hidden w-(--tap) px-0 md:inline-flex"
        aria-label={label}
        aria-expanded={hydrated ? expanded : undefined}
        aria-controls={menuId}
        onClick={toggleSidebar}
      >
        <PanelLeftIcon aria-hidden="true" />
      </Button>
    </LabelTooltip>
  );
}
