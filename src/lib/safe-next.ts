// The `next` value of the login and register pages: where to go once the person is signed in. It
// comes from the address bar, so it is untrusted: only a path on this site is ever followed (an open
// redirect would let a crafted link send a signed-in person to another site).

import { DIARY_ROOT } from "@/lib/dates";

/** Request header set by `src/proxy.ts` with the path and query being requested (read by the guards). */
export const PATHNAME_HEADER = "x-pathname";

/** Longest `next` accepted; a longer value is almost certainly not a page of this app. */
const MAX_NEXT_LENGTH = 2_048;
/** Control characters, including tab and newline, which browsers strip or reinterpret in a URL. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/u;
/** A stand-in origin to prove that the value stays on it once resolved. */
const PROBE_ORIGIN = "http://same-origin.invalid";

/**
 * Returns the path (with its query) when it is a same-site path, else `undefined`. Refused:
 * anything that does not start with a single `/` (so `//host`, `/\host`, `https://host`, `javascript:`
 * and relative paths all fail), control characters, and a value that resolves to another origin.
 */
export function safeNextPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_NEXT_LENGTH) {
    return undefined;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return undefined;
  if (CONTROL_CHARACTERS.test(value) || value.includes("\\")) return undefined;
  try {
    return new URL(value, PROBE_ORIGIN).origin === PROBE_ORIGIN ? value : undefined;
  } catch {
    return undefined;
  }
}

/** `/login`, with `?next=<path>` when the path is a safe, non-trivial one. Slashes stay readable. */
export function loginPath(next?: string): string {
  const safe = safeNextPath(next);
  if (safe === undefined) return "/login";
  return `/login?next=${encodeURIComponent(safe).replaceAll("%2F", "/")}`;
}

/** Where the sign-in pages never send a person who has just signed in: back to themselves (a loop) or to the API. */
const NEVER_AFTER_LOGIN = ["/login", "/register", "/api"];

/**
 * The page to open after signing in (AC-1, AC-5): the `next` path when it is a same-site page that
 * makes sense to land on, otherwise the Diary. Total: any input, never throws, never leaves the site.
 */
export function postLoginPath(value: unknown): string {
  const safe = safeNextPath(value);
  if (safe === undefined) return DIARY_ROOT;
  const path = (safe.split(/[?#]/u, 1)[0] ?? safe).toLowerCase();
  const refused = NEVER_AFTER_LOGIN.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  return refused ? DIARY_ROOT : safe;
}
