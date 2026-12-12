import { z } from "@/lib/zod-config";

// The register form's contract, shared by the browser (`zodFormResolver`) and the Server Action
// (architecture section 10, UI rule 1). It holds the format rules only. The common-password list
// needs a file read, so the server checks it after this schema passes (AC-3).
//
// The messages are KEYS of `Auth.register.errors` in `en.json` (NFR-10). The page hands the browser
// the texts it needs; the action turns the keys into texts before it answers (`FieldErrors`).

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
/** RFC 5321 limits: 254 characters for the address, 64 for the part before the `@`. */
export const EMAIL_MAX_LENGTH = 254;
const EMAIL_LOCAL_MAX_LENGTH = 64;

/** Every message key the register contract and the register action can produce. */
export const REGISTER_ERROR_KEYS = [
  "usernameInvalid",
  "usernameTaken",
  "emailInvalid",
  "passwordRules",
  "passwordTooLong",
  "passwordCommon",
] as const;
export type RegisterErrorKey = (typeof REGISTER_ERROR_KEYS)[number];

/** The form's fields, in tab order. */
export const REGISTER_FIELDS = ["username", "email", "password"] as const;
export type RegisterField = (typeof REGISTER_FIELDS)[number];

const hasLetter = (value: string): boolean => /\p{L}/u.test(value);
const hasNumber = (value: string): boolean => /\p{Nd}/u.test(value);

const username = z
  .string({ error: "usernameInvalid" })
  .regex(/^[A-Za-z0-9_]{3,20}$/, { error: "usernameInvalid" });

const email = z
  .email({ error: "emailInvalid" })
  .max(EMAIL_MAX_LENGTH, { error: "emailInvalid" })
  .refine((value) => (value.split("@")[0] ?? "").length <= EMAIL_LOCAL_MAX_LENGTH, {
    error: "emailInvalid",
  });

// Order matters: the first issue of a field is the one shown, so "too long" comes before the
// letter and number rules. Passwords are never trimmed or normalised (WCAG 3.3.8).
const password = z
  .string({ error: "passwordRules" })
  .min(PASSWORD_MIN_LENGTH, { error: "passwordRules" })
  .max(PASSWORD_MAX_LENGTH, { error: "passwordTooLong" })
  .refine(hasLetter, { error: "passwordRules" })
  .refine(hasNumber, { error: "passwordRules" });

/**
 * Input of `registerAction`. Unknown keys (`role`, `emailVerified`, ...) are dropped by the object
 * parse, so they can never reach Better Auth (AC-7).
 */
export const registerSchema = z.object({ username, email, password });

export type RegisterInput = z.infer<typeof registerSchema>;

/** The UI-facing view of a register-form error key: is it one the contract knows? */
export function isRegisterErrorKey(value: unknown): value is RegisterErrorKey {
  return REGISTER_ERROR_KEYS.some((key) => key === value);
}

/** Whether a value has the shape of a User ID (3 to 20 letters, digits or underscores, ASCII only). */
export function isValidUsername(value: string): boolean {
  return username.safeParse(value).success;
}

/** Whether a value has the shape of an email address, by the same rule as sign-up. */
export function isValidEmail(value: string): boolean {
  return email.safeParse(value).success;
}
