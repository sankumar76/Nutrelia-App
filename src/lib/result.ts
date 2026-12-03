import type { AppError, ErrorCode, FieldErrors } from "./errors";

export interface ResultError {
  readonly code: ErrorCode;
  readonly message: string;
  readonly fieldErrors?: FieldErrors;
}

/** Return type of every Server Action (architecture section 6). */
export type Result<T> =
  { readonly ok: true; readonly data: T } | { readonly ok: false; readonly error: ResultError };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function fail(code: ErrorCode, message: string, fieldErrors?: FieldErrors): Result<never> {
  const error: ResultError =
    fieldErrors === undefined ? { code, message } : { code, message, fieldErrors };
  return { ok: false, error };
}

/** Converts a thrown typed error into a failed `Result`. */
export function failFromError(error: AppError): Result<never> {
  return fail(error.code, error.message, error.fieldErrors);
}
