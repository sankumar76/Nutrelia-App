import { isIP } from "node:net";
import type { AppEnv } from "@/server/config/env-schema";

// How the client address becomes the input of the `IP` key (architecture section 8 "Sign-up
// throttle", "Client IP"). Pure, so the whole table of forms is unit-tested.

/** The input of the shared `IP` key on the preview when the header is missing or not an IP. */
export const MISSING_IP_KEY_INPUT = "missing-client-ip";

const IPV6_GROUPS = 8;
const PREFIX_GROUPS = 4;
const HEX_BASE = 16;
const BYTE = 256;

/** The eight 16-bit groups of an IPv6 address that `isIP` has already accepted. */
function ipv6Groups(address: string): number[] {
  const withoutZone = address.split("%")[0] ?? address;
  // An embedded IPv4 tail (`::ffff:1.2.3.4`) is two groups.
  const lastColon = withoutZone.lastIndexOf(":");
  const tail = withoutZone.slice(lastColon + 1);
  const text = tail.includes(".")
    ? `${withoutZone.slice(0, lastColon + 1)}${ipv4Groups(tail).join(":")}`
    : withoutZone;
  const [head = "", rest] = text.split("::");
  const toNumbers = (part: string): number[] =>
    part === "" ? [] : part.split(":").map((group) => Number.parseInt(group, HEX_BASE));
  const front = toNumbers(head);
  const back = rest === undefined ? [] : toNumbers(rest);
  const zeros = rest === undefined ? 0 : IPV6_GROUPS - front.length - back.length;
  return [...front, ...Array.from({ length: zeros }, () => 0), ...back];
}

/** Two hexadecimal groups for a dotted IPv4 address, as text. */
function ipv4Groups(address: string): string[] {
  const [a = 0, b = 0, c = 0, d = 0] = address.split(".").map(Number);
  return [(a * BYTE + b).toString(HEX_BASE), (c * BYTE + d).toString(HEX_BASE)];
}

/** `::ffff:a.b.c.d` (dotted or hex) is the IPv4 address a.b.c.d. */
function mappedIpv4(groups: readonly number[]): string | undefined {
  const [g0 = 1, g1 = 1, g2 = 1, g3 = 1, g4 = 1, g5 = 0, high = 0, low = 0] = groups;
  if (g0 !== 0 || g1 !== 0 || g2 !== 0 || g3 !== 0 || g4 !== 0 || g5 !== 0xffff) return undefined;
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
}

/**
 * The key input for the first `x-forwarded-for` value (AC-13): trimmed and checked with
 * `node:net` `isIP`; an IPv4-mapped IPv6 address counts as its IPv4 address; any other IPv6 address
 * is cut to its /64 prefix, because one host usually holds a whole /64; a value that is not an IP
 * counts as missing (`undefined`). Only the first value is read, so a client cannot hide behind a
 * second one.
 */
export function parseClientIp(forwardedFor: string | null | undefined): string | undefined {
  const first = forwardedFor?.split(",")[0]?.trim() ?? "";
  const family = isIP(first);
  if (family === 4) return first.split(".").map(Number).join(".");
  if (family !== 6) return undefined;
  const groups = ipv6Groups(first);
  const mapped = mappedIpv4(groups);
  if (mapped !== undefined) return mapped;
  return `${groups
    .slice(0, PREFIX_GROUPS)
    .map((group) => group.toString(HEX_BASE))
    .join(":")}::/64`;
}

/** The /64 prefix of `::1` (and `::`), the form `parseClientIp` gives the IPv6 loopback address. */
const IPV6_LOOPBACK_PREFIX = "0:0:0:0::/64";

/** True for 127.0.0.0/8 and the IPv6 loopback prefix: a request from the machine itself. */
function isLoopback(parsed: string): boolean {
  return parsed.startsWith("127.") || parsed === IPV6_LOOPBACK_PREFIX;
}

/**
 * What the `IP` key hashes. On `local` and `ci`, which nobody else can reach, a missing address
 * means no `IP` key, and so does a loopback address: `next start` and `next dev` fill in the
 * socket address (`::1` or `127.0.0.1`) when a request carries none, so without this every
 * browser test and every developer would share one key. A header that a test sets itself to a
 * non-loopback address is used as given. On the preview, where the platform sets the header, a
 * missing address falls into one shared key, so removing the header never removes the limit (fail
 * closed), and a loopback address is a normal key.
 */
export function clientIpKeyInput(parsed: string | undefined, appEnv: AppEnv): string | undefined {
  if (appEnv === "preview") return parsed ?? MISSING_IP_KEY_INPUT;
  return parsed === undefined || isLoopback(parsed) ? undefined : parsed;
}
