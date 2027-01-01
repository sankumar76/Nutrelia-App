import { randomBytes } from "node:crypto";

// QA's independent oracle for NUT-17 (STORY-02.01). Typed from the Jira acceptance criteria and UX
// SCR-02 / UX 0.9 section 4.4, never imported from `src`: a changed word in the product must fail
// visibly here. The two exceptions are the product's own `en.json` (read by value, to prove the
// product's text equals this oracle) and the constants file the Zod schema is built from.

export const MESSAGES = {
  usernameInvalid: "Use 3 to 20 letters, numbers or underscores.",
  usernameTaken: "That User ID is taken. Try another.",
  emailInvalid: "Enter an email like name@example.com.",
  passwordRules: "Use at least 8 characters with a letter and a number.",
  passwordTooLong: "Use 128 characters or fewer.",
  passwordCommon: "That password is too common. Try a longer one that mixes words and numbers.",
  conflict: "We could not create your account. Check your details and try again.",
  internal: "Something went wrong on our side. Please try again in a moment.",
} as const;

/** Passwords the base rules (8 to 128 characters, a letter, a number) must refuse. */
export const REFUSED_PASSWORDS: readonly (readonly [string, string])[] = [
  ["abc1234 (7 characters)", "abc1234"],
  ["letters only", "abcdefgh"],
  ["numbers only", "12345678"],
  ["no number, symbols", "abc!!!!!"],
  ["no letter, symbols", "1234!!!!"],
  ["empty", ""],
  ["only spaces", "        "],
  ["four emoji + a1 is 6 characters, not 8", "\u{1F600}\u{1F600}\u{1F600}\u{1F600}a1"],
];

/** Passwords the base rules must accept (the common-password list is a separate check). */
export const ACCEPTED_PASSWORDS: readonly (readonly [string, string])[] = [
  ["abcd1234 (8 characters, the boundary)", "abcd1234"],
  ["a1 and six symbols", "a1!@#$%^"],
  ["64 characters", `a1${"x".repeat(62)}`],
  ["128 characters (the boundary)", `a1${"x".repeat(126)}`],
  ["a passphrase with spaces", "correct horse 7 staple"],
  ["a Unicode letter password", "пароль123"],
  ["leading and trailing spaces are never trimmed", "  abc12345  "],
];

/** Argon2id parameters from ADR-002: memory 19 MiB, 2 passes, 1 lane. */
export const ARGON2_PREFIX = "$argon2id$v=19$m=19456,t=2,p=1$";

/** The session lifetime from AC-9, in seconds. */
export const SESSION_SECONDS = 24 * 60 * 60;

/** Made-up, throwaway test data (D-005, SEC-09). The `example.test` domain never receives mail. */
let counter = 0;
export function made(prefix = "qa"): {
  username: string;
  email: string;
  dateOfBirth: string;
  password: string;
  privacyConsent: true;
} {
  counter += 1;
  const id = `${Date.now().toString(36)}${counter.toString(36)}${randomBytes(2).toString("hex")}`;
  return {
    username: `${prefix}_${id}`.slice(0, 20),
    email: `${prefix}.${id}@example.test`,
    // NUT-19: a constant synthetic adult date (never a real birthday); adult on any real clock.
    dateOfBirth: "1990-01-01",
    // NUT-119: sign-up needs the privacy consent ticked.
    privacyConsent: true,
    // 16+ characters, letter and number, not on any list.
    password: `Zq${randomBytes(4).toString("hex")}-${id}-Kt9`,
  };
}
