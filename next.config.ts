import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { TRACED_FILES } from "./src/config/traced-files";
import { STATIC_SECURITY_HEADERS } from "./src/lib/security-headers";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // No `Link` preload headers from React. When a page awaits the session before its first byte
  // (every page behind the login), React sends the stylesheet preload as a `Link` header, and it
  // carries the request's CSP nonce, which NUT-11 AC8-11 forbids in any header but the CSP. The
  // stylesheet is also linked in the HTML, so only a first-byte hint is lost.
  reactMaxHeadersLength: 0,
  // Data files read from disk at run time (the common-password list for the register action, AC-3):
  // listed here so the build ships them, and checked by `scripts/check-build-trace.ts`.
  outputFileTracingIncludes: Object.fromEntries(
    Object.entries(TRACED_FILES).map(([route, files]) => [route, files.map((file) => `./${file}`)]),
  ),
  // Fixed security headers on every page, 404 and static asset (SEC-01). Next.js does not apply
  // headers() to config-level redirects, including the trailing-slash 308 (issue #14, SEC-10).
  // The per-request CSP and its nonce are set in src/proxy.ts.
  headers: () =>
    Promise.resolve([
      {
        source: "/:path*",
        headers: Object.entries(STATIC_SECURITY_HEADERS).map(([key, value]) => ({ key, value })),
      },
    ]),
};

export default withNextIntl(nextConfig);
