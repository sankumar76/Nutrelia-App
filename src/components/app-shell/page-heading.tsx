import type { ReactNode } from "react";

/**
 * The page's single H1. `tabIndex={-1}` lets `RouteFocus` move focus here after a route change
 * (NUT-15 AC-7) without adding a Tab stop.
 */
export function PageHeading({ children }: { readonly children: ReactNode }) {
  return <h1 tabIndex={-1}>{children}</h1>;
}
