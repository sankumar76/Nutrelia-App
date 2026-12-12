import "server-only";

/**
 * The only fields a server log line may carry: fixed identifiers and numbers, never a message, a
 * body, an error object or anything typed by a person (NFR-04, NFR-13). A field that is not in this
 * list cannot be passed, so a careless `logError("x", { email })` does not compile.
 */
export interface LogFields {
  /** A fixed error or reason code such as `P2002` or `USER_ALREADY_EXISTS`. */
  readonly code?: string;
  /** One of a few fixed words describing the failure path. */
  readonly reason?: string;
  readonly status?: number;
}

/** Writes one structured error line. The request ID joins it with the logger story (NFR-13). */
export function logError(event: string, fields: LogFields = {}): void {
  console.error(JSON.stringify({ level: "error", event, ...fields }));
}
