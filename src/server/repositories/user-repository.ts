import "server-only";
import { getDb } from "@/server/db";

// Lookups on `app_user` for the sign-up checks. Both take the lower-case form the table stores, so a
// caller cannot forget the case rule (AUTH-10); the unique indexes and CHECK constraints back it up.

/** Whether a User ID is taken. `username` is stored lower-case. */
export async function usernameExists(username: string): Promise<boolean> {
  const row = await getDb().appUser.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true },
  });
  return row !== null;
}

/**
 * The id of the account an identifier belongs to, or `undefined`: ONE read on the unique index of
 * `username` or `email`, the same statement for known and unknown identifiers (NUT-97 AC-3, AC-4).
 * It never hashes anything. The caller passes the lower-case form for a well-formed identifier.
 */
export async function findAccountId(
  path: "email" | "username",
  value: string,
): Promise<string | undefined> {
  const row = await getDb().appUser.findUnique({
    where: path === "email" ? { email: value } : { username: value },
    select: { id: true },
  });
  return row?.id;
}

/** Whether an email already has an account. `email` is stored lower-case. */
export async function emailExists(email: string): Promise<boolean> {
  const row = await getDb().appUser.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true },
  });
  return row !== null;
}
