import { NextResponse, type NextRequest } from "next/server";
import { isBadDiaryDay, isClosedDevPage } from "@/server/security/closed-pages";
import { decideDevPagesAccess, DEV_PAGES_CHALLENGE } from "@/server/security/dev-pages-gate";
import { hasMalformedPercentEncoding } from "@/lib/request-path";
import { buildContentSecurityPolicy, createNonce } from "@/lib/security-headers";
import { generateRequestId, REQUEST_ID_HEADER } from "@/lib/request-id";
import { PATHNAME_HEADER } from "@/lib/safe-next";
import { devPagesGateConfig } from "@/server/config/dev-pages-config";

/** A path no route matches: a rewrite to it answers the same 404 page as any unknown URL. */
export const NOT_FOUND_REWRITE_PATH = "/not-found-malformed-path";

/**
 * Sets a per-request CSP nonce and the Content-Security-Policy on every page response, including
 * 404s (architecture C15, section 8). The fixed security headers come from `next.config.ts`.
 * It also passes the requested path to the page guards, and gives every request an ID (NFR-13,
 * architecture section 9.3): the response carries `x-request-id`, and server code reads the same
 * header from the forwarded request, so a log line and the Sentry report can quote it. The ID is
 * always generated here, so a value sent by a client (`x-request-id`, `x-vercel-id`) is never an
 * input and never echoed (AC-1, SEC-03).
 *
 * A malformed percent-encoding in any path segment would make Next.js answer 500 while it matches
 * a dynamic route (DEF-009); the request is rewritten to an unknown path and gets the normal 404.
 * No request header may skip this check (SEC-08), so the matcher below has no `missing` clause.
 * A developer page that is closed in this environment gets the same rewrite, for every method, so it
 * answers like an unknown URL for a document, an RSC request and a prefetch (NUT-153 AC-9).
 *
 * It also guards every `/dev/*` route with the `DEV_PAGES_KEY` gate (C46, architecture section 8
 * "Developer pages"). The order is fixed by "Proxy order with the request ID" (C100): nonce and CSP,
 * request ID, the gate, the forwarded headers, the rewrite or `next`, the response headers. The gate
 * is the first decision, so an unauthorised request never reaches a page, a rewrite or the database;
 * only the two per-request values that read nothing from the request come before it. It reads the
 * two variables leniently through `devPagesGateConfig`: the environment was validated at boot
 * (`instrumentation.ts`), and parsing it here would make every request depend on it.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === "development",
  });
  const requestId = generateRequestId();

  const access = decideDevPagesAccess({
    pathname: request.nextUrl.pathname,
    authorization: request.headers.get("authorization"),
    ...devPagesGateConfig(process.env),
  });
  if (access === "refused") return devPagesChallenge(csp, requestId);

  // Next.js reads the nonce from the request CSP header and applies it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  // The guards (src/server/auth/guards.ts) read it to build `/login?next=<path>`. It is always set
  // here, so a value sent by a client is overwritten. No database access in the proxy (architecture 6).
  requestHeaders.set(PATHNAME_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);
  requestHeaders.set(REQUEST_ID_HEADER, requestId);

  const init = { request: { headers: requestHeaders } };
  let response: NextResponse;
  // The malformed check runs first, so the dev-page match can decode the path without throwing.
  if (
    hasMalformedPercentEncoding(request.nextUrl.pathname) ||
    isClosedDevPage(request.nextUrl.pathname, process.env)
  ) {
    const target = request.nextUrl.clone();
    target.pathname = NOT_FOUND_REWRITE_PATH;
    target.search = "";
    response = NextResponse.rewrite(target, init);
  } else {
    // A bad Diary day answers 404 and keeps its page: the not-found content inside the shell, and
    // the login redirect for a guest (architecture section 8 "Closed pages", rule 2). Next.js does
    // not document this status; its own router applies it (GitHub issue 178). Reads only: a Server Action
    // posted from such a page (sign out) keeps its own status.
    const isRead = request.method === "GET" || request.method === "HEAD";
    const badDay = isRead && isBadDiaryDay(request.nextUrl.pathname);
    response = NextResponse.next(badDay ? { ...init, status: 404 } : init);
  }
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

/**
 * The 401 of the `/dev/*` gate: a challenge, the CSP, the request ID, no body, and no cache. The
 * fixed security headers of `next.config.ts` are added by Next.js as for any response. Nothing in it
 * is derived from the request: the nonce and the request ID are fresh random values, so it tells a
 * caller nothing about the key, the credentials or the page.
 */
function devPagesChallenge(csp: string, requestId: string): NextResponse {
  return new NextResponse(null, {
    status: 401,
    headers: {
      "WWW-Authenticate": DEV_PAGES_CHALLENGE,
      "Cache-Control": "no-store",
      "Content-Security-Policy": csp,
      [REQUEST_ID_HEADER]: requestId,
    },
  });
}

/**
 * Every path except static assets. Prefetch requests (`Next-Router-Prefetch`, `Purpose: prefetch`)
 * are deliberately not excluded: a client controls those headers, so excluding them would let any
 * request skip the percent-encoding check (SEC-08). They only gain a fresh nonce and the CSP header.
 */
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
