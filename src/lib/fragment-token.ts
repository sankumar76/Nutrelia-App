// Mailed one-time tokens travel in the URL FRAGMENT (architecture section 8 "Email verification"
// rule 2, and the reset link of STORY-02.04): a fragment is never sent to a server, so neither the
// token nor the address inside it can reach a request line or a log, and a mail scanner that fetches
// the URL verifies nothing. One place builds the link and one reads it.

/** The fragment's only parameter: `#token=<value>`. */
const FRAGMENT_PREFIX = "#token=";

/** `<base URL><path>#token=<token>`. The token is URL-safe already (a JWT or a random id). */
export function fragmentLink(baseUrl: string, path: string, token: string): string {
  return `${new URL(path, baseUrl).toString()}${FRAGMENT_PREFIX}${token}`;
}

/** Whether a `location.hash` is a mailed one; any other fragment is an ordinary in-page link. */
export function isTokenFragment(hash: string): boolean {
  return hash.startsWith(FRAGMENT_PREFIX);
}

/**
 * The token of a `location.hash`, or `undefined` when there is none. The value is returned as it is:
 * whether it is well formed is decided by the Server Action that receives it.
 */
export function tokenFromFragment(hash: string): string | undefined {
  if (!isTokenFragment(hash)) return undefined;
  const token = hash.slice(FRAGMENT_PREFIX.length);
  return token === "" ? undefined : token;
}
