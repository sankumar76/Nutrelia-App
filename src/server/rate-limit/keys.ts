import { createHmac } from "node:crypto";
import type { AuthAttemptKeyType } from "@/generated/prisma/enums";
import { IDENTIFIER_MAX_LENGTH } from "@/lib/contracts/login-fields";

// What a throttle row is keyed on, and how the key becomes the stored `key_hash` (architecture
// section 8 "Sign-up throttle", "The HMAC key"). No raw IP, email, User ID or account id is ever
// stored or logged: the table holds HMAC-SHA256 digests only.
//
// Exact input and encoding of the digest (NUT-97 Dev Record, QA-OQ-3):
//   HMAC-SHA256(key = RATE_LIMIT_HMAC_SECRET as UTF-8,
//               message = `${keyType}\0${space}\0${value}` as UTF-8), lower-case hex, 64 characters.

/**
 * Where a key's value comes from. Two keys with the same value but another space never share a
 * digest, so an unknown identifier that happens to equal a real account id cannot count against
 * that account (AC-3, AC-4).
 */
export type KeySpace = "account-id" | "identifier" | "email" | "username" | "ip" | "global";

/** One key of a throttled attempt, with its value already normalised. */
export interface ThrottleKey {
  readonly keyType: AuthAttemptKeyType;
  readonly space: KeySpace;
  readonly value: string;
}

/** The key of an existing account: its id, so every spelling of its User ID and its email share it. */
export function accountKey(accountId: string): ThrottleKey {
  return { keyType: "ACCOUNT", space: "account-id", value: accountId };
}

/** The `ACCOUNT` key of an identifier that matches no account: its normalised form (AC-4). */
export function unknownIdentifierKey(identifier: string): ThrottleKey {
  return { keyType: "ACCOUNT", space: "identifier", value: identifier.trim().toLowerCase() };
}

export function emailKey(email: string): ThrottleKey {
  return { keyType: "EMAIL", space: "email", value: email.trim().toLowerCase() };
}

export function usernameKey(username: string): ThrottleKey {
  return { keyType: "USERNAME", space: "username", value: username.toLowerCase() };
}

/** `address` is the output of `parseClientIp` (IPv6 already cut to /64) or the shared missing-IP input. */
export function ipKey(address: string): ThrottleKey {
  return { keyType: "IP", space: "ip", value: address };
}

/** The one constant key of the hosted daily sign-up cap. */
export function globalSignupKey(): ThrottleKey {
  return { keyType: "GLOBAL", space: "global", value: "signup" };
}

/**
 * The digest stored in `auth_attempt.key_hash`. A value longer than `IDENTIFIER_MAX_LENGTH` is a
 * caller bug (identifiers and emails are capped before the throttle, #74) and throws, so an
 * attacker-sized string can never reach the HMAC.
 */
export function hashKey(secret: string, key: ThrottleKey): string {
  if (key.value.length > IDENTIFIER_MAX_LENGTH) {
    throw new RangeError("throttle key value is longer than the identifier cap");
  }
  return createHmac("sha256", secret)
    .update(`${key.keyType}\0${key.space}\0${key.value}`)
    .digest("hex");
}
