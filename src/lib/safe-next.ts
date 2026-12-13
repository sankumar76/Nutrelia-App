// The `next` value of the login and register pages: where to go once the person is signed in. It
// comes from the address bar, so it is untrusted: only a path on this site is ever followed (an open
// redirect would let a crafted link send a signed-in person to another site).

import { DEFAULT_TIME_ZONE } from "@/config/app";
import { todayDiaryPath } from "@/lib/dates";

/** Request header set by `src/proxy.ts` with the path and query being requested (read by the guards). */
export const PATHNAME_HEADER = "x-pathname";

/** Where a signed-in visitor lands when there is no usable `next`. */
const DIARY_PATH = "/diary";

/** Longest `next` accepted; a longer value is almost certainly not a page of this app. */
const MAX_NEXT_LENGTH = 2_048;
/** Control characters, including tab and newline, which browsers strip or reinterpret in a URL. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/u;
/** A stand-in origin to prove that the value stays on it once resolved. */
const PROBE_ORIGIN = "http://same-origin.invalid";

/** Starts with exactly one `/` and has no backslash (a browser reads a backslash as a slash). */
function isSingleSlashPath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\");
}

/**
 * Returns the path (with its query) when it is a same-site path, else `undefined`. Refused:
 * anything that does not start with a single `/` (so `//host`, `/\host`, `https://host`, `javascript:`
 * and relative paths all fail), control characters, and a value that resolves to another origin.
 */
export function safeNextPath(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_NEXT_LENGTH) {
    return undefined;
  }
  if (!isSingleSlashPath(value) || CONTROL_CHARACTERS.test(value)) return undefined;
  try {
    return new URL(value, PROBE_ORIGIN).origin === PROBE_ORIGIN ? value : undefined;
  } catch {
    return undefined;
  }
}

/** The auth pages: a signed-in visitor sent to one of them would be sent straight back (a loop). */
const AUTH_PAGE = /^\/(?:register|login)(?:[?#/]|$)/u;

/**
 * Where a signed-in visitor of an auth page goes: the safe `next`, else the Diary. A `next` that is an
 * auth page itself is refused, or `/register?next=/register` would redirect to itself for ever.
 */
export function signedInTarget(next: unknown): string {
  const safe = safeNextPath(next);
  return safe === undefined || AUTH_PAGE.test(safe) ? DIARY_PATH : safe;
}

/** `/login`, with `?next=<path>` when the path is a safe, non-trivial one. Slashes stay readable. */
export function loginPath(next?: string): string {
  const safe = safeNextPath(next);
  if (safe === undefined) return "/login";
  return `/login?next=${encodeURIComponent(safe).replaceAll("%2F", "/")}`;
}

/** The API: not a page a person lands on after signing in. */
const API_PATH = /^\/api(?:[?#/]|$)/u;

/**
 * The page to open after logging in (AC-1, AC-5): the `next` path when it is a same-site page that
 * makes sense to land on, otherwise today's Diary, straight to `/diary/<today>` so the browser
 * does not make the extra hop through `/diary`. `signedInTarget` already refuses the auth pages;
 * this adds the API. Total: any input, never throws, never leaves the site.
 */
export function postLoginPath(value: unknown, now: Date = new Date()): string {
  const target = signedInTarget(value);
  return target === DIARY_PATH || API_PATH.test(target)
    ? todayDiaryPath(DEFAULT_TIME_ZONE, now)
    : target;
}
