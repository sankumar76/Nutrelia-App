import { NextResponse, type NextRequest } from "next/server";
import { buildSecurityHeaders, createNonce } from "@/lib/security-headers";

/**
 * Sets a per-request CSP nonce and the security headers on every page response, including 404s
 * (architecture C15, section 8). Request ID and logging are added by a later story.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const headers = buildSecurityHeaders({
    nonce,
    isDevelopment: process.env.NODE_ENV === "development",
  });
  const csp = headers["Content-Security-Policy"] ?? "";

  // Next.js reads the nonce from the request CSP header and applies it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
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
