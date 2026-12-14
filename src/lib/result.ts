import type { AppError, ErrorCode, FieldErrors } from "./errors";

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

/** Builds a failed `Result` with an error code, a display message and optional field errors. */
export function fail(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Result<never> {
  const error: ResultError =
    fieldErrors === undefined ? { code, message } : { code, message, fieldErrors };
  return { ok: false, error };
}

/** Converts a thrown typed error into a failed `Result`. */
export function failFromError(error: AppError): Result<never> {
  return fail(error.code, error.message, error.fieldErrors);
}
