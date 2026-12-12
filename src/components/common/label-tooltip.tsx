"use client";

import {
  cloneElement,
  useCallback,
  useEffect,
  useSyncExternalStore,
  type ReactElement,
  type Ref,
  useRef,
} from "react";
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

/** The one prop of the trigger that this component takes over. */
interface TriggerProps {
  readonly ref?: Ref<HTMLElement>;
}

export interface LabelTooltipProps {
  readonly label: string;
  readonly side: "top" | "right" | "bottom" | "left";
  readonly sideOffset?: number;
  /** True while the label is already visible on screen: the tooltip then never opens (UX 4.3). */
  readonly suppressed?: boolean;
  /** One element that can take focus; it becomes the tooltip trigger. */
  readonly children: ReactElement<TriggerProps>;
}

/**
 * When the tooltip code arrives, React puts the child under new parents and so replaces its DOM
 * node. A keyboard user who is already on the link or button would lose focus to the page body
 * (QLT-10, WCAG 2.4.3). The returned ref callback sees the old node go (it is still in the page and
 * still focused at that moment) and focuses the new one. The child must not carry a ref of its
 * own: this one replaces it.
 */
function useKeepFocusAcrossReplacement() {
  const current = useRef<HTMLElement | null>(null);
  const hadFocus = useRef(false);

  return useCallback((node: HTMLElement | null) => {
    if (node === null) {
      hadFocus.current = current.current !== null && document.activeElement === current.current;
    } else if (hadFocus.current) {
      hadFocus.current = false;
      node.focus({ preventScroll: true });
    }
    current.current = node;
  }, []);
}

export function LabelTooltip({ children, ...props }: LabelTooltipProps) {
  const loaded = useSyncExternalStore(tooltipModule.subscribe, tooltipModule.get, () => null);
  const keepFocus = useKeepFocusAcrossReplacement();
  const trigger = cloneElement(children, { ref: keepFocus });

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

  if (loaded === null) return trigger;
  return <loaded.LabelTooltipImpl {...props}>{trigger}</loaded.LabelTooltipImpl>;
}
