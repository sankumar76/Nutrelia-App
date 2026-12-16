import { NextResponse, type NextRequest } from "next/server";
import { hasMalformedPercentEncoding } from "@/lib/request-path";
import { buildContentSecurityPolicy, createNonce } from "@/lib/security-headers";
import { REQUEST_ID_HEADER, resolveRequestId, VERCEL_ID_HEADER } from "@/lib/request-id";
import { PATHNAME_HEADER } from "@/lib/safe-next";

/** A path no route matches: a rewrite to it answers the same 404 page as any unknown URL. */
export const NOT_FOUND_REWRITE_PATH = "/not-found-malformed-path";

/**
 * Sets a per-request CSP nonce and the Content-Security-Policy on every page response, including
 * 404s (architecture C15, section 8). The fixed security headers come from `next.config.ts`.
 * It also passes the requested path to the page guards, and gives every request an ID (NFR-13,
 * architecture section 9.3): the response carries `x-request-id`, and server code reads the same
 * header from the forwarded request, so a log line and the Sentry report can quote it.
 *
 * A malformed percent-encoding in any path segment would make Next.js answer 500 while it matches
 * a dynamic route (DEF-009); the request is rewritten to an unknown path and gets the normal 404.
 * No request header may skip this check (SEC-08), so the matcher below has no `missing` clause.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === "development",
  });

  // Next.js reads the nonce from the request CSP header and applies it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // The guards (src/server/auth/guards.ts) read it to build `/login?next=<path>`. It is always set
  // here, so a value sent by a client is overwritten. No database access in the proxy (architecture 6).
  requestHeaders.set(PATHNAME_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);

  // Always set here, so a value sent by a client is overwritten and never echoed (AC-1). `x-vercel-id`
  // is trusted only on Vercel, where the platform sets it.
  const requestId = resolveRequestId({
    vercelId: request.headers.get(VERCEL_ID_HEADER),
    onVercel: process.env.VERCEL === "1",
  });
  requestHeaders.set(REQUEST_ID_HEADER, requestId);

  const init = { request: { headers: requestHeaders } };
  let response: NextResponse;
  if (hasMalformedPercentEncoding(request.nextUrl.pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = NOT_FOUND_REWRITE_PATH;
    target.search = "";
    response = NextResponse.rewrite(target, init);
  } else {
    response = NextResponse.next(init);
  }
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

/**
 * Every path except static assets. Prefetch requests (`Next-Router-Prefetch`, `Purpose: prefetch`)
 * are deliberately not excluded: a client controls those headers, so excluding them would let any
 * request skip the percent-encoding check (SEC-08). They only gain a fresh nonce and the CSP header.
 */
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
