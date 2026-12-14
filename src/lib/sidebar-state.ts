/**
 * The side-menu state cookie (architecture section 8, cookie inventory; UX section 4.3; NUT-15
 * AC-9). A functional preference: `true` (expanded) or `false` (collapsed), no identifier. Written
 * by client JS only when the user toggles the menu at 1024 px or wider; read by the server to
 * render the chosen layout without a flash.
 */
export const SIDEBAR_COOKIE_NAME = "sidebar_state";
export const SIDEBAR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Exact allow-list: only the string `false` means collapsed. Anything else, a missing cookie
 * included, is the default (expanded). The raw value is never put into the page.
 */
export function parseSidebarState(raw: string | undefined): boolean {
  return raw !== "false";
}

/** The `document.cookie` string for a toggle. `Secure` on HTTPS only (plain-http localhost omits it). */
export function buildSidebarCookie(open: boolean, secure: boolean): string {
  const attributes = [
    `${SIDEBAR_COOKIE_NAME}=${String(open)}`,
    "Path=/",
    `Max-Age=${String(SIDEBAR_COOKIE_MAX_AGE_SECONDS)}`,
    "SameSite=Lax",
  ];
  if (secure) attributes.push("Secure");
  return attributes.join("; ");
}
