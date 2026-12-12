/**
 * True when a request path is not valid percent-encoding (`/%`, `/diary/%zz`, `/x/%E0%A4%A`).
 * Next.js decodes the params of every dynamic segment it matches, and a decode error answers 500
 * before any page, route or layout code runs (DEF-009, NUT-15), so `src/proxy.ts` checks the raw
 * path first and answers the normal 404. Decoding the whole path is enough: a valid escape never
 * contains `/`, so a path fails exactly when one of its segments has a broken escape. Route-agnostic
 * on purpose (SEC-09, QLT-13): a future dynamic route is covered without a list to maintain.
 * Only the decode failure (`URIError`) counts; any other error is rethrown.
 */
export function hasMalformedPercentEncoding(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return false;
  } catch (error) {
    if (error instanceof URIError) return true;
    throw error;
  }
}
