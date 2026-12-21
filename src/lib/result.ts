import type { AppError, ErrorCode, ErrorDetails, FieldErrors } from "./errors";

export type { ErrorDetails } from "./errors";

export interface ResultError {
  readonly code: ErrorCode;
  /** Display text, safe to show to the user. The values in `fieldErrors` are display texts too. */
  readonly message: string;
  readonly fieldErrors?: FieldErrors;
  /** Seconds until the caller may retry; set with `RATE_LIMITED` (architecture section 6). */
  readonly retryAfter?: number;
  /** Request ID to quote to support; set with `INTERNAL` (architecture section 6). */
  readonly requestId?: string;
}

/** Return type of every Server Action (architecture section 6). */
export type Result<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ResultError };

/** Wraps a value in a successful `Result`. */
export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

/**
 * Builds a failed `Result` with an error code, a display message and optional details. Only the
 * details that are set are copied, so the serialised error holds no `undefined` keys.
 */
export function fail(code: ErrorCode, message: string, details: ErrorDetails = {}): Result<never> {
  const { fieldErrors, retryAfter, requestId } = details;
  const error: ResultError = {
    code,
    message,
    ...(fieldErrors === undefined ? {} : { fieldErrors }),
    ...(retryAfter === undefined ? {} : { retryAfter }),
    ...(requestId === undefined ? {} : { requestId }),
  };
  return { ok: false, error };
}

/** Converts a thrown typed error into a failed `Result`; its details pass through unchanged. */
export function failFromError(error: AppError): Result<never> {
  return fail(error.code, error.message, {
    ...(error.fieldErrors === undefined ? {} : { fieldErrors: error.fieldErrors }),
    ...(error.retryAfter === undefined ? {} : { retryAfter: error.retryAfter }),
    ...(error.requestId === undefined ? {} : { requestId: error.requestId }),
  });
}
