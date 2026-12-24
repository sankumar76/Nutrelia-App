"use client";

import { lazy, Suspense, useEffect, type ComponentProps } from "react";
import type { CheckEmail } from "./check-email";

// Check your email appears only after a submit, so its code stays out of the first load of the form
// that shows it (NFR-01 route budget). The chunk is fetched once the form is on screen.

const load = () => import("./check-email");
const Screen = lazy(() => load().then((module) => ({ default: module.CheckEmail })));

/** Fetches the screen's code ahead of the submit; a failure is retried by the render itself. */
export function usePreloadCheckEmail(): void {
  useEffect(() => {
    load().catch(() => undefined);
  }, []);
}

export function LazyCheckEmail(props: ComponentProps<typeof CheckEmail>) {
  return (
    <Suspense fallback={null}>
      <Screen {...props} />
    </Suspense>
  );
}
