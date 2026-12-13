import { z } from "@/lib/zod-config";
import {
  EMAIL_LOCAL_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from "./auth-fields";

// The register form's contract, shared by the browser (`zodFormResolver`) and the Server Action
// (architecture section 10, UI rule 1). It holds the format rules only. The common-password list
// needs a file read, so the server checks it after this schema passes (AC-3).
//
// The messages are KEYS of `Auth.register.errors` in `en.json` (NFR-10). The page hands the browser
// the texts it needs; the action turns the keys into texts before it answers (`FieldErrors`).

// Re-exported so the server side keeps one import path for the whole contract.
export * from "./auth-fields";

const hasLetter = (value: string): boolean => /\p{L}/u.test(value);
const hasNumber = (value: string): boolean => /\p{Nd}/u.test(value);

const username = z
  .string({ error: "usernameInvalid" })
  .min(USERNAME_MIN_LENGTH, { error: "usernameInvalid" })
  .max(USERNAME_MAX_LENGTH, { error: "usernameInvalid" })
  .regex(USERNAME_PATTERN, { error: "usernameInvalid" });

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

/** Whether a value has the shape of a User ID (3 to 20 letters, digits or underscores, ASCII only). */
export function isValidUsername(value: string): boolean {
  return username.safeParse(value).success;
}

/** Whether a value has the shape of an email address, by the same rule as sign-up. */
export function isValidEmail(value: string): boolean {
  return email.safeParse(value).success;
}
