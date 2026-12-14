// The widths every screen is checked at (UX section 4.1). Shared by the NUT-15 shell specs and by
// the registry-driven specs (viewport matrix, axe, keyboard, reduced motion).

export interface ViewportSize {
  readonly width: number;
  readonly height: number;
}

/**
 * The six widths: the four test widths (360, 768, 1024, 1440) and the two that sit one pixel below a
 * breakpoint (767 phone, 1023 tablet), where the layout must stretch without overlap or overflow.
 */
export const WIDTHS = {
  phone360: { width: 360, height: 740 },
  phone767: { width: 767, height: 900 },
  tablet768: { width: 768, height: 900 },
  tablet1023: { width: 1023, height: 800 },
  site1024: { width: 1024, height: 800 },
  site1440: { width: 1440, height: 900 },
} as const satisfies Record<string, ViewportSize>;

/** The six widths in ascending order. */
export const MATRIX_WIDTHS: readonly ViewportSize[] = Object.values(WIDTHS);

/**
 * The two widths the per-row scans use (NFR-05): the phone and the wide desktop. Axe, the keyboard
 * walk and the reduced-motion check all run at these two.
 */
export const SCAN_WIDTHS: readonly ViewportSize[] = [WIDTHS.phone360, WIDTHS.site1440];

/** Where a page opens when the caller gives no width: a typical laptop window. */
export const DEFAULT_VIEWPORT: ViewportSize = { width: 1280, height: 900 };
