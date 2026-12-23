import "server-only";
import type { AuthAttemptKeyType } from "@/generated/prisma/enums";
import { currentRequestId } from "./request-context";

/**
 * The only fields a server log line may carry: fixed identifiers and numbers, never a message, a
 * body, an error object or anything typed by a person (NFR-04, NFR-13). A field that is not in this
 * list cannot be passed, so a careless `logError("x", { email })` does not compile. The request ID is
 * not a field: it comes from the request carrier (NUT-116 AC-1), so no caller can set or forge it.
 * `route`, `durationMs` and an opaque user ID join the set with the first request logger that
 * writes them, as typed values and with `tests/config/age-gate-redaction.test.ts` updated (NUT-19).
 */
export interface LogFields {
  /** A fixed error or reason code such as `P2002` or `USER_ALREADY_EXISTS`. */
  readonly code?: string;
  /** One of a few fixed words describing the failure path. */
  readonly reason?: string;
  readonly status?: number;
  /** Which throttle key tripped or failed (NUT-97): a fixed word, never the key's value or hash. */
  readonly key_type?: AuthAttemptKeyType;
}

/**
 * The names `line` copies from the caller's fields. The compiler checks `LogFields` only on fresh
 * object literals, so a variable, a spread (`{ code, ...error.meta }`) or a cast could carry an
 * unlisted key; copying by name is the run-time filter (NUT-116 AC-2, QLT-04).
 */
const LOG_FIELD_NAMES = [
  "code",
  "reason",
  "status",
  "key_type",
] as const satisfies readonly (keyof LogFields)[];

/**
 * One single-line JSON object built from the known field names only, so a smuggled key (an email,
 * a forged `event`, `level` or `requestId`) is dropped. While a request is being served
 * (`withRequestContext`) the line also carries its `requestId` (NFR-13), added last.
 */
function line(level: string, event: string, fields: LogFields): string {
  const kept: Record<string, unknown> = {};
  for (const name of LOG_FIELD_NAMES) {
    if (fields[name] !== undefined) kept[name] = fields[name];
  }
  const requestId = currentRequestId();
  return JSON.stringify({
    level,
    event,
    ...kept,
    ...(requestId === undefined ? {} : { requestId }),
  });
}

/** Writes one structured error line, with the request ID while a request is being served. */
export function logError(event: string, fields: LogFields = {}): void {
  console.error(line("error", event, fields));
}

/**
 * Writes one structured security or audit line that is not a fault (a log-in succeeded, a log-out).
 * The same fixed fields as `logError`, so it can carry no identifier, password or message.
 */
export function logInfo(event: string, fields: LogFields = {}): void {
  console.info(line("info", event, fields));
}

/** A refusal worth seeing in the log (a failed log-in): not a fault, but a trail for an attack. */
export function logWarn(event: string, fields: LogFields = {}): void {
  console.warn(line("warn", event, fields));
}
