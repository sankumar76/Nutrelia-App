"use client";

import { useEffect, useSyncExternalStore, type ReactElement } from "react";
import { TABLET_QUERY } from "@/lib/breakpoints";
import { createLazyModule } from "@/lib/lazy-module";

/**
 * Radix Tooltip is about 29 KiB of gzipped JavaScript, and a phone can never show a hover or focus
 * label (the side menu and the menu button are not in the page below 768 px). So it is fetched
 * after hydration, from 768 px up, and never at first load (NUT-15 PRF-02, architecture section 7).
 * Until it arrives, and on a phone, the child renders as it is; the name stays available to
 * assistive technology through the child's own text or `aria-label`.
 */
const tooltipModule = createLazyModule(() => import("./label-tooltip-impl"));

export interface LabelTooltipProps {
  readonly label: string;
  readonly side: "top" | "right" | "bottom" | "left";
  readonly sideOffset?: number;
  /** True while the label is already visible on screen: the tooltip then never opens (UX 4.3). */
  readonly suppressed?: boolean;
  /** One element that can take focus; it becomes the tooltip trigger. */
  readonly children: ReactElement;
}

export function LabelTooltip({ children, ...props }: LabelTooltipProps) {
  const loaded = useSyncExternalStore(tooltipModule.subscribe, tooltipModule.get, () => null);

  useEffect(() => {
    const query = window.matchMedia(TABLET_QUERY);
    const requestWhenWide = (): void => {
      if (query.matches) tooltipModule.request();
    };
    requestWhenWide();
    query.addEventListener("change", requestWhenWide);
    return () => {
      query.removeEventListener("change", requestWhenWide);
    };
  }, []);

  if (loaded === null) return children;
  return <loaded.LabelTooltipImpl {...props}>{children}</loaded.LabelTooltipImpl>;
}
