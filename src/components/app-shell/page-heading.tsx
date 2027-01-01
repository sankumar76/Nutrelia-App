import type { ReactNode, Ref } from "react";

/**
 * The page's single H1. `tabIndex={-1}` lets `RouteFocus` move focus here after a route change
 * (NUT-15 AC-7) without adding a Tab stop. `ref` is for a screen that moves focus here itself.
 */
export function PageHeading({
  children,
  ref,
}: {
  readonly children: ReactNode;
  readonly ref?: Ref<HTMLHeadingElement>;
}) {
  return (
    <h1 ref={ref} tabIndex={-1}>
      {children}
    </h1>
  );
}
