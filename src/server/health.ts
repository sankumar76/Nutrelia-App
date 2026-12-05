import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";

/** Budget for the whole probe. The connect timeout in db.ts is longer; this one answers a caller. */
const PROBE_TIMEOUT_MS = 3_000;

/**
 * Why a probe failed, as one of four fixed words. Connection errors can carry host names and
 * credentials, so neither the message nor the raw class or code is ever returned: the error is
 * only classified (AC-6), which is enough to tell a timeout from a wrong password in the log.
 */
export type ProbeFailure = "timeout" | "unreachable" | "authentication" | "error";

export type ProbeResult =
  { readonly up: true } | { readonly up: false; readonly reason: ProbeFailure };

/** Prisma and node-postgres codes for "cannot reach the server" (network or pooler). */
const UNREACHABLE_CODES = new Set(["P1001", "P1002", "P1017", "ECONNREFUSED", "ENOTFOUND"]);
/** Prisma and PostgreSQL codes for rejected credentials. */
const AUTHENTICATION_CODES = new Set(["P1000", "28P01", "28000"]);
/**
 * Prisma driver-adapter error kinds. A failed raw query surfaces as `P2010` and names its real
 * cause only here (`meta.driverAdapterError.cause.kind`), a fixed identifier with no host or text.
 */
const UNREACHABLE_KINDS = new Set([
  "DatabaseNotReachable",
  "ConnectionClosed",
  "SocketTimeout",
  "TlsConnectionError",
]);
const AUTHENTICATION_KINDS = new Set(["AuthenticationFailed", "DatabaseAccessDenied"]);

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined;
}

function isOneOf(value: unknown, allowed: ReadonlySet<string>): boolean {
  return typeof value === "string" && allowed.has(value);
}

/** Maps an error to a coarse reason using fixed identifiers only; the message is never read. */
function classify(error: unknown): ProbeFailure {
  const code = field(error, "code");
  const kind = field(field(field(field(error, "meta"), "driverAdapterError"), "cause"), "kind");
  if (isOneOf(code, UNREACHABLE_CODES) || isOneOf(kind, UNREACHABLE_KINDS)) return "unreachable";
  if (isOneOf(code, AUTHENTICATION_CODES) || isOneOf(kind, AUTHENTICATION_KINDS)) {
    return "authentication";
  }
  return "error";
}

/**
 * Whether the database answers a constant query in time. Any failure (unreachable, wrong
 * credentials, timeout) is reported as `up: false` with a coarse reason and the cause is dropped
 * on purpose (see `ProbeFailure`).
 */
export async function isDatabaseUp(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<ProbeResult> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Error("probe timeout");
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(timeout);
    }, timeoutMs);
  });
  try {
    await Promise.race([getDb().$queryRaw(Prisma.sql`SELECT 1`), deadline]);
    return { up: true };
  } catch (error) {
    return { up: false, reason: error === timeout ? "timeout" : classify(error) };
  } finally {
    clearTimeout(timer);
  }
}
