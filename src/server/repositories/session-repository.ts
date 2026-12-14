import "server-only";
import { getDb } from "@/server/db";

// Writes on `auth_session` that Better Auth does not do reliably (its own sign-out swallows a failed
// delete, QLT-04 / SEC-05).

/** Deletes a session row by its id. Returns how many rows went: 0 when it was already gone. */
export async function deleteSessionById(id: string): Promise<number> {
  const { count } = await getDb().authSession.deleteMany({ where: { id } });
  return count;
}
