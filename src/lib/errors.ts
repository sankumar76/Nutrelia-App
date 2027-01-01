/** Error codes shared by actions, route handlers and the UI (architecture section 6). */
export const ERROR_CODES = [
  "VALIDATION",
  "UNAUTHENTICATED",
  "EMAIL_UNVERIFIED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "RATE_LIMITED",
  "INTERNAL",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/**
 * Machine-readable refinements of a code (architecture section 6, "Refusal reason", C55). A client
 * branches on the code, then the reason, never on display text. Values are never translated, shown,
 * built from input, or carry a value (no date, no age).
 */
export const ERROR_REASONS = ["UNDERAGE"] as const;

export type ErrorReason = (typeof ERROR_REASONS)[number];

/** The one code each reason may come with. A reason refines its code and never replaces it. */
export const REASON_CODE: Readonly<Record<ErrorReason, ErrorCode>> = {
  UNDERAGE: "VALIDATION",
};

/** Field name to the message keys explaining what is wrong with that field. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

/**
 * The optional parts of a failed result (architecture section 6, "Setting the optional fields"):
 * one object, so a new part never adds a positional parameter. `reason` is set only in the refusal
 * mapping of an action or route handler; `requestId` is added at the action boundary; a service sets
 * neither.
 */
export interface ErrorDetails {
  readonly fieldErrors?: FieldErrors;
  /** Refines the code when one code covers outcomes the client handles differently. */
  readonly reason?: ErrorReason;
  /** Whole seconds until the caller may retry; set with `RATE_LIMITED` only. */
  readonly retryAfter?: number;
  /** Request ID to quote to support; set with `INTERNAL`. */
  readonly requestId?: string;
}

const HTTP_STATUS: Readonly<Record<ErrorCode, number>> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  EMAIL_UNVERIFIED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

/** HTTP status a route handler returns for an error code. */
export function httpStatusFor(code: ErrorCode): number {
  return HTTP_STATUS[code];
}

/**
 * Typed error thrown in `lib/` and `server/`; actions and route handlers convert it into a
 * `Result` or a JSON error body. The message must never contain secrets or personal data.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fieldErrors: FieldErrors | undefined;
  readonly reason: ErrorReason | undefined;
  readonly retryAfter: number | undefined;
  readonly requestId: string | undefined;

  constructor(code: ErrorCode, message: string, details: ErrorDetails = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = details.fieldErrors;
    this.reason = details.reason;
    this.retryAfter = details.retryAfter;
    this.requestId = details.requestId;
  }
}

/** Type guard for `AppError`, safe on any thrown value. */
export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
