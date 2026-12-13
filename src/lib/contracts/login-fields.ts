// The Zod-free half of the log-in contract: field names, message keys and length limits. A Client
// Component imports these values from here and only `import type` from `./login`, so the browser's
// first-load JavaScript carries no Zod (architecture section 7, "Form routes", rule 1). The schema
// itself (`./login`) reaches the browser lazily, through `zodFormResolver`.

/** Longest identifier accepted: an email address at the RFC 5321 limit. */
export const IDENTIFIER_MAX_LENGTH = 254;
/** Longest password accepted; the same cap as sign-up (`PASSWORD_MAX_LENGTH`). */
export const LOGIN_PASSWORD_MAX_LENGTH = 128;

/** Every message key the log-in contract can produce. */
export const LOGIN_ERROR_KEYS = ["identifierRequired", "passwordRequired"] as const;
export type LoginErrorKey = (typeof LOGIN_ERROR_KEYS)[number];

/** The form's fields, in tab order. */
export const LOGIN_FIELDS = ["identifier", "password"] as const;
export type LoginField = (typeof LOGIN_FIELDS)[number];

/** The UI-facing view of a log-in error key: is it one the contract knows? */
export function isLoginErrorKey(value: unknown): value is LoginErrorKey {
  return LOGIN_ERROR_KEYS.some((key) => key === value);
}
