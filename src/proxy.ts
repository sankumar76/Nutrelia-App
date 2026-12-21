import { NextResponse, type NextRequest } from "next/server";
import { decideDevPagesAccess, DEV_PAGES_CHALLENGE } from "@/lib/dev-pages-gate";
import { hasMalformedPercentEncoding } from "@/lib/request-path";
import { buildContentSecurityPolicy, createNonce } from "@/lib/security-headers";
import { PATHNAME_HEADER } from "@/lib/safe-next";
import { isHostedEnv } from "@/server/config/env-schema";

/** A path no route matches: a rewrite to it answers the same 404 page as any unknown URL. */
export const NOT_FOUND_REWRITE_PATH = "/not-found-malformed-path";

/**
 * Sets a per-request CSP nonce and the Content-Security-Policy on every page response, including
 * 404s (architecture C15, section 8). The fixed security headers come from `next.config.ts`.
 * It also passes the requested path to the page guards. Request ID and logging are added by a
 * later story.
 *
 * A malformed percent-encoding in any path segment would make Next.js answer 500 while it matches
 * a dynamic route (DEF-009); the request is rewritten to an unknown path and gets the normal 404.
 * No request header may skip this check (SEC-08), so the matcher below has no `missing` clause.
 *
 * It also guards every `/dev/*` route with the `DEV_PAGES_KEY` gate (C46, architecture section 8
 * "Developer pages"), first of all, so an unauthorised request never reaches a page, a rewrite or the
 * database. It reads the two variables from `process.env` directly: the environment was validated at
 * boot (`instrumentation.ts`), and parsing it here would make every request depend on it.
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

  const access = decideDevPagesAccess({
    pathname: request.nextUrl.pathname,
    authorization: request.headers.get("authorization"),
    key: process.env["DEV_PAGES_KEY"],
    hosted: isHostedEnv(process.env["APP_ENV"]),
  });
  if (access === "refused") return devPagesChallenge(csp);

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
  return response;
}

/**
 * The 401 of the `/dev/*` gate: a challenge, the CSP, no body, and no cache. The fixed security
 * headers of `next.config.ts` are added by Next.js as for any response. Nothing in it depends on the
 * request, so it tells a caller nothing about the key or the page.
 */
function devPagesChallenge(csp: string): NextResponse {
  return new NextResponse(null, {
    status: 401,
    headers: {
      "WWW-Authenticate": DEV_PAGES_CHALLENGE,
      "Cache-Control": "no-store",
      "Content-Security-Policy": csp,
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
