/** Response header, and the header the proxy forwards to server code, that carries the request ID. */
export const REQUEST_ID_HEADER = "x-request-id";

/** Header Vercel sets on every request; trusted only on Vercel (architecture section 9.3). */
export const VERCEL_ID_HEADER = "x-vercel-id";

/**
 * The whole value must match: ASCII letters, digits, `:`, `_` and `-`, 8 to 128 characters, no
 * trimming (architecture section 9.3 "Request ID", NUT-116 A-01). The set has no space, quote,
 * control character or separator, so an ID cannot forge a log line or split a header.
 */
const REQUEST_ID_PATTERN = /^[A-Za-z0-9:_-]{8,128}$/;

/** True when `value` is an acceptable request ID. */
export function isValidRequestId(value: string | null | undefined): value is string {
  return typeof value === "string" && REQUEST_ID_PATTERN.test(value);
}

export interface RequestIdInput {
  /** The `x-vercel-id` header of the request, if any. */
  readonly vercelId: string | null;
  /** True only on a Vercel deployment (`VERCEL=1`), where the platform sets `x-vercel-id`. */
  readonly onVercel: boolean;
  /** Source of a generated ID; a parameter so a test can pin it. */
  readonly generate?: () => string;
}

/**
 * The ID of one request. `x-vercel-id` is used only on Vercel and only when it is well formed;
 * anywhere else (local, CI) that header is whatever the client sent, so the ID is generated. A
 * client-supplied `x-request-id` is never an input here, so it is never trusted or echoed.
 */
export function resolveRequestId(input: RequestIdInput): string {
  if (input.onVercel && isValidRequestId(input.vercelId)) return input.vercelId;
  return (input.generate ?? (() => crypto.randomUUID()))();
}
