"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Moves focus to the page's H1 after a client-side route change, so keyboard and screen-reader
 * users start at the new page (NUT-15 AC-7, UX section 8). It does nothing on the first load, when
 * only the query or the hash changes, or when the path stays the same.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.querySelector<HTMLElement>("h1")?.focus();
  }, [pathname]);

  return null;
}
