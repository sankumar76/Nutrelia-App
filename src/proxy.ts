import { NextResponse, type NextRequest } from "next/server";
import { hasMalformedDiaryDate } from "@/lib/dates";
import { buildContentSecurityPolicy, createNonce } from "@/lib/security-headers";
import { PATHNAME_HEADER } from "@/lib/safe-next";

/** A path no route matches: a rewrite to it answers the same 404 page as any unknown URL. */
export const NOT_FOUND_REWRITE_PATH = "/not-found-malformed-path";

/**
 * Sets a per-request CSP nonce and the Content-Security-Policy on every page response, including
 * 404s (architecture C15, section 8). The fixed security headers come from `next.config.ts`.
 * It also passes the requested path to the page guards. Request ID and logging are added by a
 * later story.
 *
 * A malformed percent-encoding in the Diary date segment would make Next.js answer 500 while it
 * matches the route (DEF-009); the request is rewritten to an unknown path and gets the normal 404.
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

  const init = { request: { headers: requestHeaders } };
  let response: NextResponse;
  if (hasMalformedDiaryDate(request.nextUrl.pathname)) {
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

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
