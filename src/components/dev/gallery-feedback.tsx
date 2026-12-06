"use client";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface GalleryFeedbackLabels {
  readonly toastButton: string;
  readonly toastMessage: string;
  readonly toastAction: string;
  readonly tooltipButton: string;
  readonly tooltipBody: string;
}

/**
 * A button that fires a Sonner toast with an action and a close button (so the toast, the action
 * and the close button can each be focused), and a tooltip trigger (AC-9).
 */
export function GalleryFeedback({ labels }: { readonly labels: GalleryFeedbackLabels }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button
        variant="outline"
        onClick={() => {
          toast(labels.toastMessage, {
            action: { label: labels.toastAction, onClick: () => {} },
            closeButton: true,
          });
        }}
      >
        {labels.toastButton}
      </Button>
      {/* Scoped here, not in the root layout: Radix Tooltip adds about 30 KB gzipped to every route. */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost">{labels.tooltipButton}</Button>
          </TooltipTrigger>
          <TooltipContent>{labels.tooltipBody}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
