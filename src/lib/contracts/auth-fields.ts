// The Zod-free half of the register contract: field names, message keys and the limits. The one
// place the User ID and password rules are written: the Zod schema (`./auth`), Better Auth's
// configuration (`server/auth/auth.ts`) and the strength meter all read them from here. A
// Client Component imports these values from here and only `import type` from `./auth`, so the
// browser's first-load JavaScript carries no Zod (architecture section 7, "Form routes", rule 1).
// The schema itself (`./auth`) reaches the browser lazily, through `zodFormResolver`.

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
/** The User ID alphabet: letters, digits and underscore. Better Auth's own default also allows dots. */
export const USERNAME_PATTERN = /^[A-Za-z0-9_]+$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
/** RFC 5321 limits: 254 characters for the address, 64 for the part before the `@`. */
export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_LOCAL_MAX_LENGTH = 64;

/** A password must contain a letter and a number (AC-2, AC-5 of sign-up). Never trimmed or folded. */
export const hasLetter = (value: string): boolean => /\p{L}/u.test(value);
export const hasNumber = (value: string): boolean => /\p{Nd}/u.test(value);

/** The sign-up format rules as one check, for code that cannot run the Zod schema (the seed). */
export function meetsPasswordRules(value: string): boolean {
  return (
    value.length >= PASSWORD_MIN_LENGTH &&
    value.length <= PASSWORD_MAX_LENGTH &&
    hasLetter(value) &&
    hasNumber(value)
  );
}

/** Every message key the register contract and the register action can produce. */
export const REGISTER_ERROR_KEYS = [
  "usernameInvalid",
  "usernameTaken",
  "emailInvalid",
  "dateOfBirthInvalid",
  "passwordRules",
  "passwordTooLong",
  "passwordCommon",
  "consentRequired",
] as const;
export type RegisterErrorKey = (typeof REGISTER_ERROR_KEYS)[number];

/** The form's fields, in tab order. */
export const REGISTER_FIELDS = [
  "username",
  "email",
  "dateOfBirth",
  "password",
  "privacyConsent",
] as const;
export type RegisterField = (typeof REGISTER_FIELDS)[number];

/** The UI-facing view of a register-form error key: is it one the contract knows? */
export function isRegisterErrorKey(value: unknown): value is RegisterErrorKey {
  return REGISTER_ERROR_KEYS.some((key) => key === value);
}
