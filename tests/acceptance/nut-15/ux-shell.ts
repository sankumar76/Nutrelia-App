// QA's own expected values for NUT-15 (independent oracle, test cases section 1). Typed in from UX
// spec 0.9 sections 4.1 to 4.3 and 7. It imports nothing from src/ or from the developer's tests.
// If the UX spec changes, update this file deliberately and say so in the test report.

export const MENU_EXPANDED_PX = 224;
export const MENU_RAIL_PX = 64;
export const BOTTOM_BAR_PX = 64;
export const PHONE_HEADER_PX = 56;
export const PAGE_PADDING_PHONE_PX = 16;
export const PAGE_PADDING_WIDE_PX = 24;
export const CONTAINER_MAX_PX = 1280;
export const BREAKPOINT_TABLET_PX = 768;
export const BREAKPOINT_WIDE_PX = 1024;

/** The four widths of the story (phone, tablet, website, large website) and the boundary pairs. */
export const FOUR_WIDTHS = [360, 768, 1024, 1440] as const;
export const BOUNDARY_WIDTHS = [320, 360, 767, 768, 1023, 1024, 1440, 1920, 2560] as const;

export const COOKIE_NAME = "sidebar_state";
export const ONE_YEAR_SECONDS = 31_536_000;

/** Exact copy from UX 0.9 section 4.3 (the fixture changes with the spec, not the case). */
export const COPY = {
  skipLink: "Skip to main content",
  bannerTitle: "Test version",
  bannerBody: "Use made-up names only. Please do not enter real health details.",
  notFoundTitle: "We could not find that page",
  notFoundDocumentTitle: "Page not found | Nutrelia",
  errorDocumentTitle: "Something went wrong | Nutrelia",
  errorTitle: "Something went wrong",
  errorRetry: "Try again",
  fallbackTitle: "Nutrelia",
  logoName: "Nutrelia, go to Diary",
  navName: "Main",
} as const;

/** Hostile and odd paths of AC5-06 (SEC-05). Each must answer 404, never 500, never echo. */
export const HOSTILE_PATHS: readonly { readonly label: string; readonly path: string }[] = [
  { label: "script tag", path: "/diary/<script>alert(1)</script>" },
  { label: "encoded script", path: "/diary/%3Cscript%3Ealert(1)%3C%2Fscript%3E" },
  { label: "nul byte", path: "/diary/%00" },
  { label: "traversal", path: "/diary/..%2F..%2Fetc%2Fpasswd" },
  { label: "lone percent", path: "/diary/%" },
  { label: "bad utf-8", path: "/diary/%E0%A4%A" },
  { label: "root lone percent", path: "/%" },
  { label: "other route bad utf-8", path: "/qa-missing/%E0%A4%A" },
  { label: "header injection", path: "/diary/%0d%0aSet-Cookie:x=1" },
  { label: "emoji", path: "/diary/%F0%9F%A5%97%F0%9F%8D%8E" },
  { label: "digit run", path: `/diary/${"9".repeat(300)}` },
  { label: "10 KB", path: `/diary/${"a".repeat(10_000)}` },
  { label: "100 KB", path: `/diary/${"b".repeat(100_000)}` },
  { label: "unicode digits", path: "/diary/%EF%BC%92%EF%BC%90%EF%BC%92%EF%BC%96-11-18" },
  { label: "sql quote", path: "/diary/2026-11-18'%20OR%201=1--" },
];
