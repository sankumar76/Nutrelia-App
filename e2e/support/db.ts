import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { LOCAL_DATABASE_URL } from "../../playwright.config";

// A direct connection to the database the e2e server uses (the same DATABASE_URL), for the few
// specs that must change state no page can: here, revoking a session behind the browser's back.

/**
 * Deletes every session of the account with this User ID (as typed or lower-cased) and returns how
 * many rows went. The cookie in the browser stays validly signed but no longer has a session.
 */
export async function deleteSessionsOf(username: string): Promise<number> {
  const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
  });
  const db = new PrismaClient({ adapter });
  try {
    const { count } = await db.authSession.deleteMany({
      where: { user: { username: username.toLowerCase() } },
    });
    return count;
  } finally {
    await db.$disconnect();
  }
}
