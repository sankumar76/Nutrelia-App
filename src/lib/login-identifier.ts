import { isValidEmail, isValidUsername } from "@/lib/contracts/auth";

// How the log-in page decides what the person typed (ADR-002, AUTH-11): an identifier that contains
// `@` is an email, every other one is a User ID. Nothing smarter, so there is one rule to explain.

/** Which sign-in the identifier goes to, and whether it can possibly match an account. */
export interface RoutedIdentifier {
  readonly path: "email" | "username";
  /** The identifier as typed, trimmed. Never case-folded here: Better Auth lower-cases it. */
  readonly value: string;
  /**
   * `false` when the value cannot be a User ID or an email by the sign-up rules (wrong characters,
   * wrong length, a letter that only looks like an ASCII one). The caller still spends the same
   * hashing effort, so such a value is indistinguishable from an unknown account (AC-3).
   */
  readonly wellFormed: boolean;
}

/**
 * Routes a typed identifier. Only ASCII letters, digits and underscore are ever sent on as a User
 * ID, and only the sign-up email rule (ASCII) as an email: a look-alike such as the Kelvin sign
 * (U+212A), which lower-cases to a plain `k`, is refused here and never reaches a case fold.
 */
export function routeIdentifier(typed: string): RoutedIdentifier {
  const value = typed.trim();
  if (value.includes("@")) return { path: "email", value, wellFormed: isValidEmail(value) };
  return { path: "username", value, wellFormed: isValidUsername(value) };
}
