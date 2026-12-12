/** Inputs for the per-request Content-Security-Policy built for `src/proxy.ts`. */
export interface SecurityHeaderOptions {
  /** Fresh random value for this request; goes into the CSP and the `x-nonce` request header. */
  readonly nonce: string;
  /** Development needs `unsafe-eval` (React debugging) and inline styles for hot reload. */
  readonly isDevelopment: boolean;
}

const HSTS_MAX_AGE_SECONDS = 63_072_000; // two years

/** Builds the Content-Security-Policy value. No third-party origin is ever listed (NFR-04). */
export function buildContentSecurityPolicy({
  nonce,
  isDevelopment,
}: SecurityHeaderOptions): string {
  const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  const styleSrc = ["'self'", isDevelopment ? "'unsafe-inline'" : `'nonce-${nonce}'`];
  if (isDevelopment) scriptSrc.push("'unsafe-eval'");

  const directives: Readonly<Record<string, readonly string[]>> = {
    "default-src": ["'self'"],
    "script-src": scriptSrc,
    "style-src": styleSrc,
    // Attributes only (ADR-007): Radix and shadcn render `style` attributes on the server, and a
    // nonce cannot go on an attribute. `<style>` elements stay nonce-only. Never add a nonce or a
    // hash here: the browser would then ignore 'unsafe-inline' and block the attributes again.
    "style-src-attr": ["'unsafe-inline'"],
    "img-src": ["'self'", "blob:", "data:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/**
 * Response security headers that never change per request (architecture section 8, NFR-03).
 * `next.config.ts` sends them on every page, 404 and static asset. Next.js does not apply
 * `headers()` to config-level redirects, including the trailing-slash 308 (issue #14, SEC-10).
 * Only the nonce-bearing Content-Security-Policy is per request and is set by `src/proxy.ts`.
 */
export const STATIC_SECURITY_HEADERS = {
  "Strict-Transport-Security": `max-age=${String(HSTS_MAX_AGE_SECONDS)}; includeSubDomains`,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  // Fallback for browsers without CSP `frame-ancestors` support.
  "X-Frame-Options": "DENY",
} as const;

/** Random nonce, base64 of a UUID, as recommended by the Next.js CSP guide. */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}
