/** Inputs for the per-request security headers set by `src/proxy.ts`. */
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

/** All response security headers for one request (architecture section 8, NFR-03). */
export function buildSecurityHeaders(
  options: SecurityHeaderOptions,
): Readonly<Record<string, string>> {
  return {
    "Content-Security-Policy": buildContentSecurityPolicy(options),
    "Strict-Transport-Security": `max-age=${String(HSTS_MAX_AGE_SECONDS)}; includeSubDomains`,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
}

/** Random nonce, base64 of a UUID, as recommended by the Next.js CSP guide. */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}
