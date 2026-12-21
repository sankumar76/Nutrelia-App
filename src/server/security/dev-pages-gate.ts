import { createHash, timingSafeEqual } from "node:crypto";
import { MIN_DEV_PAGES_KEY_LENGTH } from "../config/dev-pages-config";

// The decision half of the `/dev/*` key gate (C46, architecture section 8 "Developer pages"). Pure
// apart from the digest cache: it reads no environment and no request, so `src/proxy.ts` passes in
// what it read and every branch is unit-tested. The key is never logged, returned or put in an error.

/** The `WWW-Authenticate` value of the 401: the browser asks once per session. */
export const DEV_PAGES_CHALLENGE = 'Basic realm="Nutrelia dev pages", charset="UTF-8"';

/** Longest `Authorization` header that is looked at: a header over 1 KiB is refused unread. */
export const MAX_AUTHORIZATION_LENGTH = 1024;

/** The first path segment that carries the developer pages. */
const DEV_SEGMENT = "dev";

/** `Basic <base64>`: one space, a base64 value, nothing else (a second header or a trailing space fails). */
const BASIC_CREDENTIALS = /^basic ([A-Za-z0-9+/]+={0,2})$/i;
const COLON = 0x3a;

export type DevPagesDecision = "not-gated" | "allowed" | "refused";

export interface DevPagesRequest {
  /** The request path as the proxy sees it, percent-encoding and case included. */
  readonly pathname: string;
  /** The raw `Authorization` header, or `null` when the request has none. */
  readonly authorization: string | null;
  /** `DEV_PAGES_KEY` as set in the environment; blank or shorter than the schema minimum counts as unset. */
  readonly key: string | undefined;
  /** Whether other people can reach this environment (`isHostedEnv`). Decides what an unset key means. */
  readonly hosted: boolean;
}

const SLASH = 0x2f;
const BACKSLASH = 0x5c;
const SEPARATORS = /[/\\]/;

/** One raw path segment, decoded when it decodes and left as written when it is broken; never throws. */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * The first non-empty name in the path, decoded: raw segments are walked in order and decoded one at a
 * time, and the walk stops at the first one that yields a name. A broken escape keeps its segment as
 * written, and such a segment always yields a name, so there is at most one throw per request and the
 * cost is bounded by the first name, not by the length of the URL (NUT-98 PRF-01). An encoded
 * separator (`%2F`, `%5C`) inside a segment splits it, so `/dev%2Fx` and `/%2Fdev` still name `dev`.
 */
function firstName(pathname: string): string | undefined {
  let start = 0;
  for (let end = 0; end <= pathname.length; end += 1) {
    const code = end < pathname.length ? pathname.charCodeAt(end) : SLASH;
    if (code !== SLASH && code !== BACKSLASH) continue;
    if (end > start) {
      const name = decodeSegment(pathname.slice(start, end))
        .split(SEPARATORS)
        .find((part) => part !== "");
      if (name !== undefined) return name;
    }
    start = end + 1;
  }
  return undefined;
}

/**
 * Whether the path belongs to `/dev/*` once decoded and case-folded, however it is spelled:
 * `/%64ev/x`, `/DEV/x`, `//dev/x`, `/\dev` and `/dev%2Fx` all count, `/developer` and `/dev-tools` do not.
 * Over-matching is harmless (the gate only asks for the key), under-matching would be a bypass.
 */
export function isDevPagesPath(pathname: string): boolean {
  return firstName(pathname)?.toLowerCase() === DEV_SEGMENT;
}

const digest = (value: Uint8Array | string): Buffer => createHash("sha256").update(value).digest();

let cachedKey: { readonly key: string; readonly digest: Buffer } | undefined;

/** The key's digest, computed once per key per process. */
function keyDigest(key: string): Buffer {
  if (cachedKey?.key !== key) cachedKey = { key, digest: digest(key) };
  return cachedKey.digest;
}

/** The password bytes of a Basic header: everything after the first colon; the user part is ignored. */
function basicPassword(authorization: string | null): Buffer | undefined {
  if (authorization === null || authorization.length > MAX_AUTHORIZATION_LENGTH) return undefined;
  const encoded = BASIC_CREDENTIALS.exec(authorization)?.[1];
  if (encoded === undefined) return undefined;
  const decoded = Buffer.from(encoded, "base64");
  const colon = decoded.indexOf(COLON);
  return colon === -1 ? undefined : decoded.subarray(colon + 1);
}

/**
 * Decides one request. The password and the key are both hashed to 32 bytes first, so the compare
 * takes the same time whatever the lengths are and the key's length does not leak. No throttle:
 * a 256-bit key cannot be guessed.
 */
export function decideDevPagesAccess(request: DevPagesRequest): DevPagesDecision {
  if (!isDevPagesPath(request.pathname)) return "not-gated";
  // A blank or too short key counts as unset: the schema refuses it at boot, and the gate must not
  // open for a weak value that got past it (NUT-98 SEC-01).
  const key =
    request.key === undefined ||
    request.key.length < MIN_DEV_PAGES_KEY_LENGTH ||
    request.key.trim() === ""
      ? undefined
      : request.key;
  // No key: off where nobody else can reach the app (local, CI), closed everywhere else.
  if (key === undefined) return request.hosted ? "refused" : "allowed";
  const password = basicPassword(request.authorization);
  if (password === undefined) return "refused";
  return timingSafeEqual(digest(password), keyDigest(key)) ? "allowed" : "refused";
}
