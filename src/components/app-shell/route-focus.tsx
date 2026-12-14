"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { focusHeadingAfterRouteChange } from "@/lib/route-focus";

/**
 * Moves focus to the page's H1 after a client-side route change, so keyboard and screen-reader
 * users start at the new page (NUT-15 AC-7, UX section 8). The rule and its guards (first load,
 * same path) are in `focusHeadingAfterRouteChange`; this component only remembers the last path.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    focusHeadingAfterRouteChange(previous.current, pathname, document);
    previous.current = pathname;
  }, [pathname]);

  return null;
}
