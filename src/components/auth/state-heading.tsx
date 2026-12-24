"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PageHeading } from "@/components/app-shell/page-heading";

/**
 * The H1 of a screen that replaced another in place: it takes focus on arrival (ux-spec 4.8.2), so a
 * screen reader reads it. A screen reached by a page load uses `focusOnArrival={false}`.
 */
export function StateHeading({
  children,
  focusOnArrival = true,
}: {
  readonly children: ReactNode;
  readonly focusOnArrival?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnArrival) ref.current?.focus();
  }, [focusOnArrival]);
  return <PageHeading ref={ref}>{children}</PageHeading>;
}
