import { isDateOfBirthText } from "@/lib/age";
import { z } from "@/lib/zod-config";
import {
  EMAIL_LOCAL_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  hasLetter,
  hasNumber,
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

const username = z
  .string({ error: "usernameInvalid" })
  .min(USERNAME_MIN_LENGTH, { error: "usernameInvalid" })
  .max(USERNAME_MAX_LENGTH, { error: "usernameInvalid" })
  .regex(USERNAME_PATTERN, { error: "usernameInvalid" });

/** The address rule of sign-up; verification (AUTH-03) asks for an address by the same rule. */
export const emailSchema = z
  .email({ error: "emailInvalid" })
  .max(EMAIL_MAX_LENGTH, { error: "emailInvalid" })
  .refine((value) => (value.split("@")[0] ?? "").length <= EMAIL_LOCAL_MAX_LENGTH, {
    error: "emailInvalid",
  });

// Only the part of the 18+ rule that needs no clock: a real date from 1900-01-01 on (AC-4). Whether
// the person is 18 or older, and whether the date is in the future, is decided on the server with
// the server's date (`registerAction`, AC-2, AC-3), never in the browser.
const dateOfBirth = z
  .string({ error: "dateOfBirthInvalid" })
  .refine(isDateOfBirthText, { error: "dateOfBirthInvalid" });

// Order matters: the first issue of a field is the one shown, so "too long" comes before the
// letter and number rules. Passwords are never trimmed or normalised (WCAG 3.3.8).
const password = z
  .string({ error: "passwordRules" })
  .min(PASSWORD_MIN_LENGTH, { error: "passwordRules" })
  .max(PASSWORD_MAX_LENGTH, { error: "passwordTooLong" })
  .refine(hasLetter, { error: "passwordRules" })
  .refine(hasNumber, { error: "passwordRules" });

// The privacy consent (NUT-119 AC-4, C30): only the boolean `true` passes. A missing value, `false`,
// `"true"`, `1` or `null` is refused, so the server never trusts the state of a tick box.
const privacyConsent = z.literal(true, { error: "consentUnticked" });

/**
 * Input of `registerAction`. Unknown keys (`role`, `emailVerified`, ...) are dropped by the object
 * parse, so they can never reach Better Auth (AC-7).
 */
export const registerSchema = z.object({
  username,
  email: emailSchema,
  dateOfBirth,
  password,
  privacyConsent,
});

export type RegisterInput = z.infer<typeof registerSchema>;

/** What the form holds while the person fills it in: the box may still be unticked. */
export type RegisterFormValues = Omit<RegisterInput, "privacyConsent"> & {
  privacyConsent: boolean;
};

/** Whether a value has the shape of a User ID (3 to 20 letters, digits or underscores, ASCII only). */
export function isValidUsername(value: string): boolean {
  return username.safeParse(value).success;
}

/** Whether a value has the shape of an email address, by the same rule as sign-up. */
export function isValidEmail(value: string): boolean {
  return emailSchema.safeParse(value).success;
}
